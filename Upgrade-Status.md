# Upgrade status — v1.6 to v1.8

The user approved all 9 suggestions plus putting back "Go to list". They are split into 3 parts, and each part is pushed to `main`.

## Decisions (asked once)
- Weekend routine: **both** — an optional weekend time per section and item, plus section-level days and a "Duplicate section" button.
- Page lock: **PIN only**. Only explain it in the guide; build no new lock.
- Body tracker default measurements: **Weight (kg), Waist, Chest, Arms (cm)**. They are editable in Settings.

## Part 1 — v1.6 ✅ done
- Now card: "Go to list" button back, ticker kept.
- Rest day (sick/travel): `store.isRest/setRest`. A rest day is not scored and keeps the streak; Grid shows 😴, the heatmap uses `.br`, and the Active days tile counts rest days.
- Undo toast and vibration on tick: `DR.app.setVal(k, it, v)`, `toast(msg, kind, {label, fn, ms})`. Settings: `undoToast`, `haptics`.
- Backup:
  - `DR.app.shareBackup` (Web Share as .txt, falls back to download) and `downloadBackup`.
  - Today reminder card `backupCard()` when sync is off and the last backup is older than `backupReminderDays`; "Later" snoozes it.
  - `local.backup {last, snoozeUntil}`. Restore accepts .txt.

## Part 2 — v1.7 ✅ done
- 3: Body tracker. Settings list of measurements (default Weight kg, Waist/Chest/Arms cm). Entry on Today (or a Stats card) and a line chart in Stats.
- 5: Weekend routine. `weekendTime` on sections and items, plus section `days` and "Duplicate section". Used in `currentBlock`, Today, notify and .ics.
- 6: Weekly report card (Sunday, or the first open of the week) and a notes history with search.
- Built as:
  - `store.sectionsFor(k)`: section days filter plus a weekend time swap, used by `currentBlock`, Today and notify.
  - `isScheduled` checks section days. `buildICS` splits weekday and weekend into BYDAY rules.
  - Editor: Weekend time on sections and items, "Show this section on" chips, Duplicate section. Settings: `weekendDays` chips.
  - Body: `settings.measures`, `logs[k].m`, `store.setMeasure/measureSeries`, Stats `#body` card with an SVG sparkline, Settings → Body tracker group.
  - Report: `store.weekReport(ws)`, Stats `#week-report` (‹ › weeks), Today `reportCard` once per week (`local.ui.reportSeen`).
  - Notes: Stats → Notes `<details>` with search.

## Part 3 — v1.8 ✅ done
- 2: "Done" action on the notification (Android Chrome; iOS has no actions). The SW posts to the client, or opens `./?done=<id>#today`.
- 7: Celebration at 100% (respects reduced motion) and a shareable progress image (canvas → Web Share).
- 9: Guide note: PIN + private data is the protection; Pages stays public.

## Files changed in v1.6
`js/config.js`, `js/store.js`, `js/util.js`, `js/app.js`, `js/views/today.js`, `js/views/month.js`, `js/views/stats.js`, `js/views/settings.js`, `css/app.css`, `docs/Guide-v1.6.html`, `README.md`, `CODEMAP.md`

## Files changed in v1.7
`js/config.js`, `js/store.js`, `js/notify.js`, `js/views/today.js`, `js/views/stats.js`, `js/views/settings.js`, `css/app.css`, `docs/Guide-v1.7.html`, `README.md`, `CODEMAP.md`

## v1.8 built as
- Notification button: `notify.show(title, body, {k, items})` adds the `done` action and `data.ids`. `sw.js` posts `dr-done` to an open window, or opens `./?done=ids&day=k#today`. In `app.js`, `markDone` and `doneFromUrl` handle both.
- Celebration: `app.celebrate()` runs when `setVal` takes a day from below 100% to 100%. Setting `celebrate`; respects reduced motion.
- Share picture: `app.shareProgress()`, a canvas `SHARE_IMG_SIZE` with colours from `SHARE_COLORS`, shared with Web Share or downloaded. The button is at the top of Stats.
- Guide 12 (security): Pages is public, the copy anyone opens is empty, and the PIN is the chosen protection.

## Files changed in v1.8
`js/config.js`, `js/notify.js`, `sw.js`, `js/app.js`, `js/views/stats.js`, `js/views/settings.js`, `css/app.css`, `docs/Guide-v1.8.html`, `README.md`, `CODEMAP.md`

## All 3 parts done. Open items
- Uploaded Excel + screenshots: they sit in read-only system upload folders of the build session and cannot be deleted from there. No copy is in the repo or its history. They go away when the user deletes this session.
- Real phone test: the notification button (Android), Web Share, vibration, Safari.
- Android/Supabase plan: the user chose to keep the app personal (no Supabase or Play Store for now).

