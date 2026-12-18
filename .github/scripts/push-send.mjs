// v3.3 (was v3.2) — sends Daily Routine push reminders (run by .github/workflows/push-reminders.yml).
// Reads push.json (written by the app) from the private data repo, sends what is due to every phone,
// skips items already ticked, and remembers what was sent (push-state.json, kept in the Actions cache).
// All values come from secrets/variables and from push.json — nothing is fixed to one person here.
import fs from 'node:fs';
import webpush from 'web-push';

const env = process.env;
const num = (v, d) => (v !== undefined && v !== '' && !Number.isNaN(Number(v)) ? Number(v) : d);
const CFG = {
  // EVERY_MIN: num(env.PUSH_EVERY_MIN, 5),   // how often the workflow runs (must match its cron)  (v3.2)
  EVERY_MIN: num(env.PUSH_EVERY_MIN, 30),  // v3.3: how often the workflow starts (must match its cron)
  OVERLAP_MIN: num(env.PUSH_OVERLAP_MIN, 20), // v3.3: also cover this much of the next run's time (GitHub starts runs late)
  REREAD_MIN: num(env.PUSH_REREAD_MIN, 10),   // v3.3: while waiting, re-read push.json this often (routine edits)
  LATE_OK_MIN: num(env.PUSH_LATE_OK_MIN, 30), // still send a reminder this long after its time (GitHub was late)
  KEEP_DAYS: 3,                            // forget sent ids after this many days
  TTL_SEC: 3600,                           // push service keeps an undelivered push this long (phone offline)
  STATE_FILE: 'push-state.json',
};
const MIN = 60 * 1000;
const log = (...a) => console.log(...a);

async function ghFile(path) {
  const url = `https://api.github.com/repos/${env.PUSH_DATA_REPO}/contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(env.PUSH_DATA_BRANCH || 'main')}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${env.PUSH_DATA_TOKEN}`, Accept: 'application/vnd.github.raw+json', 'X-GitHub-Api-Version': '2022-11-28' } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub ${res.status} reading ${path} (check PUSH_DATA_REPO, PUSH_DATA_BRANCH and that PUSH_DATA_TOKEN can read the repo)`);
  return JSON.parse(await res.text());
}

// Same rule as the app: count items are done when the target is reached, others when ticked.
function isDone(data, k, id) {
  const v = data && data.logs && data.logs[k] && data.logs[k].v ? data.logs[k].v[id] : undefined;
  const item = data && data.routine ? data.routine.sections.flatMap((s) => s.items).find((i) => i.id === id) : null;
  if (!item) return false;
  return item.type === 'count' ? Number(v || 0) >= Number(item.target || 1) : v === true;
}

// ---- v3.2 (every 5 minutes, send what is due now) — kept for reference ----
// // Pure decision (also used by the local test): which plan entries to send now.
// export function due(plan, sent, now, leadMin, everyMin, lateOkMin) {
//   return (plan || []).filter((r) => !sent[r.id] && r.at - leadMin * MIN <= now + (everyMin * MIN) / 2 && r.at >= now - lateOkMin * MIN);
// }
// 
// async function main() {
//   const missing = ['VAPID_PRIVATE_KEY', 'PUSH_DATA_TOKEN', 'PUSH_DATA_REPO', 'PUSH_DATA_FILE'].filter((k) => !env[k]);
//   if (missing.length) { log('Push not set up yet — missing:', missing.join(', ')); return; }
// 
//   const state = fs.existsSync(CFG.STATE_FILE) ? JSON.parse(fs.readFileSync(CFG.STATE_FILE, 'utf8')) : { sent: {} };
//   const save = () => fs.writeFileSync(CFG.STATE_FILE, JSON.stringify(state));
//   save(); // the cache step always has a file
// 
//   const p = await ghFile(env.PUSH_DATA_FILE);
//   if (!p || !p.key || !Array.isArray(p.subs) || !p.subs.length) { log('No phone has push turned on yet (push.json has no subscriptions).'); return; }
//   webpush.setVapidDetails(env.APP_URL || 'https://github.com', p.key, env.VAPID_PRIVATE_KEY);
// 
//   const now = Date.now();
//   let list;
//   if (env.PUSH_TEST === 'true') {
//     list = [{ id: 'test-' + now, title: 'Daily Routine 🔔', body: 'Test push ✓ — reminders will look like this, even when the app is closed.', ids: [] }];
//   } else {
//     const fresh = Math.round((now - Date.parse(p.updated || 0)) / 3600000);
//     if (fresh > 24 * 6) log(`Note: the reminder list was last updated ${fresh} h ago — open the app once to refresh it.`);
//     list = due(p.plan, state.sent, now, Number(p.lead) || 0, CFG.EVERY_MIN, CFG.LATE_OK_MIN);
//     if (list.length && p.dataFile) {
//       let data = null;
//       try { data = await ghFile(p.dataFile); } catch (e) { log('Could not read the data file, sending anyway:', e.message); }
//       if (data) list = list.filter((r) => { const open = (r.ids || []).filter((id) => !isDone(data, r.k, id)); if (!open.length) { state.sent[r.id] = now; return false; } r.ids = open; return true; });
//     }
//   }
//   log(`Due now: ${list.length} · phones: ${p.subs.length}`);
// 
//   for (const r of list) {
//     const payload = JSON.stringify({ title: r.title, body: r.body, k: r.k, ids: r.ids, tag: 'dr-' + r.id,
//       doneText: r.ids && r.ids.length > 1 ? `✓ Mark all ${r.ids.length} done` : '✓ Mark done' });
//     for (const s of p.subs) {
//       try { await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, payload, { TTL: CFG.TTL_SEC, urgency: 'high' }); }
//       catch (e) {
//         if (e.statusCode === 404 || e.statusCode === 410) log(`A phone's push address expired (${s.device || 'phone'}) — open the app on it to renew.`);
//         else log('Send failed:', e.statusCode || '', e.body || e.message);
//       }
//     }
//     if (!r.id.startsWith('test-')) state.sent[r.id] = now;
//     log('Sent:', r.title);
//   }
//   for (const [id, t] of Object.entries(state.sent)) if (now - t > CFG.KEEP_DAYS * 24 * 60 * MIN) delete state.sent[id];
//   save();
// }

