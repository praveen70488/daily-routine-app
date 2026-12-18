/* install.js — v3.0: "Install app" bar so nobody has to look in the browser's ⋮ menu.
   - Android / desktop Chrome & Edge: catches beforeinstallprompt and shows a bar; one tap opens the real install popup
     (browsers always need that one tap — a site can't install itself).
   - iPhone / iPad Safari: no install API exists, so the bar shows the two steps (Share → Add to Home Screen).
   - Already installed but opened in the browser: shows "open it from your home screen" (a site can't switch to the app itself).
   - Inside the installed app (standalone) nothing is shown. "Later" hides the bar for CONFIG.INSTALL_SNOOZE_MS. */
(function () {
  const DR = window.DR;
  const C = () => DR.CONFIG;
  let deferred = null, bar = null;
  const standalone = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const ui = () => DR.store.local.ui;
  const snoozed = () => Date.now() < (ui().installSnooze || 0);

  // function hide() { if (bar) { bar.remove(); bar = null; } }  (v3.0 first draft)
  function hide() { if (bar) { bar.remove(); bar = null; } document.body.classList.remove('has-install-bar'); } // v3.0: give the page its space back
  function later() { ui().installSnooze = Date.now() + C().INSTALL_SNOOZE_MS; DR.store.persistLocal(); hide(); }
  function show(kind) {
    if (standalone() || snoozed() || !DR.store.S().installBar) return;
    hide();
    const h = DR.h, t = (k) => DR.coach.t('say.' + k);
    const main = kind === 'prompt'
      ? h('button.btn.small', { type: 'button', onclick: install }, t('installBtn'))
      : null;
    bar = h('div.install-bar', { role: 'region', 'aria-label': t('installTitle') },
      h('span.install-icon', { 'aria-hidden': 'true' }, kind === 'installed' ? '✅' : '📲'),
      h('div.install-text', null,
        h('strong', null, kind === 'installed' ? t('installedTitle') : t('installTitle')),
        h('span', null, kind === 'ios' ? t('installIos') : kind === 'installed' ? t('installedText') : t('installText'))),
      h('div.install-btns', null, main, h('button.btn.small.ghost', { type: 'button', onclick: later }, t('installLater'))));
    document.body.append(bar);
    // v3.0: keep page room under the bar so it never covers the last row
    document.body.style.setProperty('--install-h', bar.offsetHeight + 'px');
    document.body.classList.add('has-install-bar');
  }
  async function install() {
    if (!deferred) return;
    deferred.prompt();
    const r = await deferred.userChoice.catch(() => null); deferred = null;
    if (r && r.outcome === 'accepted') hide(); else later();
  }
  async function checkInstalled() {
    try {
      if (!navigator.getInstalledRelatedApps) return false;
      const apps = await navigator.getInstalledRelatedApps();
      return apps.some((a) => a.platform === 'webapp');
    } catch (e) { return false; }
  }

  function init() {
    if (standalone()) return; // already running as the app
    addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; setTimeout(() => show('prompt'), C().INSTALL_SHOW_DELAY_MS); });
    // addEventListener('appinstalled', () => { deferred = null; hide(); DR.toast(DR.coach.t('say.installDone'), 'ok'); });
    addEventListener('appinstalled', () => { deferred = null; hide(); DR.toast(DR.coach.t('say.installDone'), 'ok'); setTimeout(() => { if (!bar) show('installed'); }, C().INSTALL_SHOW_DELAY_MS * 4); }); // v3.1: fires when install starts; then say how to open it
    setTimeout(async () => {
      if (deferred || bar) return;
      if (await checkInstalled()) show('installed');
      else if (isIOS()) show('ios');
    }, C().INSTALL_SHOW_DELAY_MS);
  }

  DR.install = { init, show, hide, standalone };
})();