## Later requests (after v1.8)
- v1.9 ✅ Appearance: 10 ready-made accent colours (contrast ≥ 4.9:1), Reset colour, Reset text size.
- v2.0 ✅ Celebrations:
  - random style (petals, hearts, smileys, clapping, party, confetti) and banner text
  - fires every `celebrateStep`% (default 25), at 100%, and on each extra tick after 100%
  - plays even with reduce motion on (the user asked for this)
  - share picture rebuilt at 1080×1350 with all Stats numbers, chart scale, goal line and dates
- v2.1 ✅ Profile and "human" coach (`js/coach.js`, messages in Hinglish + English, `settings.msgLang`):
  - welcome dialog on first open: name required (Esc cannot skip it); goal, birthday and language optional
  - name used in: the greeting card ("Good morning, {name}"), coach line (progress/streak/goal), thought of the day, celebrations, notifications, weekly report, backup card, share picture title
  - birthday wish and celebration once a day; mood emoji in the ring; 🎯 sticker on complete sections
  - Settings → Profile; the demo uses `CONFIG.DEMO_PROFILE`
  - GIFs not used: external GIF services need an API key and internet, and break offline. Animated emoji stickers are used instead.

## v2.2 Running tracker ✅ done (user said "dono karde")
1. Manual: a "Running" number item (km) that the user can tick with +/− (already possible through the Routine editor). The app creates it automatically in the Exercise section if it is missing, the first time a run is saved.
2. GPS tracker:
   - Start / Pause / Stop on a Run screen (Today card → "🏃 Start run")
   - live distance (haversine over `watchPosition`, ignore jumps and poor accuracy), time, pace
   - screen Wake Lock while running
   - on Stop, km are added to the Running item for today, the run is saved in `logs[k].runs` and a celebration plays
   - limits to explain: tracking stops if the screen locks or the app is switched (browser limit); GPS uses battery
   - Stats: runs list and total km
