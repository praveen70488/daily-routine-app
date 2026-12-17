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
  const stepsOf = (L) => (L.sensor ? L.steps || 0 : L.m / strideM()); // no sensor → estimate from distance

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
    if (L.last) {
      const d = haversine(L.last, pt), dt = Math.max(1, (pt.t - L.last.t) / 1000);
      if (d / dt > C().RUN_MAX_SPEED) { saveLive(L); return paint(); } // a jump (bad fix or vehicle): ignore this point
      if (d < Math.max(C().RUN_MIN_STEP_M, c.accuracy / 2)) { saveLive(L); return paint(); } // standing still / jitter
      const kmBefore = Math.floor(L.m / 1000);
      L.m += d;
      if (Math.floor(L.m / 1000) > kmBefore) milestone(Math.floor(L.m / 1000)); // v2.5: every whole km
    }
    L.last = pt; saveLive(L); paint();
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
  function onMotion(e) {
    const a = e.accelerationIncludingGravity, L = live(); if (!a || a.x == null || !L || L.paused) return;
    const mag = Math.hypot(a.x, a.y, a.z), k = C().RUN_STEP_SMOOTH;
    grav = grav == null ? mag : grav * k + mag * (1 - k);
    const dyn = mag - grav, now = Date.now();
    if (!L.sensor) { L.sensor = true; L.steps = L.steps || 0; }
    if (armed && dyn > C().RUN_STEP_THRESH && now - lastStepAt > C().RUN_STEP_MIN_MS) { L.steps++; lastStepAt = now; armed = false; }
    else if (dyn < 0) armed = true;
    st().local.runLive = L; // saved with the next GPS point / second (not on every sensor event)
  }
  async function motion(on, fromTap) {
    if (on && !motionOn && 'DeviceMotionEvent' in window) {
      try { if (fromTap && typeof DeviceMotionEvent.requestPermission === 'function') await DeviceMotionEvent.requestPermission(); } catch (e) { /* iPhone said no: estimate instead */ }
      addEventListener('devicemotion', onMotion); motionOn = true; grav = null;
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
  }
  function pause() { const L = live(); L.acc = elapsed(L); L.paused = true; L.segStart = 0; L.last = null; saveLive(L); watch(false); paint(); }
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
  }
  // function close() { clearInterval(timer); timer = 0; if (dlg) { dlg.close(); dlg.remove(); dlg = null; } }  (v2.2)
  function close() { clearInterval(timer); timer = 0; if (dlg) { const d = dlg; dlg = null; d.close(); d.remove(); } } // v2.5: dlg cleared first so the 'close' handler knows it was on purpose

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

  DR.run = { init, start, manual, open, todayCard, statsCard, totals, haversine, dist }; // v2.5: + dist
})();
