/* ninja.js — v3.4 "Cyber Ninja" theme extras: code rain behind the app and the "booting…" splash text.
   Colours and fonts live in css/app.css (v3.4 block); numbers and letters in CONFIG.NINJA.
   Rain pauses when the app is hidden, and is skipped when the phone asks for reduced motion. */
(function () {
  const DR = window.DR;
  const N = () => DR.CONFIG.NINJA;
  let canvas = null, ctx = null, drops = [], timer = 0;

  const on = () => document.documentElement.classList.contains('theme-ninja');
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wantRain = () => on() && DR.store.S().ninjaRain !== false && !reduced();

  function size() {
    if (!canvas) return;
    const dpr = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cols = Math.ceil(w / N().RAIN_FONT_PX);
    drops = Array.from({ length: cols }, (_, i) => drops[i] ?? Math.floor(Math.random() * -h / N().RAIN_FONT_PX));
  }
  function frame() {
    const f = N().RAIN_FONT_PX, chars = [...N().RAIN_CHARS], st = getComputedStyle(document.documentElement);
    ctx.fillStyle = `rgb(0 0 0 / ${N().RAIN_FADE})`;
    ctx.fillRect(0, 0, innerWidth, innerHeight);
    ctx.fillStyle = st.getPropertyValue('--accent').trim() || '#0f0';
    ctx.font = `${f}px ${st.getPropertyValue('--ninja-font') || 'monospace'}`;
    for (let i = 0; i < drops.length; i++) {
      ctx.fillText(chars[Math.floor(Math.random() * chars.length)], i * f, drops[i] * f);
      if (drops[i] * f > innerHeight && Math.random() > 0.975) drops[i] = 0;
      drops[i]++;
    }
  }
  function start() {
    if (canvas) return;
    canvas = DR.h('canvas.ninja-rain', { 'aria-hidden': 'true' }); ctx = canvas.getContext('2d');
    document.body.prepend(canvas); size();
    timer = setInterval(() => { if (document.visibilityState === 'visible') frame(); }, 1000 / N().RAIN_FPS);
    addEventListener('resize', size);
  }
  function stop() {
    clearInterval(timer); timer = 0; removeEventListener('resize', size);
    if (canvas) { canvas.remove(); canvas = ctx = null; drops = []; }
  }
  // Called on start, on theme change and when the rain setting changes.
  function apply() { if (wantRain()) start(); else stop(); }

  // Splash: type the "booting…" lines one after another.
  function boot(el, title) {
    if (!el) return;
    const lines = [0, 1, 2].map((i) => DR.coach.t('ninja.boot.' + i, { title })).filter(Boolean);
    const text = lines.join('\n'); let i = 0;
    el.classList.add('sp-boot'); el.textContent = '';
    const tick = setInterval(() => { el.textContent = text.slice(0, ++i); if (i >= text.length) clearInterval(tick); }, N().BOOT_TYPE_MS);
    return text.length * N().BOOT_TYPE_MS; // how long the typing takes
  }

  function init() {
    DR.store.onChange((reason) => { if (reason === 'settings') apply(); });
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', apply);
  }

  DR.ninja = { on, apply, start, stop, boot, init };
})();