// ---- v3.3: start every 30 minutes, then WAIT inside the run and send each reminder at (time − lead) ----
const sleep = globalThis.__drSleep || ((ms) => new Promise((r) => setTimeout(r, ms))); // test hook
const sendAt = (r, leadMin) => r.at - leadMin * MIN;

// Pure decision (also used by the local test): reminders this run should handle, soonest first.
export function pending(plan, sent, now, leadMin, untilMs, lateOkMin) {
  return (plan || []).filter((r) => !sent[r.id] && r.at >= now - lateOkMin * MIN && sendAt(r, leadMin) <= untilMs)
    .sort((a, b) => a.at - b.at);
}

async function sendAll(p, list, state) {
  for (const r of list) {
    const payload = JSON.stringify({ title: r.title, body: r.body, k: r.k, ids: r.ids, tag: 'dr-' + r.id,
      doneText: r.ids && r.ids.length > 1 ? `✓ Mark all ${r.ids.length} done` : '✓ Mark done' });
    for (const s of p.subs) {
      try { await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, payload, { TTL: CFG.TTL_SEC, urgency: 'high' }); }
      catch (e) {
        if (e.statusCode === 404 || e.statusCode === 410) log(`A phone's push address expired (${s.device || 'phone'}) — open the app on it to renew.`);
        else log('Send failed:', e.statusCode || '', e.body || e.message);
      }
    }
    if (!String(r.id).startsWith('test-')) state.sent[r.id] = Date.now();
    log(new Date(Date.now()).toISOString(), 'Sent:', r.title);
  }
}

async function main() {
  const missing = ['VAPID_PRIVATE_KEY', 'PUSH_DATA_TOKEN', 'PUSH_DATA_REPO', 'PUSH_DATA_FILE'].filter((k) => !env[k]);
  if (missing.length) { log('Push not set up yet — missing:', missing.join(', ')); return; }

  const state = fs.existsSync(CFG.STATE_FILE) ? JSON.parse(fs.readFileSync(CFG.STATE_FILE, 'utf8')) : { sent: {} };
  const save = () => fs.writeFileSync(CFG.STATE_FILE, JSON.stringify(state));
  save(); // the cache step always has a file

  const read = async () => {
    const p = await ghFile(env.PUSH_DATA_FILE);
    if (!p || !p.key || !Array.isArray(p.subs) || !p.subs.length) return null;
    webpush.setVapidDetails(env.APP_URL || 'https://github.com', p.key, env.VAPID_PRIVATE_KEY);
    return p;
  };
  let p = await read();
  if (!p) { log('No phone has push turned on yet (push.json has no subscriptions).'); return; }

  if (env.PUSH_TEST === 'true') {
    await sendAll(p, [{ id: 'test-' + Date.now(), title: 'Daily Routine 🔔', body: 'Test push ✓ — reminders will look like this, even when the app is closed.', ids: [] }], state);
    return;
  }
  const fresh = Math.round((Date.now() - Date.parse(p.updated || 0)) / 3600000);
  if (fresh > 24 * 6) log(`Note: the reminder list was last updated ${fresh} h ago — open the app once to refresh it.`);

  const until = Date.now() + (CFG.EVERY_MIN + CFG.OVERLAP_MIN) * MIN;
  log(`Covering reminders to send until ${new Date(until).toISOString()} · phones: ${p.subs.length}`);
  let lastRead = Date.now();
  for (;;) {
    if (Date.now() - lastRead >= CFG.REREAD_MIN * MIN) { p = (await read().catch(() => null)) || p; lastRead = Date.now(); }
    const lead = Number(p.lead) || 0;
    const list = pending(p.plan, state.sent, Date.now(), lead, until, CFG.LATE_OK_MIN);
    if (!list.length) break;
    const wait = sendAt(list[0], lead) - Date.now();
    if (wait > 0) { await sleep(Math.min(wait, CFG.REREAD_MIN * MIN)); continue; }
    let due = list.filter((r) => sendAt(r, lead) <= Date.now());
    if (p.dataFile) { // skip what was ticked meanwhile
      let data = null;
      try { data = await ghFile(p.dataFile); } catch (e) { log('Could not read the data file, sending anyway:', e.message); }
      if (data) due = due.filter((r) => { const open = (r.ids || []).filter((id) => !isDone(data, r.k, id)); if (!open.length) { state.sent[r.id] = Date.now(); log('Skipped (already done):', r.title); return false; } r.ids = open; return true; });
    }
    await sendAll(p, due, state);
    for (const [id, t] of Object.entries(state.sent)) if (Date.now() - t > CFG.KEEP_DAYS * 24 * 60 * MIN) delete state.sent[id];
    save();
  }
  save();
  log('Nothing more in this run\'s time; the next run takes over.');
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  main().catch((e) => { console.error(e.message || e); process.exit(1); });
}