- Built as `js/run.js` (`DR.run`): `local.runLive` keeps a run going across reloads, `settings.runItemId`, `settings.runTracker`, `CONFIG.RUN_*`, coach `run.*` messages. The Today `todayCard`, Stats `statsCard` (#runs) and run screen are `dialog.run` (Esc cannot close it).
- Tested with simulated GPS: 12 × 10 m = 0.12 km, a 1 km jump ignored, pace shown, resume after a reload, pause, save into the item and `logs[k].runs`, manual +1.5 km, Stats card. axe 0 on the run screen.

## New requests (after v2.2) — plan
1. v2.3 **Bot buddy** instead of the big greeting card — **DONE** (`js/bot.js`, Settings → General: Show Buddy, Buddy sound, Greeting on Today):
   - a full-body cartoon bot (SVG) floating at the top right, below the header, that can be dragged anywhere (position saved)
   - on open, and when the time of day changes, it "speaks": a speech bubble with the greeting, coach line or thought, then hides
   - tap → it speaks again (new line) with a sound: beep, or a spoken voice via speechSynthesis (setting)
   - idle animations (blink, wave), and it jumps during celebrations
   - the greeting card becomes optional (off by default) or a slim one-line version
2. v2.4 **Branding and metadata** — **DONE** except the history rewrite (meta author/copyright in index.html and the guide, manifest, README, guide footer, Settings → About; `CONFIG.APP_AUTHOR`, `CONFIG.COPYRIGHT_YEAR`; no AI mentions left in the files; no LICENSE file yet, the licence type is the owner's choice):
   - "Praveen Sharma" as author and copyright: meta author, manifest, README, guide footer, About, LICENSE
   - no AI mentions anywhere
   - commit history still shows the earlier "Claude" author: rewriting it needs a force-push, so ask the user first
3. v2.5 **Animated splash** on open: the app icon bounces in, the logo pulses, the bot waves, then fades. Plus a nicer SVG app icon.
4. v2.6 **Endless variety**:
   - online content when online (cached for offline; no-repeat "shuffle bag"): quotes from a free no-key API (dummyjson.com/quotes, ~1,400, shown with author); optional GIFs via a Tenor/Giphy key the user enters in Settings
   - offline: much bigger Hinglish/English lists plus template-generated lines; thousands of emojis from Unicode ranges; procedurally generated petals and flowers (random shape, colour, size), so nothing repeats exactly


## v2.5 — DONE (user request: metres until 1 km, steps, Back to run bug, friendly messages)
- Run: metres → km at 1 km, km milestones, steps from motion sensor (estimate if none), Stop under 50 m cheers instead of discarding, Back to run fixed (phone Back closed the screen and the card still showed Start run).
- All toasts now come from `coach.js` `say.*`, friendly and in Hinglish/English.
- Still planned: animated splash + icon (next), endless online variety.

## v2.6 — DONE
- Run touch lock (taps → bubbles/buzz/pop, Back held off, hold 🔒 to unlock, auto-lock option). Home/Recents can't be blocked by a web app: tip shows App pinning / Guided Access.
- Buddy speaks inside the greeting line when at home (user screenshot: the bubble hid the greeting text).
- Next: animated splash + icon, then endless online variety.
- Step counter rewritten (user: a light shake added steps): smoothing, push-phase length, rhythm confirmation, GPS cap.

## v2.7 — DONE
- Welcome animation on open (logo draws itself, greeting by name, tap to skip, setting). Logo itself unchanged (needs owner approval to redesign).
- GPS Kalman smoothing (wobbly 200 m test: 321 m → 219 m). Step counter checked against the user's research (min gap, 2 s max, 8-step rhythm, debounce, GPS cap).
- Next: v2.8 endless variety (online quotes, more emojis/petals).

## v2.8 — DONE
- Endless variety: online quotes (cached, no repeats), generated Buddy lines (1,200 combos per language), bigger emoji pools, petal colours.
- Not done: GIFs (need a Tenor/Giphy API key from the owner).
- All planned items v2.3–v2.8 complete. Open questions: rewrite history to remove old 'Claude' author (force-push)? Licence file?

## Licence — DONE
- Owner chose: nobody may use the code. Added a proprietary `LICENSE` (all rights reserved) and a README line. Repo is still public (needed for free GitHub Pages).

## v2.9 — DONE (user screenshots at 12 AM)
- Today follows the new day at midnight; weekly item shows a 'Done this week' chip instead of a strike; Buddy tucks into the edge while scrolling; night greeting 'Raat ka check-in' instead of 'Good night'; step modes Normal (default) / Strict — strict + GPS cap indoors stopped counting.

## v3.6 — DONE
- Cyber Ninja: clearer text (white text, brighter notes, bolder code font, no blur glow, fainter rain and scan lines); ninja options in Settings show only while that theme is on (CSS `.ninja-only`).
- Hacker sounds ~4x louder at the same slider (CONFIG `NINJA.SOUND.MASTER 4` + limiter `LIMIT_DB`/`LIMIT_RATIO`, no crackle).
- Settings: every group starts closed.
- Tick sound + small emoji in every theme (`sound.tick`, `app.tickFeedback`, CONFIG `TICK_EMOJIS(_NINJA)`, `TICK_SOUND_VOL`, setting `tickSound`).
- Buddy speaks only words (emojis/signs skipped or a short pause, "10 AM – 1 PM" → "10 AM to 1 PM"), one sentence at a time with a tiny speed/pitch change (`BOT_SPEAK_JITTER`).

## v3.5 — DONE
- Cyber Ninja: brighter text (less glow, lighter scan lines, fainter rain, solid cards); optional background hacker sounds (ninja-sound.js, endless random, volume).
- All themes: petals fall in slow motion (Falling speed setting), ⏩ Clear button, different sound per tap with rising notes (tap sound setting).

## v3.4 — DONE
- Optional theme "Cyber Ninja 🥷" (Settings → Appearance → Theme): neon green on black, monospace, `> ` headings, blinking cursor, scan lines, green Buddy, boot splash, mission lines (both languages), 0/1 celebration, optional code rain (0/1 + Devanagari).
- Help tables are keyboard-focusable (axe).

## v3.3 — DONE (needs your GitHub set-up)
- Buddy speaks its text aloud by default in a human voice (normal pitch/speed, prefers Google/Natural voices, Hindi first). Old "beep" default switched once (`botVoiceV`); a later Settings choice is kept. Fixed: the switch re-rendered during mount and showed two Buddies.
- Push Action starts every 30 min (48 runs/day), waits inside the run and sends each reminder at the alert time (9:30 task → 9:25, from "Alert minutes before"). Covers 20 extra min for late GitHub starts.
- Setting renamed: "Extra minutes early (push only)" (`pushExtra`, default 0) — v3.2's `pushLead` 5 would have made pushes 10 min early.

## v3.2 — DONE (needs your GitHub set-up)
- Phone push via GitHub Actions (option A): push.js, sw push handler, Settings → Routine → Reminders → 3. Phone push, workflow + sender script, guide section 9a with set-up steps.
- Runs every 5 min; pushes go `pushLead` (default 5) min early; interval can be changed (cron + `PUSH_EVERY_MIN`).
- In-app timer reminders pause on a phone where push is on (no double reminders).

## v3.1 — DONE
- Buddy voice: picks a Hindi/Indian-English voice, waits after cancel (Chrome Android was silent), Settings → Test Buddy 🔊. Voice needs Settings → Buddy sound → Speaks aloud.
- Double tap on Buddy: no double message, goes home, speaks inside the greeting line.
- Install: Android fires 'installed' when install starts → message now says "installing…"; then the "already installed" note. A browser tab cannot open the installed app by itself (browser limit).

## v3.0 — DONE
- Messages (black strip) stay longer: time grows with text length (CONFIG `TOAST_MIN_MS 4500`, `TOAST_PER_CHAR_MS 55`, `TOAST_MAX_MS 10000`), Undo 7 s, Back-exit hint 3.5 s; tap closes.
- Install bar leaves room at page bottom; step-mode options shortened for small phones.
- Buddy party dance with a generated tune on achievements; touchable petals (burst, pop, +1); Install app bar (Android one tap, iPhone steps, already-installed note). Settings for each.
- Browser limits told to the owner: install always needs one tap; a web page can't switch itself into the installed app.
