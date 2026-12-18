/* store.js — app state (localStorage), routine logic, stats math, merge, backup.
   Data shape:
   data  = { schema, settings, routine:{sections,updatedAt}, logs:{ 'YYYY-MM-DD': {v:{itemId:true|number}, note, u} } }
   local = { sync:{...}, pinHash, pinSalt }  (device-only, never uploaded) */
(function () {
  const DR = window.DR;
  const C = DR.CONFIG;
  const listeners = new Set();
  let data, local;
  let demo = false; // v1.3: demo mode uses its own storage key, real data is untouched
  const dataKey = () => (demo ? C.DEMO_KEY : C.STORAGE_KEY);

  // ---------- load / save ----------
  function readJSON(key) {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; }
  }
  function normalize(d) {
    d = d && typeof d === 'object' ? d : {};
    return {
      schema: C.SCHEMA_VERSION,
      settings: Object.assign(DR.clone(DR.DEFAULT_SETTINGS), d.settings || {}),
      routine: d.routine && Array.isArray(d.routine.sections) ? d.routine : DR.clone(DR.DEFAULT_ROUTINE),
      logs: d.logs && typeof d.logs === 'object' ? d.logs : {},
    };
  }
  function load() {
    requestPersist();
    demo = localStorage.getItem(C.DEMO_FLAG_KEY) === '1';
    if (demo && !readJSON(C.DEMO_KEY)) localStorage.setItem(C.DEMO_KEY, JSON.stringify(makeDemo()));
    // data = normalize(readJSON(C.STORAGE_KEY));  (v1.2)
    data = normalize(readJSON(dataKey()));
    const l = readJSON(C.LOCAL_KEY) || {};
    local = Object.assign(DR.clone(DR.LOCAL_DEFAULTS), l);
    local.sync = Object.assign(DR.clone(DR.LOCAL_DEFAULTS.sync), l.sync || {});
    local.ui = Object.assign(DR.clone(DR.LOCAL_DEFAULTS.ui), l.ui || {});
    local.backup = Object.assign(DR.clone(DR.LOCAL_DEFAULTS.backup), l.backup || {}); // v1.6
    local.push = Object.assign(DR.clone(DR.LOCAL_DEFAULTS.push), l.push || {}); // v3.2
    if (!('runLive' in l)) local.runLive = null; // v2.2
    if (!data.settings.startDate) { data.settings.startDate = DR.todayKey(data.settings.dayStartHour); persist(); }
  }
  // function persist() { localStorage.setItem(C.STORAGE_KEY, JSON.stringify(data)); }  (v1.2)
  // function persist() { localStorage.setItem(dataKey(), JSON.stringify(data)); }  (v1.3)
  // v1.4: report save failures (e.g. storage full) instead of losing data silently.
  let lastSaved = 0, saveError = '';
  function persist() {
    try { localStorage.setItem(dataKey(), JSON.stringify(data)); lastSaved = Date.now(); saveError = ''; }
    // v2.4: catch (e) { saveError = e.message; console.error(e); if (DR.toast) DR.toast('Could not save on this device: ' + e.message + '. Download a backup now.', 'err'); }
    catch (e) { saveError = e.message; console.error(e); if (DR.toast) DR.toast(DR.coach ? DR.coach.t('say.saveFail', { err: e.message }) : 'Could not save: ' + e.message, 'err'); }
  }
  // Ask the browser not to clear this app's data when space is low (best effort).
  function requestPersist() { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); }

  // Current time block for today: the last section (with a time) that has started, until the next one starts.
  // ---------- v1.7: weekend times and section days ----------
  const dow = (k) => DR.parseKey(k).getDay();
  const isWeekend = (k) => (S().weekendDays || []).includes(dow(k));
  const secOn = (k, s) => !(s.days && s.days.length) || s.days.includes(dow(k));
  // Sections as they apply on date k: hidden sections dropped, weekend times swapped in (copies; ids unchanged).
  function sectionsFor(k) {
    const wk = isWeekend(k);
    return sections().filter((s) => secOn(k, s)).map((s) => !wk ? s : Object.assign({}, s, {
      time: s.wkTime || s.time, items: s.items.map((i) => (i.wkTime ? Object.assign({}, i, { time: i.wkTime }) : i)) }));
  }

  function currentBlock() {
    if (!data.settings.highlightCurrent) return null;
    const k = today(), hm = DR.nowHM();
    // const secs = sections().filter((s) => s.time ...  (v1.6)
    const secs = sectionsFor(k).filter((s) => s.time && s.items.some((i) => isScheduled(k, Object.assign({ section: s }, i)))).slice().sort((a, b) => a.time.localeCompare(b.time));
    if (!secs.length) return null;
    let idx = -1; secs.forEach((s, i) => { if (s.time <= hm) idx = i; });
    const info = (s, i) => {
      const items = s.items.map((x) => Object.assign({ section: s }, x)).filter((x) => x.freq !== 'weekly' && isScheduled(k, x));
      // return { section: s, start: s.time, end: (secs[i + 1] || {}).time || '', total: items.length, done: items.filter((x) => isDone(k, x)).length };  (v1.4)
      const pending = items.filter((x) => !isDone(k, x)); // v1.5: shown one by one in the Now ticker
      return { section: s, start: s.time, end: (secs[i + 1] || {}).time || '', total: items.length, done: items.length - pending.length, pending };
    };
    if (idx < 0) return Object.assign(info(secs[0], 0), { upcoming: true });
    return Object.assign(info(secs[idx], idx), { next: secs[idx + 1] || null });
  }

  // ---------- demo mode ----------
  // Sample ticks for the last DEMO_DAYS days, generated from a seeded random so it looks the same each time.
  function makeDemo() {
    let seed = 20260101;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const settings = Object.assign(DR.clone(DR.DEFAULT_SETTINGS), { updatedAt: 0 });
    const t = DR.todayKey(settings.dayStartHour);
    settings.startDate = DR.addDays(t, -(C.DEMO_DAYS - 1));
    settings.profile = DR.clone(C.DEMO_PROFILE); // v2.1
    const routine = DR.clone(DR.DEFAULT_ROUTINE);
    const items = routine.sections.flatMap((s) => s.items);
    const logs = {};
    for (let i = C.DEMO_DAYS - 1; i >= 0; i--) {
      const k = DR.addDays(t, -i), dow = DR.parseKey(k).getDay();
      const base = 0.55 + 0.35 * (1 - i / C.DEMO_DAYS) - (dow === 0 || dow === 6 ? 0.15 : 0); // improving, weaker weekends
      const v = {};
      for (const it of items) {
        if (it.freq === 'weekly') { if (dow === 0 && rnd() < 0.8) v[it.id] = true; continue; }
        if (it.type === 'count') { v[it.id] = Math.round((1 + rnd() * 3) * 2) / 2; continue; }
        if (rnd() < base + (rnd() - 0.5) * 0.2) v[it.id] = true;
      }
      if (i === 0) for (const id of Object.keys(v).slice(Math.ceil(Object.keys(v).length / 2))) delete v[id]; // today half done
      logs[k] = { v, note: '', u: 1 };
    }
    return { schema: C.SCHEMA_VERSION, settings, routine, logs };
  }
  function setDemo(on) {
    if (on) { localStorage.setItem(C.DEMO_FLAG_KEY, '1'); localStorage.setItem(C.DEMO_KEY, JSON.stringify(makeDemo())); }
    else { localStorage.removeItem(C.DEMO_FLAG_KEY); localStorage.removeItem(C.DEMO_KEY); }
    load(); changed('import');
  }
  function persistLocal() { localStorage.setItem(C.LOCAL_KEY, JSON.stringify(local)); }

  // reason: 'log' | 'routine' | 'settings' | 'sync' | 'import'
  function changed(reason) {
    persist();
    for (const fn of listeners) { try { fn(reason); } catch (e) { console.error(e); } }
  }
  const onChange = (fn) => listeners.add(fn);

  // ---------- getters ----------
  const S = () => data.settings;
  const sections = () => data.routine.sections;
  const allItems = () => sections().flatMap((s) => s.items.map((i) => Object.assign({ section: s }, i)));
  const findItem = (id) => allItems().find((i) => i.id === id);
  const today = () => DR.todayKey(S().dayStartHour);

  // ---------- settings / routine writes ----------
  function setSetting(key, value) { S()[key] = value; S().updatedAt = Date.now(); changed('settings'); }
  function routineChanged() { data.routine.updatedAt = Date.now(); changed('routine'); }

  // ---------- logs ----------
  const entry = (k) => data.logs[k];
  const val = (k, itemId) => (data.logs[k] && data.logs[k].v[itemId]);
  function setVal(k, itemId, v) {
    const e = data.logs[k] || (data.logs[k] = { v: {}, note: '', u: 0 });
    if (v == null || v === false || v === 0) delete e.v[itemId]; else e.v[itemId] = v;
    e.u = Date.now();
    changed('log');
  }
  // v1.6: rest / sick / travel day — not scored, does not break the streak.
  const isRest = (k) => !!(data.logs[k] && data.logs[k].rest);
  function setRest(k, on) {
    const e = data.logs[k] || (data.logs[k] = { v: {}, note: '', u: 0 });
    if (on) e.rest = true; else delete e.rest;
    e.u = Date.now(); changed('log');
  }
  // v1.7: body measurements, stored per day in logs[k].m = { measureId: number }
  function setMeasure(k, id, v) {
    const e = data.logs[k] || (data.logs[k] = { v: {}, note: '', u: 0 });
    e.m = e.m || {};
    if (v === '' || v == null || isNaN(v)) delete e.m[id]; else e.m[id] = Number(v);
    e.u = Date.now(); changed('log');
  }
  const measureSeries = (id) => Object.keys(data.logs).sort().filter((k) => data.logs[k].m && data.logs[k].m[id] != null).map((k) => ({ k, v: data.logs[k].m[id] }));

  // v1.7: weekly report for the week starting ws
  function weekReport(ws) {
    const t = today(), keys = [];
    for (let i = 0; i < 7; i++) { const k = DR.addDays(ws, i); if (k <= t && k >= S().startDate) keys.push(k); }
    const days = keys.map((k) => Object.assign({ k }, dayScore(k)));
    const scored = days.filter((d) => d.total);
    const best = scored.slice().sort((a, b) => b.pct - a.pct)[0] || null, worst = scored.slice().sort((a, b) => a.pct - b.pct)[0] || null;
    const items = allItems().filter((i) => i.active && i.freq !== 'weekly').map((i) => {
      let tot = 0, ok = 0; for (const k of keys) { if (isRest(k) || !isScheduled(k, i)) continue; tot++; if (isDone(k, i)) ok++; }
      return { label: i.text, pct: tot ? Math.round((ok / tot) * 100) : null };
    }).filter((x) => x.pct != null).sort((a, b) => b.pct - a.pct);
    const prevKeys = []; for (let i = 7; i >= 1; i--) { const k = DR.addDays(ws, -i); if (k >= S().startDate) prevKeys.push(k); }
    return { ws, keys, avg: avgOf(keys), prev: avgOf(prevKeys), best, worst, goalDays: scored.filter((d) => d.pct >= S().goalPercent).length,
      perfect: scored.filter((d) => d.pct === 100).length, rest: days.filter((d) => d.rest).length, scored: scored.length,
      top: items.slice(0, 3), low: items.slice(-3).reverse(), notes: keys.filter((k) => data.logs[k] && data.logs[k].note).length };
  }

  function setNote(k, note) {
    const e = data.logs[k] || (data.logs[k] = { v: {}, note: '', u: 0 });
    e.note = note; e.u = Date.now(); changed('log');
  }

  // ---------- routine logic ----------
  const isDoneVal = (item, v) => item.type === 'count' ? Number(v || 0) >= Number(item.target || 1) : v === true;
  const isDone = (k, item) => isDoneVal(item, val(k, item.id));

  // Is the item expected on date k? Weekly items are handled per week, not per day.
  function isScheduled(k, item) {
    if (!item.active) return false;
    if (item.section && !secOn(k, item.section)) return false; // v1.7: section shown only on some days
    if (item.since && k < item.since) return false;
    if (item.freq === 'days') return (item.days || []).includes(DR.parseKey(k).getDay());
    return true;
  }
  function weeklyDoneOn(k, item) { // date key it was done this week, or ''
    const start = DR.weekStartKey(k, S().weekStart);
    for (let i = 0; i < 7; i++) { const d = DR.addDays(start, i); if (isDone(d, item)) return d; }
    return '';
  }

  // Day score counts daily + specific-day items (weekly items are scored per week).
  function dayScore(k) {
    if (isRest(k)) return { total: 0, done: 0, pct: 0, rest: true }; // v1.6
    let total = 0, done = 0;
    for (const it of allItems()) {
      if (it.freq === 'weekly' || !isScheduled(k, it)) continue;
      total++; if (isDone(k, it)) done++;
    }
    return { total, done, pct: total ? Math.round((done / total) * 100) : 0 };
  }
  const meetsGoal = (k) => { const s = dayScore(k); return s.total > 0 && s.pct >= S().goalPercent; };

  function streaks() {
    const start = S().startDate, t = today();
    let cur = 0, best = 0, run = 0, perfect = 0;
    // current: today counts if already met, else start from yesterday
    // let k = meetsGoal(t) ? t : DR.addDays(t, -1);
    // while (k >= start && meetsGoal(k)) { cur++; k = DR.addDays(k, -1); }
    // for (let d = start; d <= t; d = DR.addDays(d, 1)) {
    //   if (meetsGoal(d)) { run++; best = Math.max(best, run); } else if (d !== t) run = 0;  (v1.5)
    // v1.6: rest days are skipped — they neither count nor break the streak.
    let k = meetsGoal(t) || isRest(t) ? t : DR.addDays(t, -1);
    while (k >= start && (meetsGoal(k) || isRest(k))) { if (!isRest(k)) cur++; k = DR.addDays(k, -1); }
    for (let d = start; d <= t; d = DR.addDays(d, 1)) {
      if (isRest(d)) continue;
      if (meetsGoal(d)) { run++; best = Math.max(best, run); } else if (d !== t) run = 0;
      if (dayScore(d).pct === 100) perfect++;
    }
    return { cur, best, perfect };
  }
  function avgPct(days) {
    const t = today(); let sum = 0, n = 0;
    for (let i = 0; i < days; i++) {
      const k = DR.addDays(t, -i); if (k < S().startDate) break;
      const s = dayScore(k); if (s.total) { sum += s.pct; n++; }
    }
    return n ? Math.round(sum / n) : 0;
  }
  function itemRate(item, days) { // completion % over last N days (weekly: per week)
    const t = today(); let tot = 0, ok = 0;
    if (item.freq === 'weekly') {
      for (let w = 0; w < Math.ceil(days / 7); w++) {
        const k = DR.addDays(t, -7 * w); if (k < S().startDate) break;
        tot++; if (weeklyDoneOn(k, item)) ok++;
      }
    } else {
      for (let i = 0; i < days; i++) {
        const k = DR.addDays(t, -i); if (k < S().startDate) break;
        if (!isScheduled(k, item)) continue; tot++; if (isDone(k, item)) ok++;
      }
    }
    return tot ? Math.round((ok / tot) * 100) : 0;
  }

  // ---------- more stats (v1.3) ----------
  function rangeKeys(days, endKey) { // last N tracked days ending at endKey (default today)
    const t = endKey || today(), out = [];
    for (let i = days - 1; i >= 0; i--) { const k = DR.addDays(t, -i); if (k >= S().startDate) out.push(k); }
    return out;
  }
  function avgOf(keys) {
    let sum = 0, n = 0;
    for (const k of keys) { const s = dayScore(k); if (s.total) { sum += s.pct; n++; } }
    return n ? Math.round(sum / n) : null;
  }
  function weekCompare() { // this week so far vs last full week
    const t = today(), ws = DR.weekStartKey(t, S().weekStart);
    const cur = [], prev = [];
    for (let k = ws; k <= t; k = DR.addDays(k, 1)) if (k >= S().startDate) cur.push(k);
    for (let i = 7; i >= 1; i--) { const k = DR.addDays(ws, -i); if (k >= S().startDate) prev.push(k); }
    return { cur: avgOf(cur), prev: avgOf(prev) };
  }
  function monthAvg() {
    const t = today(), keys = [];
    for (let k = t.slice(0, 8) + '01'; k <= t; k = DR.addDays(k, 1)) if (k >= S().startDate) keys.push(k);
    return avgOf(keys);
  }
  function weekdayAvg(days) { // [{dow, pct}] in week order
    const sums = Array(7).fill(0), ns = Array(7).fill(0);
    for (const k of rangeKeys(days)) { const s = dayScore(k); if (!s.total) continue; const d = DR.parseKey(k).getDay(); sums[d] += s.pct; ns[d]++; }
    return [...Array(7)].map((_, i) => { const d = (S().weekStart + i) % 7; return { dow: d, pct: ns[d] ? Math.round(sums[d] / ns[d]) : null }; });
  }
  function sectionRate(sec, days) {
    let tot = 0, ok = 0;
    for (const k of rangeKeys(days)) for (const i of sec.items) {
      const it = Object.assign({ section: sec }, i);
      if (it.freq === 'weekly' || !isScheduled(k, it)) continue; tot++; if (isDone(k, it)) ok++;
    }
    return tot ? Math.round((ok / tot) * 100) : null;
  }
  function countSummary(item, days) { // for number items: average per day and days the target was met
    const keys = rangeKeys(days).filter((k) => isScheduled(k, item));
    let sum = 0, met = 0;
    for (const k of keys) { const v = Number(val(k, item.id) || 0); sum += v; if (v >= Number(item.target || 1)) met++; }
    return { avg: keys.length ? DR.round(sum / keys.length, 1) : 0, met, days: keys.length };
  }
  function totals() {
    const t = today(); let tracked = 0, active = 0, zero = 0, ticks = 0, rest = 0;
    for (let k = S().startDate; k <= t; k = DR.addDays(k, 1)) {
      if (isRest(k)) { rest++; continue; } // v1.6
      tracked++;
      const e = data.logs[k]; const n = e ? Object.keys(e.v).length : 0;
      ticks += n; if (n) active++; else if (k !== t) zero++;
    }
    // return { tracked, active, zero, ticks };  (v1.5)
    return { tracked, active, zero, ticks, rest };
  }

  // ---------- merge (used by GitHub sync) ----------
  // Newer wins: settings and routine by updatedAt, each day's log by its own u.
  function merge(a, b) {
    a = normalize(a); b = normalize(b);
    const out = {
      schema: C.SCHEMA_VERSION,
      settings: (b.settings.updatedAt || 0) > (a.settings.updatedAt || 0) ? b.settings : a.settings,
      routine: (b.routine.updatedAt || 0) > (a.routine.updatedAt || 0) ? b.routine : a.routine,
      logs: Object.assign({}, a.logs),
    };
    for (const [k, e] of Object.entries(b.logs)) if (!out.logs[k] || (e.u || 0) > (out.logs[k].u || 0)) out.logs[k] = e;
    return out;
  }
  function replaceData(d, reason) { data = normalize(d); changed(reason || 'sync'); }

  // ---------- backup ----------
  const exportJSON = () => JSON.stringify(Object.assign({ app: 'daily-routine', version: C.APP_VERSION,
    exportedAt: new Date().toISOString() }, data), null, 2);
  function importJSON(text) {
    const d = JSON.parse(text);
    if (!d || !d.routine || !Array.isArray(d.routine.sections)) throw new Error('Not a Daily Routine backup file');
    replaceData(d, 'import');
  }
  function resetRoutine() { data.routine = DR.clone(DR.DEFAULT_ROUTINE); routineChanged(); }
  function resetSettings() {
    const keep = data.settings.startDate;
    data.settings = Object.assign(DR.clone(DR.DEFAULT_SETTINGS), { startDate: keep, updatedAt: Date.now() });
    changed('settings');
  }
  function clearAll() {
    if (demo) return setDemo(false); // in demo, "delete all" just leaves the demo
    localStorage.removeItem(C.STORAGE_KEY); localStorage.removeItem(C.LOCAL_KEY); load(); changed('import');
  }

  DR.store = {
    load, persistLocal, onChange, changed, get data() { return data; }, get local() { return local; },
    S, sections, allItems, findItem, today, setSetting, routineChanged,
    entry, val, setVal, setNote, isRest, setRest, sectionsFor, isWeekend, setMeasure, measureSeries, weekReport, isDone, isDoneVal, isScheduled, weeklyDoneOn, dayScore, meetsGoal,
    streaks, avgPct, itemRate, rangeKeys, avgOf, weekCompare, monthAvg, weekdayAvg, sectionRate, countSummary, totals,
    get demo() { return demo; }, setDemo, merge, currentBlock, requestPersist,
    get lastSaved() { return lastSaved; }, get saveError() { return saveError; }, replaceData, exportJSON, importJSON, resetRoutine, resetSettings, clearAll,
  };
})();
