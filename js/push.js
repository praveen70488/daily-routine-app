/* push.js — v3.2 phone push notifications that arrive even when the app is closed.
   How it works:
   1. Settings makes a push key pair here in the browser (WebCrypto). The public key is saved in settings;
      the private key is shown once to paste into a GitHub secret (never stored or uploaded by the app).
   2. "Turn on" subscribes this phone and uploads push.json next to the sync data file (private repo):
      { key, lead, dataFile, subs: [phone push addresses], plan: [reminders for the next days] } (lead = settings.pushExtra, v3.3).
   3. The GitHub Action (.github/workflows/push-reminders.yml) starts every 30 minutes, reads push.json, waits and sends
      each reminder at its alert time (minus `lead`), skipping items already ticked. (v3.2 checked every few minutes.)
   Everything comes from Settings / the routine — nothing here is fixed to one person. */
(function () {
  const DR = window.DR;
  const C = () => DR.CONFIG, S = () => DR.store.S(), L = () => DR.store.local.push;
  const t = (k, v) => DR.coach.t('say.' + k, v);

  const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64u = (s) => { const p = s.replace(/-/g, '+').replace(/_/g, '/'); const b = atob(p + '='.repeat((4 - (p.length % 4)) % 4)); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };

  const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !!(window.crypto && crypto.subtle);
  const on = () => !!(L() && L().on);

  // ---------- keys ----------
  async function makeKeys() {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
    const pub = new Uint8Array(65); pub[0] = 4; pub.set(unb64u(jwk.x), 1); pub.set(unb64u(jwk.y), 33);
    DR.store.setSetting('pushKey', b64u(pub));
    if (on()) { L().on = false; L().endpoint = ''; DR.store.persistLocal(); } // old phone address used the old key
    return jwk.d; // private key: shown once, then forgotten
  }

  // ---------- plan ----------
  function planFor(days) {
    const st = DR.store, out = [], first = st.today();
    for (let i = 0; i < days; i++) {
      const k = DR.addDays(first, i), d = DR.parseKey(k);
      for (const r of DR.notify.listFor(k)) {
        const [H, M] = r.at.split(':').map(Number);
        const when = new Date(d.getFullYear(), d.getMonth(), d.getDate(), H, M, 0, 0);
        if (H < (Number(S().dayStartHour) || 0)) when.setDate(when.getDate() + 1); // after midnight but still "this day"
        out.push({ id: `${k}|${r.at}|${r.title}`, at: when.getTime(), k, title: DR.coach.t('notify', { title: r.title }), body: r.body, ids: r.items.map((x) => x.id) });
      }
    }
    // return out.filter((r) => r.at > Date.now() - 60 * 60 * 1000);  (v3.2 draft: changed every minute → extra uploads)
    return out; // stays the same all day, so nothing is re-uploaded without a real change; the Action skips old ones
  }
  function hash(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return String(h); }

  // ---------- upload push.json ----------
  let busy = false;
  async function publish(opts) {
    opts = opts || {};
    if (!DR.sync.ready() || busy) return false;
    const plan = planFor(C().PUSH_PLAN_DAYS);
    // const sig = hash(JSON.stringify([S().pushKey, S().pushExtra, plan, opts.sub && opts.sub.endpoint, opts.remove]));  (draft)
    const sig = hash(JSON.stringify([S().pushKey, S().pushExtra, DR.sync.cfg().path, plan]));
    if (!opts.force && !opts.sub && !opts.remove && sig === L().planHash && Date.now() - L().lastPlan < C().PUSH_REPLAN_HOURS * 3600e3) return true;
    busy = true;
    try {
      const path = DR.sync.siblingPath(C().PUSH_FILE);
      for (let attempt = 0; attempt < 2; attempt++) {
        const cur = await DR.sync.getFile(path);
        const o = cur.data && typeof cur.data === 'object' ? cur.data : {};
        let subs = Array.isArray(o.subs) ? o.subs : [];
        if (opts.remove) subs = subs.filter((s) => s.endpoint !== opts.remove);
        if (opts.sub) subs = subs.filter((s) => s.endpoint !== opts.sub.endpoint).concat([Object.assign({ device: navigator.userAgentData ? navigator.userAgentData.platform : navigator.platform, added: new Date().toISOString() }, opts.sub)]);
        if (subs.some((s) => s.key && s.key !== S().pushKey)) subs = subs.filter((s) => s.key === S().pushKey); // made with an older key: no longer valid
        const next = { v: 1, key: S().pushKey, lead: Number(S().pushExtra) || 0, dataFile: DR.sync.cfg().path, updated: new Date().toISOString(), subs, plan };
        try { await DR.sync.putFile(path, next, cur.sha, 'Push reminders plan'); break; }
        catch (e) { if (e.status === 409 && attempt === 0) continue; throw e; }
      }
      L().planHash = sig; L().lastPlan = Date.now(); L().lastError = ''; DR.store.persistLocal();
      return true;
    } catch (e) {
      console.error(e); L().lastError = e.message; DR.store.persistLocal(); throw e;
    } finally { busy = false; }
  }

  // ---------- turn on / off ----------
  async function enable() {
    if (!supported()) throw new Error(t('pushNoSupport'));
    if (!S().pushKey) throw new Error(t('pushNoKey'));
    if (!DR.sync.ready()) throw new Error(t('pushNoSync'));
    if (await Notification.requestPermission() !== 'granted') throw new Error(t('pushDenied'));
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    const want = b64u(unb64u(S().pushKey));
    if (sub && sub.options && sub.options.applicationServerKey && b64u(sub.options.applicationServerKey) !== want) { await sub.unsubscribe(); sub = null; }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64u(S().pushKey) });
    const j = sub.toJSON();
    await publish({ sub: { endpoint: j.endpoint, keys: j.keys, key: S().pushKey } });
    L().on = true; L().endpoint = j.endpoint; DR.store.persistLocal();
    if (DR.notify) DR.notify.schedule(); // stops the in-app timer (push takes over)
  }
  async function disable() {
    const end = L().endpoint;
    try { const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (e) { /* ignore */ }
    L().on = false; L().endpoint = ''; DR.store.persistLocal();
    if (end) await publish({ remove: end }).catch(() => {});
    if (DR.notify) DR.notify.schedule();
  }

  // Values to copy into GitHub (Settings shows them).
  function setupInfo() {
    const s = DR.sync.cfg(), host = location.hostname, seg = location.pathname.split('/').filter(Boolean)[0] || '';
    const appRepo = host.endsWith('.github.io') ? `${host.replace('.github.io', '')}/${seg}` : '';
    return { dataRepo: s.owner && s.repo ? `${s.owner}/${s.repo}` : '', branch: s.branch, file: DR.sync.siblingPath(C().PUSH_FILE), appRepo };
  }

  const refresh = DR.debounce(() => { if (on()) publish().catch(() => {}); }, C().PUSH_PUBLISH_DEBOUNCE_MS);
  async function init() {
    if (!supported()) return;
    DR.store.onChange((reason) => { if (reason !== 'log' && reason !== 'sync') refresh(); });
    if (!on()) return;
    try { // the browser may have changed this phone's push address
      const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
      if (!sub) { L().on = false; DR.store.persistLocal(); return; }
      const j = sub.toJSON();
      if (j.endpoint !== L().endpoint) { await publish({ sub: { endpoint: j.endpoint, keys: j.keys, key: S().pushKey } }); L().endpoint = j.endpoint; DR.store.persistLocal(); }
      else await publish();
    } catch (e) { console.warn(e); }
  }

  DR.push = { init, enable, disable, publish, makeKeys, setupInfo, supported, on, planFor };
})();
