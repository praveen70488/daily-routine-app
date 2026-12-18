/* app.js — start-up, hash router (#today #month #stats #routine #settings #help), theme button, demo mode, look, service worker. */
(function () {
  const DR = window.DR;
  // const ROUTES = ['today', 'month', 'stats', 'settings'];
  // const ROUTES = ['today', 'month', 'stats', 'settings', 'help'];  (v1.1–v1.2)
  const ROUTES = ['today', 'month', 'stats', 'routine', 'settings', 'help'];
  const route = () => { const r = location.hash.slice(1); return ROUTES.includes(r) ? r : 'today'; };

  function render() {
    const r = route(), view = DR.views[r];
    for (const a of document.querySelectorAll('[data-route]')) {
      if (a.dataset.route === r) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    }
    const main = DR.$('#view');
    const y = r === DR.app.lastRoute ? scrollY : 0;
    view.render(main);
    if (r !== DR.app.lastRoute) { main.focus({ preventScroll: true }); scrollTo(0, 0); } else scrollTo(0, y);
    DR.app.lastRoute = r;
    updateNowStrip(); // v1.5: strip hides on Today
    document.title = `${view.title} · ${DR.store.S().title}`;
  }

  // Theme: device-only override, applied early by the inline script in index.html.
  // function setTheme(v) {
  //   const K = DR.CONFIG.THEME_KEY;
  //   if (v === 'light' || v === 'dark') localStorage.setItem(K, v); else localStorage.removeItem(K);
  //   document.querySelector('meta[name="color-scheme"]').content = localStorage.getItem(K) ?? 'light dark';
  // }  (v1.2)
  function setTheme(v) { // v3.4: + Cyber Ninja
    const K = DR.CONFIG.THEME_KEY, N = DR.CONFIG.NINJA.THEME_VALUE;
    if (v === 'light' || v === 'dark' || v === N) localStorage.setItem(K, v); else localStorage.removeItem(K);
    const cur = localStorage.getItem(K);
    document.querySelector('meta[name="color-scheme"]').content = cur === N ? 'dark' : cur ?? 'light dark';
    document.documentElement.classList.toggle('theme-ninja', cur === N);
    if (DR.ninja) DR.ninja.apply();
    if (DR.ninjaSound) DR.ninjaSound.apply(); // v3.5
  }
  // Top-bar theme button (two-state): flips what you see now; going back to the system's choice clears the override.
  const sysDark = () => matchMedia('(prefers-color-scheme: dark)').matches;
  // const isDark = () => { const v = localStorage.getItem(DR.CONFIG.THEME_KEY); return v ? v === 'dark' : sysDark(); };
  const isDark = () => { const v = localStorage.getItem(DR.CONFIG.THEME_KEY); return v ? v === 'dark' || v === DR.CONFIG.NINJA.THEME_VALUE : sysDark(); }; // v3.4: ninja is dark
  function updateThemeBtn() {
    const b = DR.$('#theme-btn'); if (!b) return;
    const dark = isDark();
    b.firstChild.textContent = dark ? '☀️' : '🌙';
    b.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
  }
  function toggleTheme() {
    const target = isDark() ? 'light' : 'dark';
    setTheme(target === (sysDark() ? 'dark' : 'light') ? 'system' : target);
    updateThemeBtn();
    if (route() === 'settings') render();
  }
  function setDemo(on) {
    DR.store.setDemo(on);
    applyDemo(); applyLook(); applyTitle();
    // v2.4: DR.toast(on ? 'Demo started — sample data' : 'Demo closed — your data is back', 'ok');
    DR.toast(DR.coach.t(on ? 'say.demoOn' : 'say.demoOff'), 'ok');
    if (on && route() === 'settings') location.hash = '#stats';
  }
  function applyDemo() { DR.$('#demo-bar').hidden = !DR.store.demo; document.body.classList.toggle('demo', DR.store.demo); }

  function applyLook() {
    const S = DR.store.S(), root = document.documentElement.style;
    if (/^#[0-9a-f]{6}$/i.test(S.accent)) root.setProperty('--accent', S.accent);
    root.fontSize = (Number(S.fontScale) || 100) + '%';
  }
  function applyTitle() {
    const S = DR.store.S();
    DR.$('#app-title').textContent = S.title;
    DR.$('#app-motto').textContent = S.motto;
  }

  // (v1.4 version, kept for reference)
  // // ---------- v1.4: "Now" strip in the top bar (all screens) ----------
  // function updateNowStrip() {
  //   const el = DR.$('#now-strip'); if (!el) return;
  //   const b = DR.store.currentBlock();
  //   if (!b) { el.hidden = true; return; }
  //   const s = b.section, left = b.total - b.done;
  //   el.hidden = false;
  //   el.classList.toggle('upcoming', !!b.upcoming);
  //   el.replaceChildren(
  //     DR.h('span.now-label', null, b.upcoming ? 'Up next' : 'Now'),
  //     DR.h('span.now-text', null, `${s.icon || ''} ${s.name} · ${DR.fmtTime(b.start)}${b.end ? '–' + DR.fmtTime(b.end) : ''}`),
  //     DR.h('span.now-left', null, left ? `${left} left` : 'done ✓'));
  //   el.setAttribute('aria-label', `${b.upcoming ? 'Up next' : 'Now'}: ${s.name}, ${left} items left. Open Today.`);
  // }

  // ---------- v1.5: ticker — shows the lines of every .ticker one by one, sliding up ----------
  // One timer for the whole page, every tickerSeconds (0 = off); stopped while the app is hidden.
  let tickerT = 0;
  function ticker(lines) {
    const el = DR.h('span.ticker', { 'aria-hidden': 'true' }, DR.h('span.tick-line', null, lines[0] || ''));
    el._lines = lines; el._i = 0;
    return el;
  }
  function stepTicker() {
    for (const el of document.querySelectorAll('.ticker')) {
      const L = el._lines || []; if (L.length < 2) continue;
      el._i = (el._i + 1) % L.length;
      for (const o of el.querySelectorAll('.tick-line')) { o.classList.add('out'); setTimeout(() => o.remove(), DR.CONFIG.TICK_ANIM_MS); }
      el.append(DR.h('span.tick-line.in', null, L[el._i]));
    }
  }
  function startTicker() {
    clearInterval(tickerT); tickerT = 0;
    const sec = Number(DR.store.S().tickerSeconds);
    if (sec > 0 && document.visibilityState === 'visible') tickerT = setInterval(stepTicker, sec * 1000);
  }
  function stopTicker() { clearInterval(tickerT); tickerT = 0; }
  // Lines for a Now block: section first, then each task still to do.
  function nowLines(b) {
    const s = b.section;
    const head = `${s.icon || ''} ${s.name} · ${DR.fmtTime(b.start)}${b.end ? '–' + DR.fmtTime(b.end) : ''}`;
    return [head, ...(b.pending || []).map((x) => '→ ' + x.text + (x.time ? ' · ' + DR.fmtTime(x.time) : ''))];
  }

  // ---------- "Now" strip in the top bar (v1.5: hidden on Today, which has the Now card; text is a ticker) ----------
  function updateNowStrip() {
    const el = DR.$('#now-strip'); if (!el) return;
    const b = DR.store.currentBlock();
    startTicker();
    if (!b || route() === 'today') { el.hidden = true; return; }
    const s = b.section, left = b.total - b.done;
    el.hidden = false;
    el.classList.toggle('upcoming', !!b.upcoming);
    el.replaceChildren(
      DR.h('span.now-label', null, b.upcoming ? 'Up next' : 'Now'),
      ticker(nowLines(b)),
      DR.h('span.now-left', null, left ? `${left} left` : 'done ✓'));
    el.setAttribute('aria-label', `${b.upcoming ? 'Up next' : 'Now'}: ${s.name}, ${left} items left${left ? ': ' + b.pending.map((x) => x.text).join(', ') : ''}. Open Today.`);
  }

  // ---------- v1.6: tick with feedback (short vibration + Undo message) ----------
  function setVal(k, it, v) {
    const st = DR.store, S = st.S(), prev = st.val(k, it.id);
    const before = st.dayScore(k).pct; // v1.8
    st.setVal(k, it.id, v);
    // if (S.celebrate && before < 100 && st.dayScore(k).pct === 100) celebrate(); // v1.8
    const up = it.type === 'count' ? Number(v || 0) > Number(prev || 0) : v === true && prev !== true;
    checkCelebrate(k, before, up); // v2.0: every step %, 100%, and every extra tick after 100%
    if (S.haptics && navigator.vibrate) { try { navigator.vibrate(DR.CONFIG.HAPTIC_MS); } catch (e) { /* not allowed: ignore */ } }
    if (S.tickSound !== false) tickFeedback(up); // v3.6: sound + emoji on tick, soft sound on untick
    if (!S.undoToast) return;
    // v2.4: const msg = it.type === 'count' ? `${it.text}: ${v || 0} ${it.unit || ''}` : (v ? '✓ ' : 'Unticked: ') + it.text;
    const msg = it.type === 'count' ? DR.coach.t('say.count', { item: it.text, v: v || 0, unit: it.unit || '' }) : DR.coach.t(v ? 'say.tick' : 'say.untick', { item: it.text });
    DR.toast(msg, null, { label: 'Undo', ms: DR.CONFIG.UNDO_MS, fn: () => st.setVal(k, it.id, prev) });
  }

  // ---------- v1.6: backup file + reminder (data lives only on this device unless GitHub sync is on) ----------
  const DAY_MS = 86400000;
  function backupDue() {
    const st = DR.store, S = st.S(), b = st.local.backup, days = Number(S.backupReminderDays);
    if (st.demo || !days || DR.sync.ready()) return false;
    if (Date.now() < (b.snoozeUntil || 0)) return false;
    if (Object.keys(st.data.logs).length < DR.CONFIG.BACKUP_MIN_DAYS) return false;
    return Date.now() - (b.last || 0) > days * DAY_MS;
  }
  function markBackup() { const st = DR.store; st.local.backup.last = Date.now(); st.local.backup.snoozeUntil = 0; st.persistLocal(); }
  function downloadBackup() {
    const st = DR.store;
    DR.download(`daily-routine-backup-${st.today()}.json`, st.exportJSON(), 'application/json');
    // v2.4: markBackup(); DR.toast('Backup file saved (Downloads)', 'ok'); DR.app.render();
    markBackup(); DR.toast(DR.coach.t('say.backupSaved'), 'ok'); DR.app.render();
  }
  // Share sheet → Google Drive, WhatsApp, Files, email… Android only shares .txt-type files, so the copy is named .txt
  // (Restore accepts .json and .txt). Falls back to a download where sharing files is not supported.
  async function shareBackup() {
    const st = DR.store, f = new File([st.exportJSON()], `daily-routine-backup-${st.today()}.txt`, { type: 'text/plain' });
    if (!(navigator.canShare && navigator.canShare({ files: [f] }))) return downloadBackup();
    try { await navigator.share({ files: [f], title: 'Daily Routine backup' }); }
    catch (e) { if (e.name === 'AbortError') return; return downloadBackup(); }
    // v2.4: markBackup(); DR.toast('Backup shared', 'ok'); DR.app.render();
    markBackup(); DR.toast(DR.coach.t('say.backupShared'), 'ok'); DR.app.render();
  }
  function snoozeBackup() { const st = DR.store; st.local.backup.snoozeUntil = Date.now() + DR.CONFIG.BACKUP_SNOOZE_MS; st.persistLocal(); DR.app.render(); }
  const lastBackupText = () => { const t = DR.store.local.backup.last; return t ? new Date(t).toLocaleString() : 'never'; };
  function backupCard() {
    if (!backupDue()) return null;
    return DR.h('section.card.backup-card', { 'aria-label': 'Backup reminder' },
      // DR.h('p', null, DR.h('strong', null, '💾 Time for a backup'), DR.h('br'),  (v2.0)
      DR.h('p', null, DR.h('strong', null, DR.coach.t('backup')), DR.h('br'),
        DR.h('span.muted', null, `Your ticks are saved only on this phone. Last backup: ${lastBackupText()}. Save a copy to Google Drive, WhatsApp or Files, or turn on GitHub sync.`)),
      DR.h('div.btn-row', null,
        DR.h('button.btn.small', { type: 'button', onclick: shareBackup }, 'Back up now'),
        DR.h('button.btn.small.ghost', { type: 'button', onclick: snoozeBackup }, 'Later')));
  }

  // ---------- v1.8: 100% celebration ----------
  // function celebrate() {  (v1.8: confetti only, skipped with reduce motion)
  //   DR.toast('🎉 100% day — every task done!', 'ok');
  //   if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  //   const box = DR.h('div.confetti', { 'aria-hidden': 'true' });
  //   for (let i = 0; i < DR.CONFIG.CONFETTI_COUNT; i++) {
  //     box.append(DR.h('i', { style: { left: Math.random() * 100 + '%', '--d': (Math.random() * 0.6).toFixed(2) + 's', '--x': (Math.random() * 120 - 60).toFixed(0) + 'px', '--h': Math.floor(Math.random() * 360) } }));
  //   }
  //   document.body.append(box);
  //   setTimeout(() => box.remove(), DR.CONFIG.CELEBRATE_MS);
  // }

  // v2.0: random falling celebration (petals, hearts, smileys, clapping, party, confetti) + banner.
  // Plays even when the phone has "reduce motion" on (the user asked for it); turn off in Settings → General.
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const rnd = (a, b) => a + Math.random() * (b - a);
  function celebrate(kind, pct) {
    const C = DR.CONFIG, S = DR.store.S();
    kind = kind || 'full';
    // const text = kind === 'step' ? `${pct}% done — ${pick(C.CELEBRATE_TEXT.step)}` : pick(C.CELEBRATE_TEXT[kind]);  (v2.0)
    // const text = DR.coach ? DR.coach.t('cheer.' + kind, { pct }) : pick(C.CELEBRATE_TEXT[kind] || C.CELEBRATE_TEXT.full); // v2.1: with the user's name
    const ninja = DR.ninja && DR.ninja.on(); // v3.4: Cyber Ninja — mission lines and falling code
    const text = DR.coach ? DR.coach.t((ninja && kind !== 'birthday' ? 'ninja.cheer.' : 'cheer.') + kind, { pct }) : pick(C.CELEBRATE_TEXT[kind] || C.CELEBRATE_TEXT.full);
    const keys = Object.keys(C.CELEBRATIONS);
    const style = C.CELEBRATIONS[S.celebrateStyle] ? S.celebrateStyle : pick(keys);
    // const items = C.CELEBRATIONS[style].items;  (v2.0)
    // const items = C.CELEBRATIONS[style].items.concat(DR.variety ? DR.variety.pool(C.CELEBRATIONS[style].pool) : []); // v2.8: + a whole emoji pool
    const items = ninja ? C.NINJA.CELEBRATE_ITEMS : C.CELEBRATIONS[style].items.concat(DR.variety ? DR.variety.pool(C.CELEBRATIONS[style].pool) : []); // v3.4
    document.querySelectorAll('.confetti, .cheer').forEach((x) => x.remove());
    const box = DR.h('div.confetti', { 'aria-hidden': 'true' });
    const n = Math.round(rnd(C.CELEBRATE_PIECES[0], C.CELEBRATE_PIECES[1]));
    const fall = C.FALL_SPEEDS[S.fallSpeed] || C.FALL_SPEEDS.slow; // v3.5
    for (let i = 0; i < n; i++) {
      const it = pick(items);
      // const st = { left: rnd(0, 100) + '%', '--d': rnd(0, 0.9).toFixed(2) + 's', '--t': rnd(2, 3.2).toFixed(2) + 's',  (v2.0)
      const st = { left: rnd(0, 100) + '%', '--d': rnd(C.PIECE_DELAY_S[0], C.PIECE_DELAY_S[1]).toFixed(2) + 's', '--t': rnd(fall[0], fall[1]).toFixed(2) + 's', // v3.5: speed from Settings (slow motion by default)
        '--x': rnd(-80, 80).toFixed(0) + 'px', '--r': rnd(-540, 540).toFixed(0) + 'deg', '--s': rnd(0.7, 1.4).toFixed(2), '--h': Math.floor(rnd(0, 360)), '--ph': pick((ninja ? C.NINJA.PETAL_HUES : C.PETAL_HUES) || [340]) }; // v2.8: --ph petal colour (v3.4: green in ninja)
      box.append(it === 'confetti' ? DR.h('i', { style: st }) : it === 'petal' ? DR.h('i.petal', { style: st }) : DR.h('i.emoji', { style: st }, it));
    }
    // box.append(DR.h('div.cheer', null, text)); document.body.append(box); DR.toast(text, 'ok');  (first draft: toasts piled up)
    const cheer = DR.h('div.cheer', { role: 'status' }, text); // one banner, read out by screen readers
    // if (DR.bot) DR.bot.cheer(); // v2.3: Buddy jumps with you
    if (DR.bot) DR.bot.party(); // v3.0: Buddy dances in the middle with a tune (falls back to a jump)
    if (S.petalTouch) { box.classList.add('touchable'); box.addEventListener('pointerdown', burst); } // v3.0
    document.body.append(box, cheer);
    // setTimeout(() => { box.remove(); cheer.remove(); }, C.CELEBRATE_MS + 900);  (v2.0)
    tapN = 0; // v3.5: taps climb the scale again
    setTimeout(() => cheer.remove(), C.CELEBRATE_MS + 900); // banner as before
    // v3.5: pieces fall at the chosen speed; "⏩ Clear" speeds them up so they finish at once
    const clear = DR.h('button.fall-clear', { type: 'button', onclick: () => rush(box, clear) }, DR.coach.t('say.fallClear'));
    if (fall[1] >= C.FALL_SPEEDS.normal[0]) document.body.append(clear); // no button for the fast setting
    setTimeout(() => { box.remove(); clear.remove(); }, (fall[1] + C.PIECE_DELAY_S[1]) * 1000 + 500);
  }
  // v3.0: touching a falling petal/emoji bursts it into sparks with a pop, a buzz and a floating "+1"
  let tapN = 0; // v3.5: taps in this celebration (for the rising notes)
  // v3.5: finish the fall quickly (smooth: the running animations just play faster)
  function rush(box, btn) {
    btn.remove();
    const anims = box.getAnimations ? box.getAnimations({ subtree: true }) : [];
    if (!anims.length) return box.remove();
    anims.forEach((x) => { x.playbackRate = DR.CONFIG.FALL_RUSH_RATE; });
    Promise.all(anims.map((x) => x.finished.catch(() => {}))).then(() => box.remove());
  }
  function burst(e) {
    const p = e.target.closest('.confetti i'); if (!p) return;
    e.preventDefault(); const C = DR.CONFIG, r = p.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const look = p.classList.contains('emoji') ? p.textContent : '🌸';
    p.remove();
    for (let i = 0; i < C.PIECE_SPARKS; i++) {
      const a = (i / C.PIECE_SPARKS) * Math.PI * 2, d = 40 + Math.random() * 30;
      const s = DR.h('span.spark', { 'aria-hidden': 'true', style: { left: x + 'px', top: y + 'px', '--sx': Math.cos(a) * d + 'px', '--sy': Math.sin(a) * d + 'px', '--h': Math.floor(Math.random() * 360) } });
      document.body.append(s); setTimeout(() => s.remove(), 700);
    }
    const plus = DR.h('span.plus-one', { 'aria-hidden': 'true', style: { left: x + 'px', top: y + 'px' } }, '+1 ' + look);
    document.body.append(plus); setTimeout(() => plus.remove(), 900);
    // if (DR.sound) DR.sound.pop();  (v3.0)
    if (DR.sound && DR.store.S().tapSound !== false) DR.sound.tap(tapN++, DR.ninja && DR.ninja.on()); // v3.5: a different sound each tap, rising notes
    if (navigator.vibrate) { try { navigator.vibrate(12); } catch (x) { /* ignore */ } }
  }

  // v3.6: tick feedback in every theme — a sound, and on a tick a small emoji pops up from the box you touched.
  // One small element with a CSS animation, removed after 900 ms (no work left running).
  function tickFeedback(up) {
    const ninja = !!(DR.ninja && DR.ninja.on()), C = DR.CONFIG;
    if (DR.sound) DR.sound.tick(up, ninja);
    if (!up || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const src = document.activeElement && document.activeElement !== document.body ? document.activeElement.getBoundingClientRect() : null;
    const x = src && src.width ? src.left + src.width / 2 : innerWidth / 2, y = src && src.height ? src.top : innerHeight / 2;
    const list = ninja ? C.TICK_EMOJIS_NINJA : C.TICK_EMOJIS;
    const n = DR.h('span.tick-pop', { 'aria-hidden': 'true', style: { left: x + 'px', top: y + 'px' } }, list[Math.floor(Math.random() * list.length)]);
    document.body.append(n); setTimeout(() => n.remove(), 900);
  }

  // Called after any change that made progress on day k (before = % before the change).
  function checkCelebrate(k, before, up) {
    const st = DR.store, S = st.S(); if (!S.celebrate || !up || st.isRest(k)) return;
    const after = st.dayScore(k).pct, step = Number(S.celebrateStep) || 0;
    if (before === 100 && after === 100) return celebrate('extra');
    if (after === 100 && before < 100) return celebrate('full');
    if (step > 0 && Math.floor(after / step) > Math.floor(before / step)) return celebrate('step', Math.floor(after / step) * step);
  }

  // ---------- v2.1: welcome screen — asks the name (required) and optional details once ----------
  function onboard() {
    const st = DR.store;
    if (!DR.coach.needsProfile() || st.demo || document.querySelector('.onboard')) return;
    if (document.body.classList.contains('locked')) { // wait for the PIN screen to close
      const mo = new MutationObserver(() => { if (!document.body.classList.contains('locked')) { mo.disconnect(); onboard(); } });
      mo.observe(document.body, { attributes: true, attributeFilter: ['class'] }); return;
    }
    const S = st.S(), C = DR.CONFIG, h = DR.h;
    const nameIn = h('input', { name: 'name', required: true, maxlength: C.NAME_MAX, autocomplete: 'given-name', placeholder: 'e.g. Praveen' });
    const goalIn = h('input', { name: 'goal', maxlength: 80, placeholder: 'e.g. Fit body & clear skin' });
    const bdayIn = h('input', { name: 'birthday', type: 'date' });
    const langIn = h('select', { name: 'lang' }, [['hinglish', 'Hinglish (Namaste! Chalo shuru karein)'], ['english', "English (Hello! Let's begin)"]].map(([v, t]) => h('option', { value: v, selected: S.msgLang === v }, t)));
    const dlg = h('dialog.onboard', { 'aria-labelledby': 'ob-title' },
      h('form', { method: 'dialog', onsubmit: (e) => {
        const n = nameIn.value.trim();
        if (!n) { e.preventDefault(); nameIn.focus(); return; }
        st.setSetting('profile', { name: n, goal: goalIn.value.trim(), birthday: bdayIn.value || '' });
        st.setSetting('msgLang', langIn.value);
        setTimeout(() => { dlg.remove(); DR.toast(DR.coach.t('welcome'), 'ok'); celebrate('full'); if (DR.bot) DR.bot.tick(true); }, 0);
      } },
        h('div.ob-wave', { 'aria-hidden': 'true' }, '👋'),
        h('h2#ob-title', null, 'Namaste! Welcome 🙏'),
        h('p.muted', null, `${S.title} aapke saath roz chalega — cheer karega, yaad dilayega, aur aapki jeet celebrate karega. Pehle thoda parichay ho jaaye 🙂`),
        h('label.field', null, h('span', null, 'Aapka naam * (Your name)'), nameIn),
        h('label.field', null, h('span', null, 'Aapka goal — optional'), goalIn),
        h('label.field', null, h('span', null, 'Janamdin — optional (birthday wish ke liye 🎂)'), bdayIn),
        h('label.field', null, h('span', null, 'Messages ki bhasha'), langIn),
        h('p.muted.small', null, 'Sab kuch sirf aapke phone (aur aapke private sync) mein rehta hai. Settings → Profile mein kabhi bhi badlo.'),
        h('button.btn.big', { type: 'submit' }, "Chalo shuru karein 🚀")));
    dlg.addEventListener('cancel', (e) => e.preventDefault()); // the name is required: Esc / Back does not skip it
    document.body.append(dlg); dlg.showModal(); nameIn.focus();
  }
  // Birthday: one celebration on the first open of the day.
  function birthdayCheck() {
    const st = DR.store, ui = st.local.ui;
    if (!DR.coach.isBirthday() || ui.bdayShown === st.today() || st.demo) return;
    ui.bdayShown = st.today(); st.persistLocal(); setTimeout(() => celebrate('birthday'), 900);
  }

  // ---------- v1.8: "Mark done" from a notification ----------
  function markDone(k, ids) {
    const st = DR.store; if (!k || !ids || !ids.length) return;
    const done = [], before = st.dayScore(k).pct;
    for (const id of ids) {
      const it = st.findItem(id); if (!it) continue;
      if (!st.isDone(k, it)) { st.setVal(k, id, it.type === 'count' ? Number(it.target) || 1 : true); done.push(it.text); }
    }
    // v2.4: if (done.length) DR.toast('✓ Marked done: ' + done.join(', '), 'ok');
    if (done.length) DR.toast(DR.coach.t('say.markedDone', { items: done.join(", ") }), 'ok');
    checkCelebrate(k, before, done.length > 0); // v2.0
  }
  function doneFromUrl() { // ./?done=id1,id2&day=YYYY-MM-DD#today (opened by the notification button)
    const q = new URLSearchParams(location.search);
    if (!q.has('done')) return;
    markDone(q.get('day'), q.get('done').split(',').filter(Boolean));
    history.replaceState(null, '', location.pathname + location.hash);
  }

  // ---------- v1.8: share a progress picture ----------
  // (v1.8 version: 4 tiles + plain bars, kept for reference)
  // async function shareProgress() {
  //   const st = DR.store, S = st.S(), N = DR.CONFIG.SHARE_IMG_SIZE, t = st.today();
  //   const cs = getComputedStyle(document.documentElement), accent = cs.getPropertyValue('--accent').trim() || S.accent;
  //   const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  //   const font = (w, px) => `${w} ${px}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  //   const P = DR.CONFIG.SHARE_COLORS;
  //   g.fillStyle = P.bg; g.fillRect(0, 0, N, N);
  //   g.fillStyle = accent; g.fillRect(0, 0, N, 200);
  //   g.fillStyle = P.head; g.font = font(800, 64); g.fillText(S.title, 60, 110);
  //   g.font = font(500, 34); g.fillText(DR.fmtDate(t), 60, 165);
  //   const s = st.streaks(), wk = st.weekCompare(), today = st.dayScore(t);
  //   const tiles = [['Today', today.rest ? 'Rest' : today.pct + '%'], ['Streak', s.cur + (s.cur === 1 ? ' day' : ' days')], ['This week', (wk.cur ?? '—') + '%'], ['Last 30 days', st.avgPct(30) + '%']];
  //   tiles.forEach(([label, val], i) => {
  //     const x = 60 + (i % 2) * 490, y = 250 + Math.floor(i / 2) * 210;
  //     g.fillStyle = P.tile; g.beginPath(); g.roundRect(x, y, 470, 180, 24); g.fill();
  //     g.fillStyle = P.label; g.font = font(600, 32); g.fillText(label, x + 32, y + 58);
  //     g.fillStyle = P.value; g.font = font(800, 76); g.fillText(val, x + 32, y + 145);
  //   });
  //   const keys = st.rangeKeys(30), top = 720, hgt = 240, w = (N - 120) / 30;
  //   g.fillStyle = P.label; g.font = font(600, 30); g.fillText('Daily % — last 30 days', 60, top - 20);
  //   keys.forEach((k, i) => { const p = st.dayScore(k).pct; g.fillStyle = p >= S.goalPercent ? accent : P.bar;
  //     g.fillRect(60 + (30 - keys.length + i) * w + 4, top + hgt - (hgt * Math.max(p, 2)) / 100, w - 8, (hgt * Math.max(p, 2)) / 100); });
  //   g.fillStyle = P.foot; g.font = font('italic 500', 30); g.fillText(S.motto || '', 60, N - 60);
  //   const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  //   const f = new File([blob], `progress-${t}.png`, { type: 'image/png' });
  //   if (navigator.canShare && navigator.canShare({ files: [f] })) {
  //     try { await navigator.share({ files: [f], title: S.title }); return; } catch (e) { if (e.name === 'AbortError') return; }
  //   }
  //   const url = URL.createObjectURL(blob); const a = DR.h('a', { href: url, download: f.name }); document.body.append(a); a.click(); a.remove();
  //   setTimeout(() => URL.revokeObjectURL(url), 2000); DR.toast('Picture saved (Downloads)', 'ok');
  // }

  // v2.0: fuller picture — today ring, 6 stat tiles (same numbers as Stats), chart with goal line, scale and dates.
  async function shareProgress() {
    const st = DR.store, S = st.S(), C = DR.CONFIG, P = C.SHARE_COLORS, W = C.SHARE_IMG_W, H = C.SHARE_IMG_H, t = st.today();
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || S.accent;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const font = (w, px) => `${w} ${px}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
    const rr = (x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }; // older Safari has no roundRect
    const fit = (txt, w, max, weight) => { let px = max; g.font = font(weight, px); while (px > 20 && g.measureText(txt).width > w) g.font = font(weight, --px); return txt; };
    const pct = (v) => (v == null ? '—' : v + '%');
    const sc = st.dayScore(t), s = st.streaks(), wk = st.weekCompare(), tot = st.totals(), m = st.monthAvg(), d30 = st.avgPct(30);
    // background + header
    g.fillStyle = P.bg; g.fillRect(0, 0, W, H);
    g.fillStyle = accent; g.fillRect(0, 0, W, 190);
    // g.fillStyle = P.head; g.fillText(fit(S.title, W - 120, 64, 800), 60, 100);  (v2.0)
    g.fillStyle = P.head; g.fillText(fit(DR.coach.name() ? DR.coach.t('pictureTitle') : S.title, W - 120, 64, 800), 60, 100); // v2.1: "{name} ki progress"
    g.font = font(500, 34); g.fillText(DR.fmtDate(t), 60, 155);
    // today ring
    const cx = 170, cy = 345, R = 105;
    g.lineWidth = 26; g.strokeStyle = P.tile; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
    if (!sc.rest && sc.pct > 0) { g.strokeStyle = accent; g.lineCap = 'round'; g.beginPath(); g.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * sc.pct) / 100); g.stroke(); }
    g.fillStyle = P.value; g.textAlign = 'center'; g.font = font(800, sc.rest ? 56 : 60); g.fillText(sc.rest ? '😴' : sc.pct + '%', cx, cy + 20); g.textAlign = 'left';
    g.fillStyle = P.label; g.font = font(600, 34); g.fillText('Today', 330, 300);
    g.fillStyle = P.value; g.font = font(800, 52); g.fillText(sc.rest ? 'Rest day' : `${sc.done} of ${sc.total} done`, 330, 365);
    g.fillStyle = P.foot; g.font = font(500, 30); g.fillText(sc.rest ? 'Not scored · streak kept' : (sc.pct >= S.goalPercent ? '✓ Daily goal met' : `Daily goal ${S.goalPercent}%`), 330, 412);
    // 6 tiles (3 × 2)
    const wkD = wk.cur != null && wk.prev != null ? `${wk.cur - wk.prev >= 0 ? '▲' : '▼'} ${Math.abs(wk.cur - wk.prev)} vs last week` : 'so far';
    const tiles = [
      ['Streak', `${s.cur} day${s.cur === 1 ? '' : 's'}`, `best ${s.best}`], ['This week', pct(wk.cur), wkD], ['This month', pct(m), 'average'],
      ['Last 30 days', pct(d30), 'average'], ['100% days', String(s.perfect), `of ${tot.tracked} tracked`], ['Total ticks', String(tot.ticks), `${tot.active} active days`]];
    const tw = (W - 120 - 40) / 3, th = 170;
    tiles.forEach(([label, val, sub], i) => {
      const x = 60 + (i % 3) * (tw + 20), y = 490 + Math.floor(i / 3) * (th + 20);
      g.fillStyle = P.tile; rr(x, y, tw, th, 22); g.fill();
      g.fillStyle = P.label; g.font = font(600, 28); g.fillText(label, x + 24, y + 46);
      g.fillStyle = P.value; g.fillText(fit(val, tw - 48, 60, 800), x + 24, y + 112);
      g.fillStyle = P.foot; g.fillText(fit(sub, tw - 48, 24, 500), x + 24, y + 148);
    });
    // chart: last 30 days with 0/50/100 scale, goal line, first/last date
    const keys = st.rangeKeys(30), top = 930, hgt = 250, left = 120, right = W - 60, bw = (right - left) / 30;
    g.fillStyle = P.label; g.font = font(600, 30); g.fillText(`Daily % — last 30 days  ·  - - - goal ${S.goalPercent}%`, 60, top - 30);
    g.font = font(500, 22); g.fillStyle = P.foot; g.strokeStyle = P.tile; g.lineWidth = 2;
    [0, 50, 100].forEach((v) => { const y = top + hgt - (hgt * v) / 100; g.fillText(v + '%', 60, y + 8); g.beginPath(); g.moveTo(left, y); g.lineTo(right, y); g.stroke(); });
    keys.forEach((k, i) => { const d = st.dayScore(k), p = d.rest ? 0 : d.pct, x = left + (30 - keys.length + i) * bw;
      g.fillStyle = d.rest ? P.tile : p >= S.goalPercent ? accent : P.bar;
      const bh = d.rest ? hgt : (hgt * Math.max(p, 2)) / 100; g.fillRect(x + 3, top + hgt - bh, bw - 6, bh); });
    const gy = top + hgt - (hgt * S.goalPercent) / 100;
    g.setLineDash([10, 8]); g.strokeStyle = P.value; g.lineWidth = 3; g.beginPath(); g.moveTo(left, gy); g.lineTo(right, gy); g.stroke(); g.setLineDash([]);
    g.textAlign = 'right'; // goal label is in the heading (v2.0: drawn on the bars it overlapped)
    if (keys.length) { g.fillStyle = P.foot; g.font = font(500, 22); g.fillText(DR.fmtDate(keys[keys.length - 1], { day: 'numeric', month: 'short' }), right, top + hgt + 34);
      g.textAlign = 'left'; g.fillText(DR.fmtDate(keys[0], { day: 'numeric', month: 'short' }), left + (30 - keys.length) * bw, top + hgt + 34); }
    g.textAlign = 'left';
    // footer
    g.fillStyle = P.foot; g.fillText(fit(S.motto || '', W - 120, 30, 'italic 500'), 60, H - 50);
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    const f = new File([blob], `progress-${t}.png`, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      try { await navigator.share({ files: [f], title: S.title }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const url = URL.createObjectURL(blob); const a = DR.h('a', { href: url, download: f.name }); document.body.append(a); a.click(); a.remove();
    // v2.4: setTimeout(() => URL.revokeObjectURL(url), 2000); DR.toast('Picture saved (Downloads)', 'ok');
    setTimeout(() => URL.revokeObjectURL(url), 2000); DR.toast(DR.coach.t('say.pictureSaved'), 'ok');
  }

  // ---------- v1.4: online / offline chip ----------
  function updateNet() {
    const c = DR.$('#net-chip'); if (!c) return;
    c.hidden = navigator.onLine;
    if (route() === 'settings') { DR.app.skipRender = false; render(); }
  }

  // ---------- v1.4: Back button stays inside the app ----------
  // A guard history entry sits under the app: Back from the first screen shows a hint,
  // and only a second Back within BACK_EXIT_MS leaves the app.
  let lastBack = 0;
  function initBackGuard() {
    history.replaceState({ dr: 'base' }, '');
    history.pushState({ dr: 'app' }, '');
    addEventListener('popstate', (e) => {
      if (!e.state || e.state.dr !== 'base') return; // normal in-app Back: hashchange renders the previous screen
      if (route() !== 'today') { history.pushState({ dr: 'app' }, '', '#today'); render(); return; } // Back from any tab goes Home first
      if (Date.now() - lastBack < DR.CONFIG.BACK_EXIT_MS) { history.back(); return; }
      lastBack = Date.now();
      history.pushState({ dr: 'app' }, '');
      // v2.4: DR.toast('Press Back again to close the app');
      DR.toast(DR.coach.t('say.backAgain'));
    });
  }

  // ---------- v1.4: save everything before the app is hidden or closed ----------
  function flushOnHide() {
    const a = document.activeElement;
    if (a && a.matches && a.matches('input, textarea')) a.blur(); // fires "change" → saves the field now
    if (DR.sync.flush) DR.sync.flush();
  }

  // ---------- v1.4: light timer — runs only while the app is visible ----------
  let tick = 0;
  function startTick() {
    stopTick();
    tick = setInterval(() => {
      updateNowStrip();
      if (DR.bot) DR.bot.tick(); // v2.3: greets when the time of day changes
      if (route() === 'today' && !document.querySelector('dialog[open]') && !document.activeElement.matches('textarea,input')) render();
      if (DR.notify) DR.notify.schedule();
    }, DR.CONFIG.TICK_MS);
  }
  function stopTick() { clearInterval(tick); tick = 0; }

  function init() {
    DR.store.load();
    applyLook(); applyTitle(); applyDemo(); updateThemeBtn();
    DR.$('#theme-btn').addEventListener('click', toggleTheme);
    DR.$('#demo-exit').addEventListener('click', () => setDemo(false));
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', updateThemeBtn);
    DR.store.onChange(() => {
      // if (DR.app.skipRender) { DR.app.skipRender = false; if (route() !== 'settings') render(); return; }  (v1.3)
      updateNowStrip(); if (DR.notify) DR.notify.schedule();
      if (DR.coach.needsProfile()) onboard(); // v2.1: e.g. after "Delete all data" or leaving the demo
      if (DR.bot) { if (DR.store.S().bot) DR.bot.mount(); else DR.bot.unmount(); } // v2.3: setting switched
      if (DR.app.skipRender) { DR.app.skipRender = false; return; } // quiet save: keep focus and cursor
      if (document.body.classList.contains('locked')) return;
      render(); applyTitle(); applyLook();
    });
    addEventListener('hashchange', render);
    addEventListener('storage', (e) => { // another tab changed data or theme
      if (e.key === DR.CONFIG.THEME_KEY) { setTheme(e.newValue || 'system'); updateThemeBtn(); }
      if (e.key === DR.CONFIG.DEMO_FLAG_KEY) { DR.store.load(); applyDemo(); render(); }
      if (e.key === DR.CONFIG.STORAGE_KEY) { DR.store.load(); render(); applyTitle(); applyLook(); }
    });
    // Re-render Today when the date rolls over or the current section changes.
    // setInterval(() => { if (route() === 'today' && document.visibilityState === 'visible' && !document.querySelector('dialog[open]') && !document.activeElement.matches('textarea,input[type=date]')) render(); }, 60000);  (v1.3)
    startTick();
    document.addEventListener('visibilitychange', () => {
      // if (document.visibilityState === 'hidden') { flushOnHide(); stopTick(); }  (v1.4)
      if (document.visibilityState === 'hidden') { flushOnHide(); stopTick(); stopTicker(); }
      else { startTick(); updateNowStrip(); if (route() === 'today') render(); }
    });
    addEventListener('pagehide', flushOnHide);
    addEventListener('online', updateNet); addEventListener('offline', updateNet);
    DR.$('#now-strip').addEventListener('click', () => {
      const b = DR.store.currentBlock(); location.hash = '#today';
      DR.views.today.setDate(DR.store.today());
      setTimeout(() => { const el = b && document.getElementById('sec-' + b.section.id); if (el) el.closest('section').scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 50);
    });
    doneFromUrl(); // v1.8: before the Back guard copies the URL
    if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.type === 'dr-done') markDone(e.data.k, e.data.ids); });
    initBackGuard();
    updateNowStrip(); updateNet();
    DR.lock.init();
    onboard(); birthdayCheck(); // v2.1
    if (DR.run) DR.run.init(); // v2.2: resumes a run that was in progress
    if (DR.variety) DR.variety.init(); // v2.8: fresh quotes when online
    if (DR.install) DR.install.init(); // v3.0: Install app bar in the browser
    // if (DR.bot) DR.bot.tick(true); // v2.3: Buddy says hello
    splash(() => { if (DR.bot) DR.bot.tick(true); }); // v2.7: welcome animation first, then Buddy says hello
    render();
    DR.sync.init();
    if (DR.ninja) { DR.ninja.init(); DR.ninja.apply(); } // v3.4: code rain when the Cyber Ninja theme is on
    if (DR.ninjaSound) DR.ninjaSound.init(); // v3.5: background hacker sound (optional)
    if (DR.notify) DR.notify.init();
    if (DR.push) DR.push.init(); // v3.2: phone push (app closed too)
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW not registered', e));
    }
  }

  // ---------- v2.7: welcome animation on open ----------
  // The markup is in index.html so it shows on the very first paint; here it gets the title + greeting and leaves.
  function splash(done) {
    const el = DR.$('#splash'), S = DR.store.S();
    if (!el) return done();
    if (!S.splash || DR.coach.needsProfile() || document.documentElement.classList.contains('no-splash')) { el.remove(); return done(); } // first start: the name dialog is the welcome
    el.querySelector('.sp-title').textContent = S.title;
    if (!DR.coach.needsProfile()) { const g = DR.coach.greeting(); el.querySelector('.sp-hello').textContent = `${g.emoji} ${g.title}`; }
    let ms = DR.CONFIG.SPLASH_MS;
    if (DR.ninja && DR.ninja.on()) ms = Math.max(ms, DR.ninja.boot(el.querySelector('.sp-hello'), S.title) + DR.CONFIG.SPLASH_MS / 3); // v3.4: "> booting…" typing, stays until typed
    let gone = false;
    const leave = () => { if (gone) return; gone = true; el.classList.add('out'); setTimeout(() => { el.remove(); done(); }, 380); };
    el.addEventListener('pointerdown', leave); // tap to skip
    // setTimeout(leave, DR.CONFIG.SPLASH_MS);  (v2.7)
    setTimeout(leave, ms); // v3.4
  }

  // DR.app = { render, setTheme, applyLook, applyTitle, skipRender: false, lastRoute: '' };  (v1.2)
  // DR.app = { render, setTheme, applyLook, applyTitle, setDemo, updateThemeBtn, updateNowStrip, skipRender: false, lastRoute: '' };  (v1.4)
  // DR.app = { render, setTheme, applyLook, applyTitle, setDemo, updateThemeBtn, updateNowStrip, ticker, nowLines, skipRender: false, lastRoute: '' };  (v1.5)
  DR.app = { render, setTheme, applyLook, applyTitle, setDemo, updateThemeBtn, updateNowStrip, ticker, nowLines,
    setVal, backupCard, shareBackup, downloadBackup, lastBackupText, celebrate, checkCelebrate, markDone, shareProgress, onboard, skipRender: false, lastRoute: '' };
  document.addEventListener('DOMContentLoaded', init);
})();
