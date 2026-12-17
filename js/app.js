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
  function setTheme(v) {
    const K = DR.CONFIG.THEME_KEY;
    if (v === 'light' || v === 'dark') localStorage.setItem(K, v); else localStorage.removeItem(K);
    document.querySelector('meta[name="color-scheme"]').content = localStorage.getItem(K) ?? 'light dark';
  }
  // Top-bar theme button (two-state): flips what you see now; going back to the system's choice clears the override.
  const sysDark = () => matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = () => { const v = localStorage.getItem(DR.CONFIG.THEME_KEY); return v ? v === 'dark' : sysDark(); };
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
    DR.toast(on ? 'Demo started — sample data' : 'Demo closed — your data is back', 'ok');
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
    st.setVal(k, it.id, v);
    if (S.haptics && navigator.vibrate) { try { navigator.vibrate(DR.CONFIG.HAPTIC_MS); } catch (e) { /* not allowed: ignore */ } }
    if (!S.undoToast) return;
    const msg = it.type === 'count' ? `${it.text}: ${v || 0} ${it.unit || ''}` : (v ? '✓ ' : 'Unticked: ') + it.text;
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
    markBackup(); DR.toast('Backup file saved (Downloads)', 'ok'); DR.app.render();
  }
  // Share sheet → Google Drive, WhatsApp, Files, email… Android only shares .txt-type files, so the copy is named .txt
  // (Restore accepts .json and .txt). Falls back to a download where sharing files is not supported.
  async function shareBackup() {
    const st = DR.store, f = new File([st.exportJSON()], `daily-routine-backup-${st.today()}.txt`, { type: 'text/plain' });
    if (!(navigator.canShare && navigator.canShare({ files: [f] }))) return downloadBackup();
    try { await navigator.share({ files: [f], title: 'Daily Routine backup' }); }
    catch (e) { if (e.name === 'AbortError') return; return downloadBackup(); }
    markBackup(); DR.toast('Backup shared', 'ok'); DR.app.render();
  }
  function snoozeBackup() { const st = DR.store; st.local.backup.snoozeUntil = Date.now() + DR.CONFIG.BACKUP_SNOOZE_MS; st.persistLocal(); DR.app.render(); }
  const lastBackupText = () => { const t = DR.store.local.backup.last; return t ? new Date(t).toLocaleString() : 'never'; };
  function backupCard() {
    if (!backupDue()) return null;
    return DR.h('section.card.backup-card', { 'aria-label': 'Backup reminder' },
      DR.h('p', null, DR.h('strong', null, '💾 Time for a backup'), DR.h('br'),
        DR.h('span.muted', null, `Your ticks are saved only on this phone. Last backup: ${lastBackupText()}. Save a copy to Google Drive, WhatsApp or Files, or turn on GitHub sync.`)),
      DR.h('div.btn-row', null,
        DR.h('button.btn.small', { type: 'button', onclick: shareBackup }, 'Back up now'),
        DR.h('button.btn.small.ghost', { type: 'button', onclick: snoozeBackup }, 'Later')));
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
      DR.toast('Press Back again to close the app');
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
    initBackGuard();
    updateNowStrip(); updateNet();
    DR.lock.init();
    render();
    DR.sync.init();
    if (DR.notify) DR.notify.init();
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW not registered', e));
    }
  }

  // DR.app = { render, setTheme, applyLook, applyTitle, skipRender: false, lastRoute: '' };  (v1.2)
  // DR.app = { render, setTheme, applyLook, applyTitle, setDemo, updateThemeBtn, updateNowStrip, skipRender: false, lastRoute: '' };  (v1.4)
  // DR.app = { render, setTheme, applyLook, applyTitle, setDemo, updateThemeBtn, updateNowStrip, ticker, nowLines, skipRender: false, lastRoute: '' };  (v1.5)
  DR.app = { render, setTheme, applyLook, applyTitle, setDemo, updateThemeBtn, updateNowStrip, ticker, nowLines,
    setVal, backupCard, shareBackup, downloadBackup, lastBackupText, skipRender: false, lastRoute: '' };
  document.addEventListener('DOMContentLoaded', init);
})();
