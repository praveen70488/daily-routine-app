# CODEMAP — Daily Routine v1.2

Rule: read this first, open only the files related to the change, and update this file when the structure changes.
No build step: plain HTML/CSS/JS, classic scripts sharing one global `DR`. Load order is in `index.html`.

## Entry points
- `index.html` (91) — layout shell: top bar, nav (bottom on mobile, side on desktop ≥900px), `<main id="view">`, lock screen, shared `<dialog>`s (confirm, number). Inline script applies the saved theme before paint.
- `sw.js` (24) — service worker. Network-first, cache fallback. Cache name = `CACHE_PREFIX + APP_VERSION` (imports `js/config.js`). Add new files to `SHELL`.
- `manifest.webmanifest`, `icons/` (svg + 192/512/apple-touch png) — PWA install.

## js/
- `config.js` (114) — `DR.CONFIG` (version, storage keys, API URL, GUIDE_URL), `DR.LOCAL_DEFAULTS` (device-only: sync, PIN), `DR.DEFAULT_SETTINGS`, `DR.DEFAULT_ROUTINE` (from the Excel sheet). **All defaults live here only.**
- `util.js` (108) — `h()` DOM builder (textContent only), `$`, `uid`, date helpers (`dateKey`, `todayKey`, `addDays`, `weekStartKey`, `fmtDate`, `fmtTime`, `weekdayNames`), `debounce`, `download`, `toast`, `confirmDialog`, `numberDialog`.
- `store.js` (169) — state in localStorage. `load/persist`, `onChange`, getters (`S`, `sections`, `allItems`), writes (`setSetting`, `routineChanged`, `setVal`, `setNote`), logic (`isScheduled`, `isDone`, `weeklyDoneOn`, `dayScore`, `meetsGoal`), stats (`streaks`, `avgPct`, `itemRate`), `merge` (sync), backup (`exportJSON/importJSON`, resets, `clearAll`).
- `sync.js` (121) — GitHub Contents API: `getRemote`, `putRemote`, `syncNow` (pull → merge → push, 409 retry), debounced auto-sync, `test()` (checks repo private + write).
- `lock.js` (51) — PIN (salted SHA-256, device-only), lock screen, auto-lock on return from background.
- `app.js` (62) — init order, hash router (`#today #month #stats #settings #help`), `setTheme`, `applyLook` (accent, text size), `applyTitle`, SW registration. `DR.app.skipRender` lets Settings save fields without re-rendering.
- `views/today.js` (96) — date nav, progress ring, sections with items (tick / number counter), "Now" highlight, daily note.
- `views/month.js` (79) — sticky grid items × days, tap to toggle, number dialog, Day % row, `exportCSV`.
- `views/stats.js` (60) — stat tiles, 12-week heatmap (accent-based bins), per-item bars with range select.
- `views/help.js` (20) — Help tab: guide (`DR.CONFIG.GUIDE_URL`) in an iframe + "Open in new tab". Not re-rendered on data changes.
- `views/settings.js` (238) — groups: General, Appearance, Routine editor (`itemEditor`, `routine`), Reminders (`buildICS`), PIN, GitHub sync, Backup & reset, About.

## css/app.css (252)
Tokens at top (`light-dark()`, `--accent` from Settings), then an `@supports not light-dark()` fallback with plain light/dark values — change colours in both places. Then: top bar & nav, building blocks, Today, Month grid, Stats, Settings, dialogs/toasts/lock, print.

## docs/
- `Guide-v1.2.html` — user guide, English/Hinglish toggle. Shown in the Help tab and cached for offline. Rename with each version (`GUIDE_URL` follows `APP_VERSION`).

## Data shapes
- `dr.data.v1` (synced): `{schema, settings, routine:{sections:[{id,name,time,icon,items:[{id,text,time,type,target,unit,step,freq,days,active,since}]}],updatedAt}, logs:{'YYYY-MM-DD':{v:{itemId:true|number},note,u}}}`
- `dr.local.v1` (device only): `{sync:{enabled,owner,repo,branch,path,token,autoSync,lastSync,lastError}, pinHash, pinSalt}`
- `color-scheme` (device only): `light` | `dark` | absent = system.

## Where to change what
- New setting → default in `config.js` `DEFAULT_SETTINGS`, field in `settings.js` (`settingInput`), use via `DR.store.S().key`.
- New item field → `config.js` `I()` defaults, `settings.js` `itemEditor`, logic in `store.js`.
- Scoring / streak rules → `store.js` `dayScore`, `meetsGoal`, `streaks`.
- Sync behaviour → `sync.js`; merge rules → `store.js` `merge`.
- Release → bump `APP_VERSION` in `config.js`, rename guide file, update this header.

## Test status (v1.2)
- HTML validation (html-validate, recommended rules): index.html and guide pass.
- axe-core WCAG 2.2 AA + best practice, light and dark, all 5 tabs + guide: 0 violations.
- No horizontal overflow on 9 sizes (320px phone, iPhone SE, iPhone 15 Pro Max, Pixel 7, phone landscape, iPad Mini, iPad Pro landscape, 1366, 1920).
- Older-Safari colour fallback: simulated in Chromium (light, dark, dark override) and works. Not run in real Safari/WebKit.
- Main-flow Quick test re-run: passed, no console errors.

## Test status (v1.1)
- v1.1 Help tab: Quick test (see below). Earlier v1.0 results still apply.

## Test status (v1.0)
- All JS: syntax-checked (`node --check`).
- Quick test in headless Chromium (Pixel 7 + desktop dark): tick, number counter, month grid, stats, add item, title change, .ics download, PIN lock/unlock, persistence, SW registration — passed, no console errors.
- Not tested: GitHub sync against a real repo, real iPhone/Android devices.
