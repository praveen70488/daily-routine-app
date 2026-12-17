/* util.js — small helpers: DOM, dates, ids, toast, dialogs. No app state here. */
(function () {
  const DR = (window.DR = window.DR || {});

  // ---------- DOM ----------
  // h('div.cls#id', {attrs}, children...) — text is always set via textContent (XSS safe).
  function h(sel, attrs, ...kids) {
    const m = sel.match(/^([a-z0-9-]+)?((?:[.#][\w-]+)*)$/i);
    const el = document.createElement((m && m[1]) || 'div');
    let value;
    if (m && m[2]) m[2].replace(/([.#])([\w-]+)/g, (_, t, v) => {
      if (t === '.') el.classList.add(v); else el.id = v;
    });
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'style' && typeof v === 'object') {
        for (const [p, x] of Object.entries(v)) p.startsWith('--') ? el.style.setProperty(p, x) : (el.style[p] = x);
      } else if (k === 'value') value = v; // set after children (textarea/select)
      else if (k in el && typeof v !== 'string') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat(Infinity)) {
      if (k == null || k === false) continue;
      el.append(k instanceof Node ? k : document.createTextNode(String(k)));
    }
    if (value !== undefined) el.value = value;
    return el;
  }
  const $ = (s, r) => (r || document).querySelector(s);

  // ---------- ids ----------
  const uid = (p) => (p || 'x') + '-' + (crypto.randomUUID ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10));

  // ---------- dates (local time, keys are YYYY-MM-DD) ----------
  const pad = (n) => String(n).padStart(2, '0');
  const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return dateKey(d); };
  const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();
  // "today" respects settings.dayStartHour (e.g. 2 AM still counts as yesterday if set to 3).
  const todayKey = (dayStartHour) => {
    const d = new Date(); d.setHours(d.getHours() - (Number(dayStartHour) || 0)); return dateKey(d);
  };
  const weekStartKey = (k, weekStart) => {
    const d = parseKey(k); const diff = (d.getDay() - weekStart + 7) % 7; return addDays(k, -diff);
  };
  const fmtDate = (k, opts) => parseKey(k).toLocaleDateString(undefined,
    opts || { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  /* v1.3 (followed the phone's locale, could show 24h):
  const fmtTime = (t) => {
    if (!t) return '';
    const [H, M] = t.split(':').map(Number);
    return new Date(2000, 0, 1, H, M).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  }; */
  // v1.4: format chosen in Settings (timeFormat), default 12-hour.
  const fmtTime = (t) => {
    if (!t) return '';
    const [H, M] = t.split(':').map(Number);
    const f24 = window.DR.store && window.DR.store.S().timeFormat === '24h';
    return f24 ? `${pad(H)}:${pad(M)}` : `${H % 12 || 12}:${pad(M)} ${H < 12 ? 'AM' : 'PM'}`;
  };
  const nowHM = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const weekdayNames = (style) => [...Array(7)].map((_, i) =>
    new Date(2024, 0, 7 + i).toLocaleDateString(undefined, { weekday: style || 'short' })); // 7 Jan 2024 = Sunday

  // ---------- misc ----------
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const clone = (o) => structuredClone(o);
  const round = (n, p) => { const f = 10 ** (p || 0); return Math.round(n * f) / f; };

  function download(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' }));
    const a = h('a', { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  // ---------- toast ----------
  // function toast(msg, kind) {
  //   const box = $('#toasts');
  //   const t = h('div.toast' + (kind ? '.' + kind : ''), { role: 'status' }, msg);
  //   box.append(t);
  //   setTimeout(() => t.remove(), 3500);
  // }  (v1.5)
  // v1.6: optional action button, e.g. { label: 'Undo', fn, ms }. A new action toast replaces the old one.
  function toast(msg, kind, action) {
    const box = $('#toasts');
    if (action) for (const o of box.querySelectorAll('.toast.has-action')) o.remove();
    const t = h('div.toast' + (kind ? '.' + kind : '') + (action ? '.has-action' : ''), { role: 'status' }, h('span', null, msg),
      action ? h('button.toast-btn', { type: 'button', onclick: () => { t.remove(); action.fn(); } }, action.label) : null);
    box.append(t);
    // setTimeout(() => t.remove(), (action && action.ms) || 3500);  (v1.6: too quick to read)
    const C = DR.CONFIG, len = String(msg).length; // v3.0: time to read, based on length; tap to close
    const ms = Math.min(C.TOAST_MAX_MS, Math.max((action && action.ms) || 0, C.TOAST_MIN_MS + len * C.TOAST_PER_CHAR_MS));
    t.addEventListener('click', (e) => { if (!e.target.closest('.toast-btn')) t.remove(); });
    setTimeout(() => t.remove(), ms);
  }

  // ---------- dialogs (native <dialog>, see index.html) ----------
  function confirmDialog(title, message, okText) {
    const dlg = $('#dlg-confirm');
    $('#dlg-confirm-title').textContent = title;
    $('#dlg-confirm-msg').textContent = message || '';
    $('#dlg-confirm-ok').textContent = okText || 'OK';
    dlg.returnValue = '';
    dlg.showModal();
    return new Promise((res) => dlg.addEventListener('close', () => {
      const ok = dlg.returnValue === 'ok'; dlg.returnValue = ''; res(ok);
    }, { once: true }));
  }

  function numberDialog(title, value, step, unit) {
    const dlg = $('#dlg-number');
    const inp = $('#dlg-number-input');
    $('#dlg-number-title').textContent = title;
    $('#dlg-number-unit').textContent = unit || '';
    inp.step = step || 1; inp.value = value ?? '';
    dlg.returnValue = '';
    dlg.showModal();
    return new Promise((res) => dlg.addEventListener('close', () => {
      const ok = dlg.returnValue === 'ok'; dlg.returnValue = '';
      res(ok ? (inp.value === '' ? null : Number(inp.value)) : undefined);
    }, { once: true }));
  }

  Object.assign(DR, { h, $, uid, pad, dateKey, parseKey, addDays, daysInMonth, todayKey, weekStartKey,
    fmtDate, fmtTime, nowHM, weekdayNames, debounce, clone, round, download, toast, confirmDialog, numberDialog });
})();
