/* notify.js — optional app notifications (v1.4).
   Honest limits: a web app cannot wake itself when it is closed, so these only fire while the app
   is open or still alive in the background. For reminders that always ring, use the calendar file
   (Routine → Reminders). Only ONE timer is kept (for the next reminder), so battery use is tiny. */
(function () {
  const DR = window.DR;
  let timer = 0;
  const shown = new Set(); // "date|time|title" already shown today

  const supported = () => 'Notification' in window && 'serviceWorker' in navigator;
  const cfg = () => DR.store.local.notify;
  const permission = () => (supported() ? Notification.permission : 'unsupported');

  // Today's reminders: timed items, plus a section reminder for its untimed items (same as the .ics file).
  // function todayList() {
  //   const st = DR.store, k = st.today(), S = st.S(), out = [];  (v1.4)
  function todayList() { return listFor(DR.store.today()); }
  function listFor(k) { // v3.2: any day (push plan uses the next days)
    const st = DR.store, S = st.S(), out = [];
    const minus = (t, m) => { const [H, M] = t.split(':').map(Number); const x = H * 60 + M - m; if (x < 0) return null; return DR.pad(Math.floor(x / 60)) + ':' + DR.pad(x % 60); };
    // for (const s of st.sections()) {  (v1.6)
    for (const s of st.sectionsFor(k)) { // v1.7: weekend times, section days
      const items = s.items.map((i) => Object.assign({ section: s }, i)).filter((i) => i.freq !== 'weekly' && st.isScheduled(k, i));
      for (const it of items.filter((i) => i.time)) out.push({ at: minus(it.time, S.reminderMinutes), time: it.time, title: it.text, body: `${s.icon || ''} ${s.name} · ${DR.fmtTime(it.time)}`, items: [it] });
      const untimed = items.filter((i) => !i.time);
      if (s.time && untimed.length) out.push({ at: minus(s.time, S.reminderMinutes), time: s.time, title: `${s.icon || ''} ${s.name}`, body: untimed.map((i) => '• ' + i.text).join('\n'), items: untimed });
    }
    return out.filter((r) => r.at).sort((a, b) => a.at.localeCompare(b.at));
  }

  async function show(title, body, extra) {
    const reg = await navigator.serviceWorker.ready; // Android needs the service worker to show notifications
    // return reg.showNotification(title, { body, tag: DR.CONFIG.NOTIFY_TAG, renotify: true, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: './#today' } });  (v1.7)
    // v1.8: a "Mark done" button (Android/desktop Chrome; iPhone shows no buttons) — handled in sw.js
    const opt = { body, tag: DR.CONFIG.NOTIFY_TAG, renotify: true, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: './#today' } };
    if (extra && extra.items && extra.items.length) {
      opt.data.k = extra.k; opt.data.ids = extra.items.map((i) => i.id);
      opt.actions = [{ action: 'done', title: extra.items.length > 1 ? `✓ Mark all ${extra.items.length} done` : '✓ Mark done' }];
    }
    return reg.showNotification(title, opt);
  }

  // Set one timer for the next reminder whose items are not done yet.
  function schedule() {
    clearTimeout(timer); timer = 0;
    if (!cfg().enabled || permission() !== 'granted' || DR.store.demo) return;
    if (DR.push && DR.push.on()) return; // v3.2: phone push sends these — no double reminders
    const k = DR.store.today(), hm = DR.nowHM();
    const next = todayList().find((r) => r.at >= hm && !shown.has(k + '|' + r.at + '|' + r.title) && r.items.some((i) => !DR.store.isDone(k, i)));
    if (!next) return;
    const [H, M] = next.at.split(':').map(Number);
    const when = new Date(); when.setHours(H, M, 0, 0);
    timer = setTimeout(async () => {
      shown.add(k + '|' + next.at + '|' + next.title);
      // if (next.items.some((i) => !DR.store.isDone(k, i))) { try { await show(next.title, next.body); } catch (e) { console.warn(e); } }  (v1.7)
      const open = next.items.filter((i) => !DR.store.isDone(k, i));
      // if (open.length) { try { await show(next.title, next.body, { k, items: open }); } catch (e) { console.warn(e); } }  (v2.0)
      if (open.length) { try { await show(DR.coach.t('notify', { title: next.title }), next.body, { k, items: open }); } catch (e) { console.warn(e); } } // v2.1: "{name}, Mandir"
      schedule();
    }, Math.max(0, when - Date.now()));
  }

  async function enable() {
    if (!supported()) throw new Error('This browser does not support notifications. On iPhone, add the app to the Home Screen first (iOS 16.4+).');
    if (!location.protocol.startsWith('http')) throw new Error('Notifications need the app opened from its https link, not as a file.');
    const p = await Notification.requestPermission();
    if (p !== 'granted') throw new Error('Permission was not given. Allow notifications for this site in the browser settings.');
    cfg().enabled = true; DR.store.persistLocal(); schedule();
  }
  function disable() { cfg().enabled = false; DR.store.persistLocal(); clearTimeout(timer); }
  const test = () => show('Daily Routine', 'Test notification ✓ — reminders will look like this.');
  const nextInfo = () => { const k = DR.store.today(), hm = DR.nowHM(); return todayList().find((r) => r.at >= hm && r.items.some((i) => !DR.store.isDone(k, i))) || null; };

  function init() { schedule(); }

  // DR.notify = { init, schedule, enable, disable, test, permission, supported, nextInfo };
  DR.notify = { init, schedule, enable, disable, test, permission, supported, nextInfo, listFor, show }; // v3.2
})();
