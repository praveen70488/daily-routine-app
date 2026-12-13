/* store.js — app state (localStorage), routine logic, stats math, merge, backup.
   Data shape:
   data  = { schema, settings, routine:{sections,updatedAt}, logs:{ 'YYYY-MM-DD': {v:{itemId:true|number}, note, u} } }
   local = { sync:{...}, pinHash, pinSalt }  (device-only, never uploaded) */
(function () {
  const DR = window.DR;
  const C = DR.CONFIG;
  const listeners = new Set();
  let data, local;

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
    data = normalize(readJSON(C.STORAGE_KEY));
    const l = readJSON(C.LOCAL_KEY) || {};
    local = Object.assign(DR.clone(DR.LOCAL_DEFAULTS), l);
    local.sync = Object.assign(DR.clone(DR.LOCAL_DEFAULTS.sync), l.sync || {});
    if (!data.settings.startDate) { data.settings.startDate = DR.todayKey(data.settings.dayStartHour); persist(); }
  }
  function persist() { localStorage.setItem(C.STORAGE_KEY, JSON.stringify(data)); }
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
    let k = meetsGoal(t) ? t : DR.addDays(t, -1);
    while (k >= start && meetsGoal(k)) { cur++; k = DR.addDays(k, -1); }
    for (let d = start; d <= t; d = DR.addDays(d, 1)) {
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
    localStorage.removeItem(C.STORAGE_KEY); localStorage.removeItem(C.LOCAL_KEY); load(); changed('import');
  }

  DR.store = {
    load, persistLocal, onChange, changed, get data() { return data; }, get local() { return local; },
    S, sections, allItems, findItem, today, setSetting, routineChanged,
    entry, val, setVal, setNote, isDone, isDoneVal, isScheduled, weeklyDoneOn, dayScore, meetsGoal,
    streaks, avgPct, itemRate, merge, replaceData, exportJSON, importJSON, resetRoutine, resetSettings, clearAll,
  };
})();
