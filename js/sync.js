/* sync.js — optional sync of the data file to a PRIVATE GitHub repo (Contents API).
   The token lives only in this device's localStorage and is sent only to api.github.com. */
(function () {
  const DR = window.DR;
  const C = DR.CONFIG;
  let busy = false, pending = false, sha = '';

  const cfg = () => DR.store.local.sync;
  // const ready = () => { const s = cfg(); return s.enabled && s.owner && s.repo && s.token && s.path; };
  const ready = () => { const s = cfg(); return !DR.store.demo && s.enabled && s.owner && s.repo && s.token && s.path; }; // never sync demo data

  function url() {
    const s = cfg();
    const path = s.path.split('/').map(encodeURIComponent).join('/');
    return `${C.GITHUB_API}/repos/${encodeURIComponent(s.owner)}/${encodeURIComponent(s.repo)}/contents/${path}`;
  }
  function headers(accept) {
    return { Authorization: 'Bearer ' + cfg().token, Accept: accept || 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28' };
  }
  // UTF-8 safe base64
  const toB64 = (str) => { const b = new TextEncoder().encode(str); let s = '';
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
  const fromB64 = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));

  async function explain(res) {
    let msg = ''; try { msg = (await res.json()).message || ''; } catch { /* ignore */ }
    const hints = { 401: 'Token is wrong or expired.', 403: 'Token has no permission for this repo (needs Contents: Read and write).',
      404: 'Repo, branch or token access not found. Check owner, repo name, branch and that the token can see this repo.',
      409: 'File changed on another device. Try again.', 422: 'Branch not found or invalid request.' };
    return new Error(`${hints[res.status] || 'GitHub error ' + res.status}${msg ? ' (' + msg + ')' : ''}`);
  }

  async function getRemote() {
    const res = await fetch(url() + '?ref=' + encodeURIComponent(cfg().branch), { headers: headers(), cache: 'no-store' });
    if (res.status === 404) {
      // 404 can mean "file not created yet" (fine) or "no access" — check the repo itself.
      const r2 = await fetch(`${C.GITHUB_API}/repos/${encodeURIComponent(cfg().owner)}/${encodeURIComponent(cfg().repo)}`, { headers: headers() });
      if (!r2.ok) throw await explain(r2);
      return { data: null, sha: '' };
    }
    if (!res.ok) throw await explain(res);
    const j = await res.json();
    let text = j.content ? fromB64(j.content) : '';
    if (!text && j.download_url) { // files over 1 MB come without inline content
      const raw = await fetch(url() + '?ref=' + encodeURIComponent(cfg().branch), { headers: headers('application/vnd.github.raw+json'), cache: 'no-store' });
      if (!raw.ok) throw await explain(raw);
      text = await raw.text();
    }
    return { data: text ? JSON.parse(text) : null, sha: j.sha };
  }

  async function putRemote(obj, curSha) {
    const body = { message: `Routine data update ${new Date().toISOString()}`, branch: cfg().branch,
      content: toB64(JSON.stringify(obj, null, 1)) };
    if (curSha) body.sha = curSha;
    // const res = await fetch(url(), { method: 'PUT', headers: Object.assign({ 'Content-Type': 'application/json' }, headers()), body: JSON.stringify(body) });  (v1.3)
    const json = JSON.stringify(body);
    // keepalive lets a small upload finish even if the app is closed right after a change
    const keepalive = document.visibilityState === 'hidden' && json.length < C.KEEPALIVE_MAX_BYTES;
    const res = await fetch(url(), { method: 'PUT', keepalive, headers: Object.assign({ 'Content-Type': 'application/json' }, headers()), body: json });
    if (!res.ok) throw Object.assign(await explain(res), { status: res.status });
    return (await res.json()).content.sha;
  }

  // v3.2: read/write another JSON file next to the data file (used by push.js for push.json)
  function siblingPath(name) { const p = cfg().path.split('/'); p[p.length - 1] = name; return p.join('/'); }
  function fileUrl(path) { const s = cfg(); return `${C.GITHUB_API}/repos/${encodeURIComponent(s.owner)}/${encodeURIComponent(s.repo)}/contents/${path.split('/').map(encodeURIComponent).join('/')}`; }
  async function getFile(path) {
    const res = await fetch(fileUrl(path) + '?ref=' + encodeURIComponent(cfg().branch), { headers: headers(), cache: 'no-store' });
    if (res.status === 404) return { data: null, sha: '' };
    if (!res.ok) throw await explain(res);
    const j = await res.json();
    return { data: j.content ? JSON.parse(fromB64(j.content)) : null, sha: j.sha };
  }
  async function putFile(path, obj, curSha, message) {
    const body = { message: message || `Update ${path}`, branch: cfg().branch, content: toB64(JSON.stringify(obj, null, 1)) };
    if (curSha) body.sha = curSha;
    const res = await fetch(fileUrl(path), { method: 'PUT', headers: Object.assign({ 'Content-Type': 'application/json' }, headers()), body: JSON.stringify(body) });
    if (!res.ok) throw Object.assign(await explain(res), { status: res.status });
    return (await res.json()).content.sha;
  }

  function setStatus(err) {
    const s = cfg(); s.lastError = err ? err.message : ''; if (!err) s.lastSync = Date.now();
    DR.store.persistLocal();
    document.dispatchEvent(new CustomEvent('dr-sync-status'));
  }

  // Pull, merge, push if needed. Safe to call any time; runs one at a time.
  async function syncNow(opts) {
    // v2.4: if (!ready()) { if (opts && opts.manual) DR.toast('Sync is off or not set up (Settings → Sync).', 'warn'); return false; }
    if (!ready()) { if (opts && opts.manual) DR.toast(DR.coach.t('say.syncOff'), 'warn'); return false; }
    if (!navigator.onLine) { setStatus(new Error('Offline — will sync when back online.')); return false; }
    if (busy) { pending = true; return false; }
    busy = true; document.body.classList.add('syncing');
    try {
      for (let attempt = 0; attempt < 2; attempt++) {
        const remote = await getRemote();
        const merged = remote.data ? DR.store.merge(DR.store.data, remote.data) : DR.store.data;
        const localStr = JSON.stringify(DR.store.data), mergedStr = JSON.stringify(merged);
        if (mergedStr !== localStr) DR.store.replaceData(merged, 'sync');
        const remoteStr = remote.data ? JSON.stringify(DR.store.merge(remote.data, {})) : '';
        try {
          if (JSON.stringify(DR.store.merge(merged, {})) !== remoteStr) sha = await putRemote(merged, remote.sha);
          else sha = remote.sha;
          break;
        } catch (e) { if (e.status === 409 && attempt === 0) continue; throw e; }
      }
      setStatus(null);
      // v2.4: if (opts && opts.manual) DR.toast('Synced with GitHub ✓', 'ok');
      if (opts && opts.manual) DR.toast(DR.coach.t('say.synced'), 'ok');
      return true;
    } catch (e) {
      console.error(e); setStatus(e);
      // v2.4: if (opts && opts.manual) DR.toast('Sync failed: ' + e.message, 'err');
      if (opts && opts.manual) DR.toast(DR.coach.t('say.syncFail', { err: e.message }), 'err');
      return false;
    } finally {
      busy = false; document.body.classList.remove('syncing');
      if (pending) { pending = false; schedule(); }
    }
  }

  // const schedule = DR.debounce(() => syncNow(), C.SYNC_DEBOUNCE_MS);  (v1.3)
  // v1.4: same delay, but flush() can send a waiting change at once (when the app is hidden).
  let timer = 0, dirty = false;
  function schedule() { dirty = true; clearTimeout(timer); timer = setTimeout(() => { dirty = false; syncNow(); }, C.SYNC_DEBOUNCE_MS); }
  function flush() { if (!dirty) return; dirty = false; clearTimeout(timer); syncNow(); }

  // Only checks access; does not change data.
  async function test() {
    if (!cfg().owner || !cfg().repo || !cfg().token) throw new Error('Fill owner, repo and token first.');
    const r = await fetch(`${C.GITHUB_API}/repos/${encodeURIComponent(cfg().owner)}/${encodeURIComponent(cfg().repo)}`, { headers: headers() });
    if (!r.ok) throw await explain(r);
    const j = await r.json();
    if (!j.private) return 'Connected, but WARNING: this repo is PUBLIC. Use a private repo for your data.';
    if (j.permissions && !j.permissions.push) return 'Connected (read-only). The token cannot write — give it Contents: Read and write.';
    return 'Connected ✓ Private repo, write access OK.';
  }

  function init() {
    DR.store.onChange((reason) => { if (cfg().autoSync && reason !== 'sync') schedule(); });
    const auto = () => { if (cfg().autoSync) syncNow(); };
    window.addEventListener('online', auto);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') auto(); });
    auto();
  }

  // DR.sync = { init, syncNow, test, ready, flush };
  DR.sync = { init, syncNow, test, ready, flush, siblingPath, getFile, putFile, cfg }; // v3.2
})();
