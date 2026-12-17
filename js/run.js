/* run.js — v2.2: running tracker.
   GPS: watchPosition → distance (haversine), time, pace; screen kept on with Wake Lock; live state saved on the device so a
   reload can resume. Browser limit: if the screen locks or another app is opened, the phone may pause GPS for the web app —
   when it comes back, a plausible straight-line gap is added. Manual: "+ km" adds kilometres without GPS.
   Saved runs: logs[day].runs = [{ at: 'HH:MM', sec, km }]; the km also go to the "Running" number item (created if missing). */
(function () {
  const DR = window.DR;
  const C = () => DR.CONFIG;
  let watchId = null, wake = null, timer = 0, dlg = null;
  let motionOn = false, grav = null, lastStepAt = 0, armed = true; // v2.5: step counter state

  const st = () => DR.store;
  const live = () => st().local.runLive; // device-only: { startedAt, acc: ms before the current segment, segStart, paused, m, last }
  const saveLive = (v) => { st().local.runLive = v; st().persistLocal(); };

  // ---------- maths ----------
  function haversine(a, b) {
    const R = 6371000, rad = (x) => (x * Math.PI) / 180;
    const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
  }
  const elapsed = (L) => (L ? L.acc + (L.paused || !L.segStart ? 0 : Date.now() - L.segStart) : 0);
  const fmtDur = (ms) => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return (h ? h + ':' + DR.pad(m) : m) + ':' + DR.pad(x); };
  const pace = (ms, m) => { if (m < C().RUN_PACE_MIN_M) return '–:––'; const s = ms / 1000 / (m / 1000); return Math.floor(s / 60) + ':' + DR.pad(Math.round(s % 60)) + ' /km'; };
  const km = (m) => DR.round(m / 1000, 2);
  // v2.5: metres until 1 km, then km — "350 m", "1.25 km"
  const distParts = (m) => (m < C().RUN_KM_FROM_M ? { n: String(Math.round(m)), u: 'm' } : { n: (m / 1000).toFixed(2), u: 'km' });
  const dist = (m) => { const d = distParts(m); return d.n + ' ' + d.u; };
  const fmtSteps = (n) => Math.round(n).toLocaleString();
  const strideM = () => (Number(st().S().strideCm) || 100) / 100;
  // const stepsOf = (L) => (L.sensor ? L.steps || 0 : L.m / strideM()); // no sensor → estimate from distance  (v2.5)
  // v2.6: with GPS, steps can't be more than the distance allows (a shake while standing still is cut off)
  const stepCap = (m) => m / C().RUN_MIN_STRIDE_M + C().RUN_STEP_CAP_EXTRA;
  // const stepsOf = (L) => (L.sensor ? Math.min(L.steps || 0, stepCap(L.m)) : L.m / strideM());  (v2.6: capped indoors too → stuck near 40)
  // v2.9: settings for the chosen step mode; the GPS cap only in strict mode and only while the GPS fix is good
  let modeCache = null;
  const stepCfg = () => { const m = st().S().stepMode === 'strict' ? 'strict' : 'normal';
    if (!modeCache || modeCache.mode !== m) modeCache = Object.assign({ mode: m }, C(), (C().RUN_STEP_MODES || {})[m]); return modeCache; };
  const capOn = (L) => stepCfg().cap && L.gps != null && L.gps <= C().RUN_MAX_ACC_M;
  const stepsOf = (L) => (L.sensor ? (capOn(L) ? Math.min(L.steps || 0, stepCap(L.m)) : L.steps || 0) : L.m / strideM());

  // ---------- the "Running" item (manual + GPS both add to it) ----------
  function runItem() {
    const S = st().S(); let it = S.runItemId && st().findItem(S.runItemId);
    if (it) return it;
    it = st().allItems().find((i) => i.type === 'count' && /run/i.test(i.text) && /km/i.test(i.unit || ''));
    if (!it) {
      const secs = st().sections(), D = C().RUN_ITEM;
      const sec = secs.find((s) => new RegExp(D.section, 'i').test(s.name)) || secs[0];
      if (!sec) return null;
      const id = DR.uid('i');
      sec.items.push({ id, text: D.text, time: '', type: 'count', target: D.target, unit: 'km', step: D.step, freq: 'daily', days: [], active: true, since: st().today() });
      st().routineChanged();
      it = st().findItem(id);
      // DR.toast(`"${D.text}" item added to ${sec.name} (target ${D.target} km — change it in Routine)`, 'ok');  (v2.2)
      DR.toast(DR.coach.t('say.runItemAdded', { text: D.text, sec: sec.name, target: D.target }), 'ok');
    }
    st().setSetting('runItemId', it.id);
    return it;
  }
  // function addKm(k, addM, sec) {  (v2.2)
  function addKm(k, addM, sec, steps, est) { // v2.5: + steps (est = estimated from distance)
    const it = runItem(); if (!it) return;
    const before = st().dayScore(k).pct;
    const e = st().data.logs[k] || (st().data.logs[k] = { v: {}, note: '', u: 0 });
    // if (sec != null) (e.runs = e.runs || []).push({ at: DR.nowHM(), sec: Math.round(sec), km: km(addM) });  (v2.2)
    if (sec != null) (e.runs = e.runs || []).push(Object.assign({ at: DR.nowHM(), sec: Math.round(sec), km: km(addM) }, steps ? { steps: Math.round(steps), est: !!est } : {}));
    const cur = Number(st().val(k, it.id) || 0);
    st().setVal(k, it.id, DR.round(cur + addM / 1000, 2)); // also saves and redraws
    DR.app.checkCelebrate(k, before, true);
    // DR.toast(DR.coach.t('run.saved', { km: km(addM) }), 'ok');  (v2.2)
    DR.toast(DR.coach.t('run.saved', { km: km(addM), dist: dist(addM) }) + (steps ? ` · 👣 ${fmtSteps(steps)}${est ? ' (approx.)' : ''}` : ''), 'ok');
  }

  // ---------- GPS ----------
  function onPos(p) {
    const L = live(); if (!L || L.paused) return;
    const c = p.coords, pt = { lat: c.latitude, lon: c.longitude, t: p.timestamp || Date.now(), acc: c.accuracy };
    L.gps = Math.round(c.accuracy);
    if (c.accuracy > C().RUN_MAX_ACC_M) { saveLive(L); return paint(); } // too rough: wait for a better fix
    // if (L.last) {  (v2.2 — raw GPS points; wobble could add false metres)
    //   const d = haversine(L.last, pt), dt = Math.max(1, (pt.t - L.last.t) / 1000);
    //   if (d / dt > C().RUN_MAX_SPEED) { saveLive(L); return paint(); }
    //   if (d < Math.max(C().RUN_MIN_STEP_M, c.accuracy / 2)) { saveLive(L); return paint(); }
    // v2.7: a jump is still rejected on the raw point, then the point goes through a small Kalman filter
    // (each fix weighted by its accuracy) and distance is measured on the smoothed path.
    if (L.last) { const dt = Math.max(1, (pt.t - L.last.t) / 1000); if (haversine(L.last, pt) / dt > C().RUN_MAX_SPEED) { saveLive(L); return paint(); } } // a jump (bad fix or vehicle)
    const f = kalman(L, pt);
    if (L.last) {
      const d = haversine(L.last, f);
      if (d < Math.max(C().RUN_MIN_STEP_M, f.acc / 2)) { saveLive(L); return paint(); } // standing still / jitter: wait until we really moved
      const kmBefore = Math.floor(L.m / 1000);
      L.m += d;
      if (Math.floor(L.m / 1000) > kmBefore) milestone(Math.floor(L.m / 1000)); // v2.5: every whole km
    }
    // L.last = pt; saveLive(L); paint();  (v2.2)
    L.last = f; saveLive(L); paint();
  }
  // v2.7: 1-D Kalman filter on lat/lon (the usual approach in running apps); state kept in runLive.kf so a reload continues it
  function kalman(L, pt) {
    const acc2 = Math.max(1, pt.acc) ** 2, q = C().RUN_KALMAN_Q;
    let k = L.kf;
    if (!k) k = L.kf = { lat: pt.lat, lon: pt.lon, v: acc2, t: pt.t };
    else {
      const dt = Math.max(0, (pt.t - k.t) / 1000); k.v += dt * q * q;
      const g = k.v / (k.v + acc2);
      k.lat += g * (pt.lat - k.lat); k.lon += g * (pt.lon - k.lon); k.v *= 1 - g; k.t = pt.t;
    }
    return { lat: k.lat, lon: k.lon, t: pt.t, acc: Math.sqrt(k.v) };
  }
  function onErr(e) {
    // const msg = e.code === 1 ? 'Location permission denied — allow it for this site in browser settings.' : e.code === 2 ? 'No GPS signal yet. Go outside / turn on Location.' : 'Waiting for GPS…';  (v2.2)
    const msg = DR.coach.t(e.code === 1 ? 'say.runDenied' : e.code === 2 ? 'say.runNoSignal' : 'say.runWaiting'); // v2.5
    // const s = dlg && dlg.querySelector('.run-gps'); if (s) s.textContent = '📡 ' + msg;  (v2.2)
    const s = dlg && dlg.querySelector('.run-gps'); if (s) s.textContent = msg;
    if (e.code === 1) DR.toast(msg, 'err');
  }
  function watch(on) {
    if (on && watchId == null && navigator.geolocation) watchId = navigator.geolocation.watchPosition(onPos, onErr, { enableHighAccuracy: true, maximumAge: 0, timeout: C().RUN_GPS_TIMEOUT_MS });
    if (!on && watchId != null) { navigator.geolocation.clearWatch(watchId); watchId = null; }
  }
  async function keepAwake(on) {
    try {
      if (on && !wake && 'wakeLock' in navigator && document.visibilityState === 'visible') { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); }
      if (!on && wake) { await wake.release(); wake = null; }
    } catch (e) { /* not supported or not allowed: the run still works, the screen may turn off */ }
  }

  // ---------- v2.5: steps from the motion sensor (only while the run screen is in use) ----------
  // Peak detection on the acceleration size: a step = a rise above the running average by RUN_STEP_THRESH,
  // at least RUN_STEP_MIN_MS after the last one. Phones without a sensor get an estimate from distance ÷ step length.
  // function onMotion(e) {  (v2.5 — counted every bump above 1.6 m/s², so a light shake added steps)
  //   const a = e.accelerationIncludingGravity, L = live(); if (!a || a.x == null || !L || L.paused) return;
  //   const mag = Math.hypot(a.x, a.y, a.z), k = C().RUN_STEP_SMOOTH;
  //   grav = grav == null ? mag : grav * k + mag * (1 - k);
  //   const dyn = mag - grav, now = Date.now();
  //   if (!L.sensor) { L.sensor = true; L.steps = L.steps || 0; }
  //   if (armed && dyn > C().RUN_STEP_THRESH && now - lastStepAt > C().RUN_STEP_MIN_MS) { L.steps++; lastStepAt = now; armed = false; }
  //   else if (dyn < 0) armed = true;
  //   st().local.runLive = L;
  // }
  // v2.6: real steps only — smoothed signal, a full up-then-down cycle, and a regular rhythm.
  // The first RUN_STEP_START steps are held back; they are added only once the rhythm is confirmed,
  // so shakes, taps and single bumps never count. A gap longer than RUN_STEP_MAX_MS drops a half-built rhythm.
  let smooth = null, gaps = [], pending = 0, upAt = 0, peak = 0;
  function onMotion(e) {
    const a = e.accelerationIncludingGravity, L = live(); if (!a || a.x == null || !L || L.paused) return;
    // const c = C(), mag = Math.hypot(a.x, a.y, a.z);  (v2.6)
    const c = stepCfg(), mag = Math.hypot(a.x, a.y, a.z); // v2.9: normal / strict
    smooth = smooth == null ? mag : smooth + (mag - smooth) * c.RUN_STEP_LPF;          // noise filter
    grav = grav == null ? smooth : grav * c.RUN_STEP_SMOOTH + smooth * (1 - c.RUN_STEP_SMOOTH); // slow baseline
    const dyn = smooth - grav, now = Date.now();
    if (!L.sensor) { L.sensor = true; L.steps = L.steps || 0; }
    if (lastStepAt && now - lastStepAt > c.RUN_STEP_MAX_MS) { gaps = []; pending = 0; L.walking = false; } // stopped
    // one push phase = signal above the baseline; it ends when the signal drops back below
    if (dyn > 0) { if (!upAt) { upAt = now; peak = 0; } peak = Math.max(peak, dyn); armed = true; }
    const up = upAt ? now - upAt : 0, ended = dyn <= 0 && upAt;
    if (ended) upAt = 0;
    if (ended && armed && peak > c.RUN_STEP_THRESH && up >= c.RUN_STEP_UP_MS[0] && up <= c.RUN_STEP_UP_MS[1] && now - lastStepAt > c.RUN_STEP_MIN_MS) {
      armed = false;
      const gap = lastStepAt ? now - lastStepAt : 0; lastStepAt = now;
      if (L.walking) {
        const avg = gaps.reduce((x, y) => x + y, 0) / (gaps.length || 1);
        if (!gaps.length || Math.abs(gap - avg) <= avg * c.RUN_STEP_RHYTHM) { L.steps++; gaps.push(gap); if (gaps.length > 8) gaps.shift(); }
        else { L.walking = false; gaps = []; pending = 1; } // rhythm broke: start checking again
      } else {
        const avg = gaps.length ? gaps.reduce((x, y) => x + y, 0) / gaps.length : gap;
        if (gap && gaps.length && Math.abs(gap - avg) > avg * c.RUN_STEP_RHYTHM) { gaps = []; pending = 1; } // irregular → restart
        else { if (gap) gaps.push(gap); pending++; }
        if (pending >= c.RUN_STEP_START) { L.walking = true; L.steps += pending; pending = 0; } // rhythm confirmed
      }
    }
    st().local.runLive = L; // saved with the next GPS point / second (not on every sensor event)
  }
  async function motion(on, fromTap) {
    if (on && !motionOn && 'DeviceMotionEvent' in window) {
      try { if (fromTap && typeof DeviceMotionEvent.requestPermission === 'function') await DeviceMotionEvent.requestPermission(); } catch (e) { /* iPhone said no: estimate instead */ }
      addEventListener('devicemotion', onMotion); motionOn = true; grav = null; smooth = null; gaps = []; pending = 0; lastStepAt = 0; armed = true; upAt = 0; // v2.6
    }
    if (!on && motionOn) { removeEventListener('devicemotion', onMotion); motionOn = false; }
  }
  function milestone(n) {
    const msg = DR.coach.t('say.runMilestone', { km: n });
    if (navigator.vibrate) { try { navigator.vibrate([80, 60, 80]); } catch (e) { /* ignore */ } }
    showMsg(msg, 'ok');
  }
  // A friendly line inside the run screen (the toast and Buddy sit behind the modal screen)
  function showMsg(text, kind) {
    const m = dlg && dlg.querySelector('.run-msg'); if (!m) return DR.toast(text, kind);
    m.textContent = text; m.hidden = false; m.className = 'run-msg ' + (kind || ''); void m.offsetWidth; m.classList.add('show');
    clearTimeout(showMsg.t); showMsg.t = setTimeout(() => { m.hidden = true; }, 6000);
  }

  // ---------- v2.6: touch lock ----------
  // A second modal screen on top of the run: every touch is swallowed (with a bubble, buzz and pop so it feels alive),
  // Back is held off, and only holding the 🔒 button for RUN_UNLOCK_MS unlocks. GPS, timer and steps keep going.
  // Web limit: Home / Recent apps can't be blocked by any website — the lock screen tells the user about App pinning.
  let lockDlg = null, popCtx = null, lastPop = 0, lastLine = 0, holdT = 0;
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  function pop() {
    if (!st().S().runLockSound) return;
    const now = Date.now(); if (now - lastPop < C().RUN_LOCK_SOUND_GAP_MS) return; lastPop = now;
    if (navigator.vibrate) { try { navigator.vibrate(C().RUN_LOCK_VIBRATE_MS); } catch (e) { /* ignore */ } }
    try {
      popCtx = popCtx || new (window.AudioContext || window.webkitAudioContext)();
      const t = popCtx.currentTime, o = popCtx.createOscillator(), g = popCtx.createGain(), f = 420 + Math.random() * 380;
      o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.9, t + 0.08);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
      o.connect(g).connect(popCtx.destination); o.start(t); o.stop(t + 0.14);
    } catch (e) { /* no audio: the bubble is enough */ }
  }
  function bubble(x, y) {
    if (!lockDlg) return;
    const b = DR.h('span.lock-bubble', { 'aria-hidden': 'true' }, pick(C().RUN_LOCK_EMOJIS));
    const r = DR.h('span.lock-ripple', { 'aria-hidden': 'true' });
    for (const el of [b, r]) { el.style.left = x + 'px'; el.style.top = y + 'px'; }
    b.style.setProperty('--dx', (Math.random() * 80 - 40).toFixed(0) + 'px'); b.style.setProperty('--rot', (Math.random() * 50 - 25).toFixed(0) + 'deg');
    b.style.animationDuration = r.style.animationDuration = C().RUN_LOCK_BUBBLE_MS + 'ms';
    lockDlg.append(r, b); setTimeout(() => { b.remove(); r.remove(); }, C().RUN_LOCK_BUBBLE_MS + 50);
  }
  function lockLine(key) {
    const m = lockDlg && lockDlg.querySelector('.lock-line'); if (!m) return;
    m.textContent = DR.coach.t(key); m.classList.remove('wiggle'); void m.offsetWidth; m.classList.add('wiggle');
  }
  function onLockTouch(e) {
    if (e.target.closest('.lock-key')) return;
    e.preventDefault(); bubble(e.clientX, e.clientY); pop();
    if (Date.now() - lastLine > 1200) { lastLine = Date.now(); lockLine('say.lockTap'); }
  }
  function holdStart(e) {
    if (e) e.preventDefault(); const k = lockDlg && lockDlg.querySelector('.lock-key'); if (!k || holdT) return;
    k.classList.add('holding'); if (navigator.vibrate) { try { navigator.vibrate(20); } catch (x) { /* ignore */ } }
    holdT = setTimeout(() => { holdT = 0; unlock(); }, C().RUN_UNLOCK_MS);
  }
  function holdEnd() { clearTimeout(holdT); holdT = 0; const k = lockDlg && lockDlg.querySelector('.lock-key'); if (k) k.classList.remove('holding'); }
  function onLockBack() { lockLine('say.lockBack'); if (navigator.vibrate) { try { navigator.vibrate([30, 40, 30]); } catch (e) { /* ignore */ } } }
  function onPop() { if (lockDlg && live() && live().locked) { history.pushState({ dr: 'runlock' }, ''); onLockBack(); } }
  function lock(fromTap) {
    const L = live(); if (!L) return; L.locked = true; saveLive(L);
    const h = DR.h;
    if (!lockDlg) {
      const secs = Math.round(C().RUN_UNLOCK_MS / 100) / 10;
      lockDlg = h('dialog.run-lock', { 'aria-labelledby': 'lock-title', 'aria-describedby': 'lock-hint' },
        h('h2#lock-title', null, DR.coach.t('say.lockTitle')),
        h('div.lock-big', null, h('span.lock-km', null, '0'), h('span.lock-unit', null, 'm')),
        h('div.lock-row', null, h('span', null, '⏱ ', h('b.lock-time', null, '0:00')), h('span', null, '👣 ', h('b.lock-steps', null, '0'))),
        h('p.lock-line', { 'aria-live': 'polite' }, ''),
        h('button.lock-key', { type: 'button', 'aria-label': DR.coach.t('say.lockHint', { s: secs }), style: `--hold:${C().RUN_UNLOCK_MS}ms` },
          h('span.lock-ring', { 'aria-hidden': 'true' }), h('span.lock-icon', { 'aria-hidden': 'true' }, '🔒')),
        h('p#lock-hint.lock-hint', null, DR.coach.t('say.lockHint', { s: secs })),
        h('p.lock-tip', null, DR.coach.t('say.pinTip')));
      lockDlg.addEventListener('pointerdown', onLockTouch);
      lockDlg.addEventListener('contextmenu', (e) => e.preventDefault());
      lockDlg.addEventListener('cancel', (e) => { e.preventDefault(); onLockBack(); }); // phone Back / Esc
      lockDlg.addEventListener('close', () => { if (lockDlg && live() && live().locked) { onLockBack(); setTimeout(() => lockDlg && !lockDlg.open && lockDlg.showModal(), 0); } }); // closed anyway → back on
      const key = lockDlg.querySelector('.lock-key');
      key.addEventListener('pointerdown', holdStart);
      for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) key.addEventListener(ev, holdEnd);
      key.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) holdStart(e); });
      key.addEventListener('keyup', holdEnd);
      key.addEventListener('click', (e) => e.preventDefault());
      document.body.append(lockDlg);
      history.pushState({ dr: 'runlock' }, ''); addEventListener('popstate', onPop);
    }
    if (!lockDlg.open) lockDlg.showModal();
    lockLine('say.lockTitle');
    if (fromTap && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => { /* not allowed: fine */ });
    paint();
  }
  function closeLock() {
    holdEnd(); removeEventListener('popstate', onPop);
    if (lockDlg && history.state && history.state.dr === 'runlock') history.back(); // drop our extra Back entry
    if (lockDlg) { const d = lockDlg; lockDlg = null; d.close(); d.remove(); }
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => { /* ignore */ });
  }
  function unlock() {
    const L = live(); if (L) { L.locked = false; saveLive(L); }
    closeLock(); showMsg(DR.coach.t('say.unlocked'), 'ok');
  }

  // ---------- controls ----------
  function start() {
    if (live()) return open(); // v2.5: a run is already going — never start over it
    // if (!navigator.geolocation) return DR.toast('This browser has no GPS access. Use "+ km" to add your run by hand.', 'err');  (v2.2)
    // if (!location.protocol.startsWith('http')) return DR.toast('GPS needs the app opened from its https link.', 'err');  (v2.2)
    if (!navigator.geolocation) return DR.toast(DR.coach.t('say.runNoGps'), 'err');
    if (!location.protocol.startsWith('http')) return DR.toast(DR.coach.t('say.runHttps'), 'err');
    saveLive({ startedAt: Date.now(), acc: 0, segStart: Date.now(), paused: false, m: 0, last: null, gps: null, steps: 0, sensor: false });
    motion(true, true); // v2.5: asked inside the tap (iPhone needs that)
    open();
    if (st().S().runAutoLock) lock(true); // v2.6
  }
  function pause() { const L = live(); L.acc = elapsed(L); L.paused = true; L.segStart = 0; L.last = null; L.kf = null; saveLive(L); watch(false); paint(); }
  function resume() { const L = live(); L.paused = false; L.segStart = Date.now(); saveLive(L); watch(true); paint(); }
  function finish(save) {
    const L = live(); if (!L) return close();
    const ms = elapsed(L);
    // v2.5: too short → keep the run going and cheer them on instead of throwing it away
    if (save && L.m < C().RUN_MIN_SAVE_M) return showMsg(DR.coach.t('say.runShort', { m: Math.round(L.m), min: C().RUN_MIN_SAVE_M, left: Math.ceil(C().RUN_MIN_SAVE_M - L.m) }), 'warn');
    const steps = stepsOf(L), est = !L.sensor;
    watch(false); motion(false); keepAwake(false); saveLive(null); close();
    // if (!save) return DR.toast('Run discarded', 'warn');  (v2.2)
    // if (L.m < C().RUN_MIN_SAVE_M) return DR.toast(`Too short to save (${Math.round(L.m)} m)`, 'warn');  (v2.2)
    // addKm(st().today(), L.m, ms / 1000);  (v2.2)
    if (!save) { DR.toast(DR.coach.t('say.runDiscard'), 'warn'); return DR.app.render(); }
    addKm(st().today(), L.m, ms / 1000, steps, est);
  }

  // ---------- live screen ----------
  function paint() {
    if (!dlg) return; const L = live(); if (!L) return;
    const ms = elapsed(L);
    // dlg.querySelector('.run-km').textContent = km(L.m).toFixed(2);  (v2.2)
    const d = distParts(L.m); dlg.querySelector('.run-km').textContent = d.n; dlg.querySelector('.run-unit').textContent = d.u; // v2.5
    dlg.querySelector('.run-steps').textContent = (L.sensor ? '' : '~') + fmtSteps(stepsOf(L));
    st().persistLocal(); // v2.5: keeps the step count safe once a second
    if (lockDlg) { // v2.6: the lock screen shows the same live numbers
      lockDlg.querySelector('.lock-km').textContent = d.n; lockDlg.querySelector('.lock-unit').textContent = d.u;
      lockDlg.querySelector('.lock-time').textContent = fmtDur(ms); lockDlg.querySelector('.lock-steps').textContent = (L.sensor ? '' : '~') + fmtSteps(stepsOf(L));
    }
    dlg.querySelector('.run-time').textContent = fmtDur(ms);
    dlg.querySelector('.run-pace').textContent = pace(ms, L.m);
    dlg.querySelector('.run-gps').textContent = L.paused ? '⏸ Paused' : L.gps == null ? '📡 Finding GPS…' : L.gps > C().RUN_MAX_ACC_M ? `📡 Weak GPS (±${L.gps} m) — waiting` : `📡 GPS good (±${L.gps} m)`;
    dlg.querySelector('.run-pause').textContent = L.paused ? '▶ Resume' : '⏸ Pause';
    dlg.classList.toggle('paused', !!L.paused);
  }
  function open() {
    const h = DR.h, L = live(); if (!L) return;
    if (!dlg) {
      dlg = h('dialog.run', { 'aria-labelledby': 'run-title' },
        h('div.run-head', null, h('span.run-runner', { 'aria-hidden': 'true' }, '🏃'), h('h2#run-title', null, DR.coach.t('run.title'))),
        h('p.run-gps', { role: 'status' }, '📡 Finding GPS…'),
        // h('div.run-big', null, h('span.run-km', null, '0.00'), h('span.run-unit', null, 'km')),  (v2.2)
        h('div.run-big', null, h('span.run-km', null, '0'), h('span.run-unit', null, 'm')), // v2.5: metres, then km
        h('div.run-row', null,
          h('div', null, h('span.run-time', null, '0:00'), h('small', null, 'time')),
          h('div', null, h('span.run-pace', null, '–:––'), h('small', null, 'pace')),
          h('div', null, h('span.run-steps', null, '0'), h('small', null, 'steps 👣'))), // v2.5
        h('p.run-msg', { role: 'status', hidden: true }), // v2.5: cheering line inside the run screen
        // h('p.muted.small', null, 'Keep this screen open — the phone may pause GPS if you lock it or switch apps.'),  (v2.2)
        h('p.muted.small', null, DR.coach.t('say.runKeep')),
        h('div.btn-row.run-btns', null,
          h('button.btn.run-pause', { type: 'button', onclick: () => (live().paused ? resume() : pause()) }, '⏸ Pause'),
          h('button.btn.run-stop', { type: 'button', onclick: () => finish(true) }, '⏹ Stop & save'),
          h('button.btn.ghost.run-lock-btn', { type: 'button', onclick: () => lock(true) }, '🔒 Lock touch'), // v2.6
          h('button.btn.ghost.small', { type: 'button', onclick: async () => { if (await DR.confirmDialog('Discard this run?', 'Distance and time will not be saved.', 'Discard')) finish(false); } }, 'Discard')));
      dlg.addEventListener('cancel', (e) => e.preventDefault()); // Back/Esc must not lose the run
      // v2.5: newer phones close the screen on Back anyway. The run keeps going; Today shows "Back to run".
      dlg.addEventListener('close', () => {
        if (!live() || !dlg) return;
        clearInterval(timer); timer = 0; dlg.remove(); dlg = null;
        DR.toast(DR.coach.t('say.runStill'), null, { label: 'Back to run', ms: DR.CONFIG.UNDO_MS, fn: open });
        if (DR.app && DR.app.render) DR.app.render();
      });
      document.body.append(dlg);
    }
    if (!dlg.open) dlg.showModal();
    if (!L.paused) watch(true);
    motion(true); // v2.5
    keepAwake(true);
    clearInterval(timer); timer = setInterval(paint, 1000); paint();
    if (L.locked) lock(false); // v2.6: still locked after a reload
  }
  // function close() { clearInterval(timer); timer = 0; if (dlg) { dlg.close(); dlg.remove(); dlg = null; } }  (v2.2)
  function close() { closeLock(); clearInterval(timer); timer = 0; if (dlg) { const d = dlg; dlg = null; d.close(); d.remove(); } } // v2.6: + closeLock // v2.5: dlg cleared first so the 'close' handler knows it was on purpose

  async function manual() {
    const v = await DR.numberDialog(DR.coach.t('run.manual'), 0, 0.1, 'km to add for today');
    if (v === undefined || !(Number(v) > 0)) return;
    addKm(st().today(), Number(v) * 1000, null);
  }

  // ---------- summaries (Today card, Stats) ----------
  function totals() {
    const t = st().today(), ws = DR.weekStartKey(t, st().S().weekStart), ms = t.slice(0, 8) + '01';
    const it = st().S().runItemId && st().findItem(st().S().runItemId);
    const out = { today: 0, week: 0, month: 0, all: 0, runs: [], best: null };
    for (const [k, e] of Object.entries(st().data.logs)) {
      const v = it ? Number((e.v || {})[it.id] || 0) : (e.runs || []).reduce((a, r) => a + r.km, 0);
      if (k === t) out.today += v; if (k >= ws && k <= t) out.week += v; if (k >= ms && k <= t) out.month += v; out.all += v;
      for (const r of e.runs || []) { out.runs.push(Object.assign({ k }, r)); if (!out.best || r.km > out.best.km) out.best = Object.assign({ k }, r); }
    }
    out.runs.sort((a, b) => (b.k + b.at).localeCompare(a.k + a.at));
    for (const x of ['today', 'week', 'month', 'all']) out[x] = DR.round(out[x], 2);
    return out;
  }
  function todayCard() {
    if (!st().S().runTracker) return null;
    const h = DR.h, T = totals(), L = live();
    return h('section.card.run-card', { 'aria-label': 'Running' },
      h('div.run-card-main', null, h('span.run-card-icon', { 'aria-hidden': 'true' }, '🏃'),
        h('div', null, h('strong', null, L ? DR.coach.t('run.inProgress') : 'Running'),
          // h('span.muted', null, ` · today ${T.today} km · this week ${T.week} km`))),  (v2.2)
          h('span.muted', null, ` · today ${dist(T.today * 1000)} · this week ${dist(T.week * 1000)}`))),
      h('div.btn-row', null,
        L ? h('button.btn.small', { type: 'button', onclick: open }, '▶ Back to run')
          : h('button.btn.small', { type: 'button', onclick: start }, '▶ Start run (GPS)'),
        h('button.btn.small.ghost', { type: 'button', onclick: manual }, '+ Add km')));
  }
  function statsCard() {
    const T = totals(); if (!T.all && !T.runs.length) return null;
    const h = DR.h, fd = (k) => DR.fmtDate(k, { weekday: 'short', day: 'numeric', month: 'short' });
    return h('section.card#runs', null, h('h2.card-title', null, '🏃 Running'),
      h('ul.status-list', null,
        h('li', null, h('span', null, 'This week'), h('b', null, T.week + ' km')),
        h('li', null, h('span', null, 'This month'), h('b', null, T.month + ' km')),
        h('li', null, h('span', null, 'All time'), h('b', null, T.all + ' km')),
        T.best ? h('li', null, h('span', null, 'Longest GPS run'), h('b', null, `${T.best.km} km · ${fd(T.best.k)}`)) : null),
      T.runs.length ? h('ul.plain.run-list', null, T.runs.slice(0, C().RUN_LIST_MAX).map((r) =>
        // h('li', null, h('b', null, `${r.km} km`), h('span.muted', null, ` · ${fmtDur(r.sec * 1000)} · ${pace(r.sec * 1000, r.km * 1000)} · ${fd(r.k)} ${DR.fmtTime(r.at)}`)))) : null);  (v2.2)
        h('li', null, h('b', null, dist(r.km * 1000)), h('span.muted', null, ` · ${fmtDur(r.sec * 1000)} · ${pace(r.sec * 1000, r.km * 1000)}${r.steps ? ` · 👣 ${r.est ? '~' : ''}${fmtSteps(r.steps)}` : ''} · ${fd(r.k)} ${DR.fmtTime(r.at)}`)))) : null);
  }

  function init() {
    if (live()) open(); // a run was in progress when the app closed: continue it
    document.addEventListener('visibilitychange', () => { if (live() && !live().paused && document.visibilityState === 'visible') { keepAwake(true); watch(true); } });
  }

  DR.run = { init, start, manual, open, todayCard, statsCard, totals, haversine, dist, lock, unlock }; // v2.5: + dist, v2.6: + lock/unlock
})();
