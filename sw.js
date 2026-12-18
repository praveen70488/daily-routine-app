/* sw.js — offline support. Network-first for app files (always fresh when online),
   cache fallback when offline. GitHub API calls are never cached. */
importScripts('js/config.js');
const CACHE = self.DR.CONFIG.CACHE_PREFIX + self.DR.CONFIG.APP_VERSION;
const SHELL = ['./', 'index.html', 'css/app.css', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png',
  'js/config.js', 'js/util.js', 'js/store.js', 'js/sync.js', 'js/lock.js', 'js/notify.js', 'js/coach.js', 'js/run.js', 'js/bot.js', 'js/variety.js', 'js/sound.js', 'js/install.js', 'js/push.js', 'js/ninja.js', 'js/ninja-sound.js',
  'js/views/today.js', 'js/views/month.js', 'js/views/stats.js', 'js/views/settings.js', 'js/views/help.js', 'js/app.js', 'icons/apple-touch-icon.png',
  'docs/Guide-v' + self.DR.CONFIG.APP_VERSION + '.html'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys
    .filter((k) => k.startsWith(self.DR.CONFIG.CACHE_PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return; // e.g. api.github.com
  e.respondWith(fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('index.html'))));
});

// v3.2: push from the GitHub Action (arrives even when the app is closed)
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: 'Daily Routine', body: e.data ? e.data.text() : '' }; }
  const opt = { body: d.body || '', tag: d.tag || self.DR.CONFIG.NOTIFY_TAG, renotify: true, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png',
    data: { url: './#today', k: d.k, ids: d.ids || [] } };
  if (d.ids && d.ids.length) opt.actions = [{ action: 'done', title: d.doneText || '✓ Mark done' }];
  e.waitUntil(self.registration.showNotification(d.title || 'Daily Routine', opt));
});

// v1.4: tapping a reminder notification opens (or focuses) the app on Today.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  // v1.8: "Mark done" button — the app ticks the items (open window gets a message; otherwise it opens with ?done=)
  const d = e.notification.data || {};
  if (e.action === 'done' && d.ids && d.ids.length) {
    e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const c = list.find((x) => x.url.startsWith(self.registration.scope));
      if (c) { c.postMessage({ type: 'dr-done', k: d.k, ids: d.ids }); return c.focus(); }
      return self.clients.openWindow(new URL(`./?done=${encodeURIComponent(d.ids.join(','))}&day=${encodeURIComponent(d.k)}#today`, self.registration.scope).href);
    }));
    return;
  }
  const url = new URL((e.notification.data && e.notification.data.url) || './#today', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if (c.url.startsWith(self.registration.scope)) { c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
