# CODEMAP — Daily Routine v3.6

Upgrade plan and progress (v1.6–v1.8): `Upgrade-Status.md`.

Rule: read this first, open only the files related to the change, and update this file when the structure changes.
No build step: plain HTML/CSS/JS, classic scripts sharing one global `DR`. Load order is in `index.html`.

## Entry points
- `index.html` — layout shell: top bar (offline chip `#net-chip`, theme button `#theme-btn`, help `?` → `#help`, highlighted **Now strip** `#now-strip` on every screen except Today), demo bar `#demo-bar`, nav with 5 tabs Today/Grid/Stats/Routine/Settings (bottom on mobile, side on desktop ≥900px), `<main id="view">`, lock screen, shared `<dialog>`s (confirm, number). Inline script applies the saved theme before paint.
- `sw.js` — service worker; also `notificationclick` → opens/focuses the app on Today (v1.8: "Mark done" action → `dr-done` message or `?done=` URL). Network-first, cache fallback. Cache name = `CACHE_PREFIX + APP_VERSION` (imports `js/config.js`). Add new files to `SHELL`.
- `manifest.webmanifest`, `icons/` (svg + 192/512/apple-touch png) — PWA install.

## js/
- `config.js` — `DR.CONFIG` (version, storage keys, API URL, GUIDE_URL, MAX_RANGE_DAYS, DEMO_KEY/DEMO_FLAG_KEY/DEMO_DAYS), `DR.LOCAL_DEFAULTS` (device-only: sync, PIN, `ui` = grid mode and custom range), `DR.DEFAULT_SETTINGS`, `DR.DEFAULT_ROUTINE` (from the Excel sheet). **All defaults live here only.**
- `util.js` — `h()` DOM builder (textContent only), `$`, `uid`, date helpers (`dateKey`, `todayKey`, `addDays`, `weekStartKey`, `fmtDate`, `fmtTime` = 12h/24h from Settings, `nowHM`, `weekdayNames`), `debounce`, `download`, `toast(msg, kind, action)` (v1.6 action button, e.g. Undo; v3.0 stays `TOAST_MIN_MS + length × TOAST_PER_CHAR_MS` up to `TOAST_MAX_MS`, tap closes), `confirmDialog`, `numberDialog`.
- `store.js` — state in localStorage. `load/persist` (persist catches save errors → red toast; `lastSaved`, `saveError`; `requestPersist` asks the browser to keep data), `currentBlock()` (running/next section for the Now strip; v1.5 adds `pending` = items not done), `onChange`, getters (`S`, `sections`, `allItems`), writes (`setSetting`, `routineChanged`, `setVal`, `setNote`, v1.6 `isRest/setRest` rest day), v1.7 `sectionsFor(k)` (section days + weekend time — use it for anything shown for a date), `isWeekend`, body `setMeasure/measureSeries` (logs[k].m), `weekReport(ws)`, logic (`isScheduled`, `isDone`, `weeklyDoneOn`, `dayScore`, `meetsGoal`), stats (`streaks`, `avgPct`, `itemRate`, `rangeKeys`, `avgOf`, `weekCompare`, `monthAvg`, `weekdayAvg`, `sectionRate`, `countSummary`, `totals`), demo (`makeDemo`, `setDemo`, `demo` getter — demo data lives under DEMO_KEY), `merge` (sync), backup (`exportJSON/importJSON`, resets, `clearAll`).
- `sync.js` — never runs in demo mode; `schedule/flush` (flush sends a waiting change at once, PUT uses keepalive when small and the app is hidden). GitHub Contents API: `getRemote`, `putRemote`, `syncNow` (pull → merge → push, 409 retry), debounced auto-sync, `test()` (checks repo private + write).
- `notify.js` — optional app notifications: one timer for the next due reminder (items not ticked), shown via the service worker; `enable/disable/test/nextInfo`. Works only while the app is alive; calendar .ics is the reliable path.
- `coach.js` (v2.1) — all greeting/motivation wording (`MSG.hinglish` / `MSG.english`), `t('cheer.full', vars)`, `name()`, `greeting()`, `coachLine(k)`, `thought()` (same all day), `mood(pct)`, `isBirthday()`, `needsProfile()`. Add or edit messages here only. v2.5: `say.*` holds every toast/app message (both languages).
- `run.js` (v2.2) — running tracker: GPS `watchPosition` + haversine (filters by `CONFIG.RUN_*`), Wake Lock, live state in `local.runLive` (resumes after a reload), run screen `dialog.run`, `manual()` + km, `runItem()` creates/links the Running number item (`settings.runItemId`), `todayCard()`, `statsCard()`, `totals()`. Runs saved in `logs[k].runs` (v2.5: + `steps`, `est`). v2.5: `distParts`/`dist` (metres below `RUN_KM_FROM_M`), step counter `onMotion` (v2.9: `stepCfg()` merges `CONFIG.RUN_STEP_MODES[settings.stepMode]`, GPS cap only in strict mode with a good fix; v2.6: low-pass filter + push-phase length `RUN_STEP_UP_MS` + rhythm check, first `RUN_STEP_START` steps held until the rhythm is confirmed, GPS cap `stepCap`; `CONFIG.RUN_STEP_*`; estimate from `settings.strideCm` without a sensor), km milestones, `showMsg` cheering line in the run screen, too-short stop keeps the run, dialog `close` (phone Back) keeps the run and shows "Back to run". v2.6: touch lock — `lock()`/`unlock()`, second modal `dialog.run-lock` (tap bubbles `bubble()`, `pop()` sound + buzz, Back held via `cancel`/`close`/`popstate`, hold-to-unlock `RUN_UNLOCK_MS`, fullscreen on Android), `runLive.locked` survives reloads; v2.7: `kalman()` smooths GPS fixes (`CONFIG.RUN_KALMAN_Q`, state `runLive.kf`); settings `runAutoLock`, `runLockSound`; `CONFIG.RUN_LOCK_*`.
- Welcome animation (v2.7): markup `#splash` in `index.html` (head script adds `html.no-splash` when `settings.splash` is false), `app.js` `splash(done)` fills title/greeting and removes it after `CONFIG.SPLASH_MS`, then Buddy greets.
- `sound.js` (v3.6: `tick(up, ninja)` tick/untick sound; v3.5: `tap(n, ninja)` — random kind from `CONFIG.TAP_SOUNDS(_NINJA)`, note n of `TAP_SCALE`; v3.0) — WebAudio `tune()` (random tune from `CONFIG.TUNES`, `TUNE_BPM`, `TUNE_BASE_HZ`) and `pop()`; no audio files.
- `ninja-sound.js` (v3.5; v3.6: master → DynamicsCompressor limiter, louder) — optional background hacker sound in Cyber Ninja: WebAudio hum + random events (typing, data, modem, glitch, sonar, scan, access) with random notes/length/pan; `settings.ninjaSound`/`ninjaSoundVol`, `CONFIG.NINJA.SOUND`; starts after a tap, suspends when hidden, ducks while Buddy speaks.
- `ninja.js` (v3.4) — Cyber Ninja theme extras: `apply()` starts/stops the code-rain canvas (`settings.ninjaRain`, off with reduced motion, paused when hidden), `boot(el, title)` types the splash lines. Theme = `localStorage[THEME_KEY] = CONFIG.NINJA.THEME_VALUE` → `html.theme-ninja` (head script + `app.setTheme`). Colours in the css v3.4 block; texts `coach ninja.*`; numbers `CONFIG.NINJA`.
- `push.js` (v3.2) — phone push: `makeKeys()` (WebCrypto P-256; public → `settings.pushKey`, private shown once), `enable/disable` (PushManager), `planFor(days)` (from `DR.notify.listFor`), `publish()` writes `push.json` next to the sync file via `DR.sync.getFile/putFile` (only on real change), `setupInfo()` (values for GitHub). `local.push`, `CONFIG.PUSH_*`, `settings.pushExtra` (v3.3, was `pushLead`).
- `.github/workflows/push-reminders.yml` + `.github/scripts/push-send.mjs` (v3.2) — v3.3: starts every 30 min (cron `13,43`; `vars.PUSH_EVERY_MIN`), covers +`PUSH_OVERLAP_MIN` 20, waits inside the run (`pending()`, re-reads push.json every `PUSH_REREAD_MIN` 10) and sends each at alert time − `pushExtra`; (v3.2 was every 5 min) reads push.json from the private data repo (`vars.PUSH_DATA_*`, `secrets.PUSH_DATA_TOKEN`), sends due reminders `lead` min early with `web-push` (`secrets.VAPID_PRIVATE_KEY`), skips ticked items, late-OK 30 min, sent list in Actions cache. Manual run = test push.
- `install.js` (v3.0) — Install app bar (adds `body.has-install-bar` + `--install-h` so page content is never hidden under it): `beforeinstallprompt` → one-tap install; iPhone steps; `getInstalledRelatedApps` (manifest `related_applications`) → "already installed" note; hidden in standalone; `settings.installBar`, `local.ui.installSnooze`, `CONFIG.INSTALL_*`.
- `variety.js` (v2.8) — endless variety: online quotes from `CONFIG.QUOTES_URL` cached in localStorage `dr.quotes.v1` (device only, weekly refresh, `settings.onlineQuotes`), no-repeat shuffle bags `fromBag`/`bagPick` (`dr.bags.v1`), emoji pools from `CONFIG.EMOJI_POOLS` (used by celebrations via each style's `pool`). `coach.mix()` builds Buddy lines from `MSG.*.mix` parts.
- `bot.js` (v3.6: `clean()` speaks only words — emojis/signs dropped or a comma pause, time ranges read with "to"; `speak()` queues one utterance per sentence with `BOT_SPEAK_JITTER`; v3.3: default `botVoice` 'speak', `BOT_VOICE_PREFER` voice scoring, normal pitch/rate, one-time `botVoiceV` switch done after `el` exists; v3.1: `speak()` picks a voice + `BOT_SPEAK_*`, tap waits `BOT_DBL_MS` so double tap → `stopTalk()` + home + one line, `testVoice()`; v2.3, v3.0: `party()` — moves to `CONFIG.BOT_DANCE_Y`, dances `BOT_DANCE_MS` with `DR.sound.tune()`, returns home; no talking mid-dance; v2.9: `tuck()` shrinks Buddy into the edge after `CONFIG.BOT_MINI_SCROLL`) — Buddy robot: inline SVG (`.bb-*` parts animated in CSS), `button.bot` + `div.bot-bubble` (role=status). `say(text, sound)` types the text then hides it; sound from `settings.botVoice` (beep = WebAudio, speak = speechSynthesis). Drag with pointer events, position in `local.ui.botPos`, double-click resets. `tick(first)` mounts/unmounts by `settings.bot` and greets on open / new part of day. Sizes and timings in `CONFIG.BOT_*`. v2.6: at home (no `botPos`) it types inside `.greet-line` (`span.greet-say`); the bubble becomes screen-reader-only there.
- `lock.js` (51) — PIN (salted SHA-256, device-only), lock screen, auto-lock on return from background.
- `app.js` — init order, hash router (`#today #month #stats #routine #settings #help`), `setTheme`, top-bar `toggleTheme`/`updateThemeBtn` (two-state), `setDemo`/`applyDemo`, `updateNowStrip` (hidden on Today), v1.6 `setVal(k, it, v)` = tick + vibration + Undo toast (v3.6: + `tickFeedback(up)` sound and `.tick-pop` emoji) (views use this), backup `shareBackup/downloadBackup/backupCard/lastBackupText` (reminder when sync is off), v2.0 `celebrate(kind, pct)` (random style from `CONFIG.CELEBRATIONS`, banner text from `CELEBRATE_TEXT`; plays even with reduce motion) + `checkCelebrate(k, before, up)` (every `celebrateStep`%, 100%, each extra tick after 100%), `markDone`/`doneFromUrl` (notification button), v2.1 `onboard()` (welcome dialog, name required) + `birthdayCheck()`, `shareProgress` (v2.0 canvas 1080×1350: today ring, 6 tiles, chart with goal line/scale/dates), v1.5 ticker (`ticker(lines)` element + one page-wide timer `startTicker/stopTicker/stepTicker` every `tickerSeconds`, 0 = off, stopped while hidden; `nowLines(b)`), `updateNet`, `initBackGuard` (Back stays in app; Back on Today twice within BACK_EXIT_MS exits), `flushOnHide` (blur field + sync flush on hide/pagehide), `startTick/stopTick` (60 s timer only while visible), `applyLook` (accent, text size), `applyTitle`, SW registration. `DR.app.skipRender` lets Settings save fields without re-rendering.
- `views/today.js` — v2.1 `greetCard` (greeting, coach line, thought), mood emoji in `ring`, 🎯 `.sec-done`; backup reminder card, compact Now card (`nowCard`, Go to list button, pending tasks in a ticker), rest-day button in the head, v1.7 weekly `reportCard` (once per week), date nav, progress ring, sections with items (tick / number counter), "Now" highlight, daily note.
- `views/month.js` — Grid tab (route `#month`): `period()` builds the days for Week / Month / Custom range, `controls()` = segmented switch + nav or From/To dates; sticky grid items × days grouped by section, tap to toggle, number dialog, Day % row, `exportCSV` for the shown days.
- `views/stats.js` — 8 tiles (today, streak, this week vs last, month, 30 days, 100% days, active days, total ticks), 30-day column trend with goal line, 12-week heatmap, range select → by section, by weekday, strongest/needs attention, number goals, all items (collapsed). v1.7: `weekReportCard` (#week-report), `bodyCard` (#body, `svgLine` sparkline), `notesCard` (search). Old v1.2 `render` kept as a comment.
- `views/help.js` — Help page: fetches `GUIDE_URL`, parses `<main>`, renders each section as an app card, English/Hinglish switch, Jump-to select, in-page # links scroll instead of routing. Not re-rendered on data changes. Old iframe version kept as a comment.
- `views/settings.js` — text fields save while typing (debounced). Settings tab: v2.1 **Profile** (`profileGroup`: name required, goal, birthday, message language), **App status** (online/offline, saved, sync, battery), General (incl. time format), Appearance (v1.9: `CONFIG.ACCENT_PRESETS` swatches, custom picker, Reset colour / text size), Demo mode, PIN, GitHub sync, Backup & reset, About. Also defines the **Routine tab** (`DR.views.routine`): Routine editor (`itemEditor`, `routine`, v1.7 `dayChips`, Weekend time, Show-on days, Duplicate section; `bodyGroup` in Settings) + Reminders & notifications (`buildICS`, notification controls).

## css/app.css
Tokens at top (`light-dark()`, `--accent` from Settings), then an `@supports not light-dark()` fallback with plain light/dark values — change colours in both places. Then: top bar & nav, building blocks, Today, Month grid, Stats, Settings, dialogs/toasts/lock. Then the **v1.3 block**, **v1.4 block** (Now strip/card, status) **v1.5 block** (`.ticker`/`.tick-line` slide-up, compact `.now-card`) **v1.6 block** (Undo toast, rest day, `.backup-card`) and **v1.7 block** (report, body, notes) **v1.8 block** (`.confetti`) and **v1.9 block** (`.swatches`), **v2.1 block** (greeting, `.onboard`, stickers), **v2.2 block** (`.run`, `.run-card`), **v2.3 block** (`.bot`, `.bot-bubble`, `.greet-line`) (compact sizes, demo bar, `.seg`, grid `.wide` week sizes, stats `.cols`/`.two-col`, native help styles) — later rules override earlier ones. Print/forced-colors at the end.

## docs/
- `Guide-v3.6.html` — user guide, English/Hinglish toggle. Shown in the Help tab and cached for offline. Rename with each version (`GUIDE_URL` follows `APP_VERSION`).

## Data shapes
- `dr.data.v1` (synced): `{schema, settings, routine:{sections:[{id,name,time,icon,items:[{id,text,time,type,target,unit,step,freq,days,active,since}]}],updatedAt}, logs:{'YYYY-MM-DD':{v:{itemId:true|number},note,u}}}`
- `dr.local.v1` (device only): `{sync:{enabled,owner,repo,branch,path,token,autoSync,lastSync,lastError}, pinHash, pinSalt, ui, notify, backup:{last,snoozeUntil}}`
- A log day can have `rest: true` (v1.6) and `m: {measureId: number}` (v1.7). Sections and items can have `wkTime`; sections can have `days` (v1.7).
- `color-scheme` (device only): `light` | `dark` | absent = system.

## Where to change what
- New setting → default in `config.js` `DEFAULT_SETTINGS`, field in `settings.js` (`settingInput`), use via `DR.store.S().key`.
- New item field → `config.js` `I()` defaults, `settings.js` `itemEditor`, logic in `store.js`.
- Scoring / streak rules → `store.js` `dayScore`, `meetsGoal`, `streaks`.
- Sync behaviour → `sync.js`; merge rules → `store.js` `merge`.
- Release → bump `APP_VERSION` in `config.js`, rename guide file, update this header.

## Test status (v3.6)
- v36: version 3.6, all 10 Settings groups closed, ninja options hidden in light/dark and shown in ninja, tick → sound + emoji (gone after 0.9 s), untick → soft sound, setting off → nothing. loud36 (analyser): hacker sound RMS 0.055 → 0.23, peak 0.57 (no clipping). bot36 (speech mocked): 4 lines spoken without any emoji/sign, rate/pitch vary slightly. run.js 9 sizes + axe light/dark/guide clean; axe36 Cyber Ninja 6 pages clean, no overflow. v35b passes. Not tested: real phone speaker/voice.

## Test status (v3.5)
- v35: hacker sound off by default, on via tap → 76 events/12 s, stops on theme/setting off; ninja axe 0 with brighter colours. v35b/dbg35c: slow fall 7–10.5 s, "⏩ Hatao" clears in ~1.4 s, fast = no button, 10/10 taps hit with different rising sounds, ninja digital sounds. Not tested: real speaker output.

## Test status (v3.4)
- v34 (Pixel 7 + 320/iPhone SE/landscape/iPad, Cyber Ninja): no overflow (fixed: long select options), boot splash typed, theme class + rain canvas + mono font, ninja cheer + 0/1 pieces, Buddy mission lines, axe 0 on all 6 pages (fixed: dark text on green backgrounds, focusable help tables), top-bar button returns to normal, rain off by setting and by reduced motion. Screenshots checked by eye. Not tested: battery use of rain on a real phone.

## Test status (v3.3)
- Sender on a fake clock: run at 03:15 sends the 4:00 task's push at exactly 03:55; next run (12 min late) sends 4:30 at 04:25 with no repeats; ticked item skipped at send time; extra-early 3 → 03:52; test push. v32 browser test passes with `pushExtra`. Not tested: real GitHub run / real phone.

## Test status (v3.2)
- v32 (browser, GitHub API mocked): keys 87/43 chars, values shown, turn on → push.json (key, lead, subs, 7-day plan), no re-upload without change, lead change uploads, turn off removes phone. Sender (node, fake phone + GitHub): VAPID signature verified with the app's key, sent ~5 min early, no repeats, ticked skipped, late ≤30 min sent, test run, "not set up" exits quietly. sw push handler → notification with Mark done. Not tested: real push delivery on a phone / real Actions run.

## Test status (v3.1)
- v31 test (Pixel 7, speech mocked): taps speak with a chosen hi-IN voice and cancel→pause→speak; double tap = no double talk, Buddy home, line shown inline (no floating bubble); install toast says "installing"; "already installed" bar follows; Test Buddy button speaks. v21, v26b, v29, v30, v30i pass (v23 "jump on cheer" is now the dance, checked by v30). Not tested: real phone voices.

## Test status (v3.0)
- v3.0 final: run.js 9 sizes no overflow, axe 0 light/dark/guide; v16, v26, v29, v30, v30i pass; toast 45-char message visible ~7 s, tap closes. Fixed: install bar covered last Settings row on iPad; step-mode select too wide on 320px.
- v30: Buddy moves to the middle below the cheer banner, dances bigger, tune plays once, returns home; dance off → stays home, no tune; touching a falling petal → sparks, pop, '+1'. v30i: Android install bar (fake beforeinstallprompt) above the nav, Install opens the popup and hides the bar; iPhone shows Share steps; Later hides it after reload; desktop without the event shows nothing; axe 0. Not tested on real devices: real install popup, getInstalledRelatedApps, sound.

## Test status (v2.9)
- v29 test: Today moves from 17th to 18th at midnight (a date picked by hand stays), Now card shows 'Up next Morning Routine' after midnight, weekly item shows a green chip (no strike), Buddy tucks when scrolled / back on tap or at top, step setting present, axe 0. Steps (simulated, indoors): Normal — shakes/taps 0, walking 35/36, weak pocket walk 36/36, running 56/56; Strict — weak walk 0 (that's why real phone showed none).

## Test status (v2.8)
- v28 test (quotes service mocked): fetched once and cached, over-long quote dropped, 30 picks all different, no refetch within 7 days, Buddy mixes quote + generated lines, 49/50 generated lines different, emoji pools 26/10/16/24, 10 petal colours, Settings count + Get quotes now, offline failure keeps saved quotes. Real dummyjson.com not reachable from the test machine — check once on the phone.

## Test status (v2.7)
- Welcome animation: shown with title + greeting, gone after ~2 s then Buddy greets, tap skips, setting off hides it before first paint, skipped on first start (name dialog). GPS Kalman: a wobbly (±6 m) straight 200 m path + 20 s standing still measured 219 m (was 321 m with raw points).

## Test status (v2.6)
- Step counter (simulated 60 Hz sensor): still / light shake / 8 Hz strong shake / single bumps → 0; walking 1.8/s → 35 of 36; running 2.8/s → 56 of 56; walk-like shake with no GPS movement capped at 40. Real phone accuracy still to be checked by the user.
- v26 test (Pixel 7): lock screen, taps → bubbles and no click reaches the run buttons, Esc / forced close / history Back keep it locked, locked after reload, short press stays locked, 1.5 s hold and keyboard hold unlock, auto-lock on start. axe 0. Buddy inline speech checked by screenshot; v23 passes. Not tested on a real phone: fullscreen, vibration, sound, real Back button.

## Test status (v2.5)
- v25 test (Pixel 7, simulated GPS + motion): 30 m shown in metres, steps counted, Stop under 50 m keeps the run with a cheering line, phone Back closes the screen → card shows Back to run and it reopens, GPS keeps counting meanwhile, 1 km milestone message, saved with steps, friendly tick toast. axe 0. Not tested: real phone sensor accuracy (steps threshold may need tuning), iPhone motion permission.

## Test status (v2.4)
- Branding only: html-validate clean, full device + axe run pass, About shows "Made by Praveen Sharma · © 2026 …", v23 pass.

## Test status (v2.3)
- v2.3 Buddy test (Pixel 7 + desktop): sits top right, greets in a bubble on open and hides it, tap gives a new line, drag saves the position and survives a reload, double-tap resets, jumps on celebrations, the Settings switch removes/returns it, one-line greeting on Today. axe 0. v15–v22 and the full device + axe run pass. Not tested: real phone sound/voice, touch dragging on a real phone.

## Test status (v2.2)
- Run tracker test with simulated GPS (see Upgrade-Status.md); axe 0 on the run screen; v15–v21 and the full device + axe run pass. Not tested: real GPS outdoors, real Wake Lock, screen-lock behaviour on phones.

## Test status (v2.1)
- v2.1 test: the welcome dialog shows on a fresh start, Esc and an empty name cannot skip it; after the name the greeting uses it, birthday wish, coach line with the goal, 25% cheer "Shabash Praveen! 25% done", mood emoji, English switch, Settings → Profile title, an empty name is refused. axe 0 on the welcome dialog and Today. No console errors.

## Test status (v2.0)
- v2.0 test with reduce motion ON: ticking through the day celebrates at 25/50/75/100% and for an extra water step after 100%; text and style differ each time; one banner (role=status), no pile of toasts. Settings: step (5 options) and style (Random + 6). Share picture checked by eye against the Stats tiles (demo data): numbers match.

## Test status (v1.9)
- Colour presets: all 10 have white-text contrast ≥ 4.9:1 (computed). v1.9 test, light and dark: 10 swatches, picking Teal applies it, Reset colour goes back to the default and disables itself; axe 0 violations on Settings with Appearance open. Full run below.

## Test status (v1.8)
- html-validate clean; axe 0 violations (light + dark, 6 pages + guide); no page overflow on 9 sizes.
- v1.8 flow test: `?done=` URL ticks the items and the URL is cleaned; the SW message ticks an item; reaching 100% shows 40 confetti pieces + a message; Share progress picture downloads a 1080px PNG (checked by eye); Celebrate setting present. v1.5–v1.7 tests re-run and passed. No console errors.
- Not tested: real notification buttons (headless has no notifications), the Web Share sheet, real devices, Safari.

## Test status (v1.7)
- html-validate clean; axe 0 violations (light + dark, 6 pages + guide); no page overflow on 9 sizes. Weekday chip checkboxes enlarged to 24px (v1.8), so the size check no longer flags them.
- v1.7 flow test (demo data, Monday): weekly report card on Today → Open report → Stats report rows, previous week; Body save for two dates, change + sparkline; notes search; Saturday weekend time 06:30, Thursday normal; section days hide Exercise; editor fields and Duplicate section; settings Weekend days + Body tracker. .ics: weekday/weekend BYDAY split and section days are correct. v1.5 and v1.6 tests re-run and passed. No console errors.
- Not tested: real devices, Safari.

## Test status (v1.6)
- html-validate clean; axe 0 violations (light + dark, 6 pages + guide, plus backup card, Undo toast and rest day states); no page overflow on 9 sizes.
- v1.6 flow test (Pixel 7, 7:45 PM): backup card shows when due and "Later" hides it; tick shows the Undo toast and Undo reverts; rest day hides the Now card, scores as rest, Grid 😴, heatmap rest cell, undo rest; Download backup sets the last backup; new settings fields — passed, no console errors. Bug found and fixed: a long Undo toast widened off-screen.
- Not tested: real devices (Web Share to Drive/WhatsApp, vibration), Safari.

## Test status (v1.5)
- html-validate clean; axe 0 violations (light + dark, 6 pages + guide); no page overflow on 9 sizes (help table scroll flag = known false positive).
- v1.5 flow test (Pixel 7, clock 7:45 PM): strip hidden on Today, Now card ticker steps through pending Dinner tasks and loops, card tap scrolls to the list, strip ticker on Stats, ticking an item updates "1 of 2 left", speed 0 stops the ticker — passed, no console errors.
- Not tested: real devices, Safari, reduce-motion on a device.

## Test status (v1.4)
- html-validate clean; axe 0 violations (light + dark, 6 pages + guide); no page overflow on 9 sizes.
- v1.4 flow test (Pixel 7, clock set to 7:45 AM): Now strip + Now card + section and grid highlight, 12h/24h switch, note saves while typing (focus kept), Back → previous tab → Today → "Press Back again" (stays in app), offline chip, offline reload, nav visible after scrolling, App status card — passed, no console errors.
- Notifications: enable/disable logic only; headless test browser blocks real notifications, so not seen on a device.

## Test status (v1.3)
- html-validate clean; axe 0 violations (light + dark, all 6 pages + guide); no page overflow on 9 sizes.
- v1.3 flow test: demo start/exit (real data untouched), Week/Month/Custom grid, previous months, Routine tab, native Help + Hinglish + jump, theme button two-state — passed, no console errors.
- Week grid fits without sideways scroll from 360px wide; on 320px phones it scrolls ~17px inside its box.
- Not tested: real devices, real Safari, GitHub sync against a real repo.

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
