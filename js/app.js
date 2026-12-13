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

  function init() {
    DR.store.load();
    applyLook(); applyTitle(); applyDemo(); updateThemeBtn();
    DR.$('#theme-btn').addEventListener('click', toggleTheme);
    DR.$('#demo-exit').addEventListener('click', () => setDemo(false));
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', updateThemeBtn);
    DR.store.onChange(() => {
      if (DR.app.skipRender) { DR.app.skipRender = false; if (route() !== 'settings') render(); return; }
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
    setInterval(() => { if (route() === 'today' && document.visibilityState === 'visible' && !document.querySelector('dialog[open]') && !document.activeElement.matches('textarea,input[type=date]')) render(); }, 60000);
    DR.lock.init();
    render();
    DR.sync.init();
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW not registered', e));
    }
  }

  // DR.app = { render, setTheme, applyLook, applyTitle, skipRender: false, lastRoute: '' };  (v1.2)
  DR.app = { render, setTheme, applyLook, applyTitle, setDemo, updateThemeBtn, skipRender: false, lastRoute: '' };
  document.addEventListener('DOMContentLoaded', init);
})();
