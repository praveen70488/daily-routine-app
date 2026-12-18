/* config.js — app constants and DEFAULT values.
   Everything here is only a starting point: the user changes it all in Settings.
   This file is also loaded by sw.js, so it must not touch window or document. */
(function (root) {
  const DR = (root.DR = root.DR || {});

  DR.CONFIG = {
    // APP_VERSION: '1.0',
    // APP_VERSION: '1.1',
    // APP_VERSION: '1.2',
    // APP_VERSION: '1.3',
    // APP_VERSION: '1.4',
    // APP_VERSION: '1.5',
    // APP_VERSION: '1.6',
    // APP_VERSION: '1.7',
    // APP_VERSION: '1.8',
    // APP_VERSION: '1.9',
    // APP_VERSION: '2.0',
    // APP_VERSION: '2.1',
    // APP_VERSION: '2.2',
    // APP_VERSION: '3.0',
    // APP_VERSION: '3.1',
    // APP_VERSION: '3.2',
    // APP_VERSION: '3.3',
    // APP_VERSION: '3.4',
    // APP_VERSION: '3.5',
    APP_VERSION: '3.6',
    // APP_VERSION: '2.9',
    // APP_VERSION: '2.8',
    // APP_VERSION: '2.7',
    // APP_VERSION: '2.6',
    // APP_VERSION: '2.5',
    // APP_VERSION: '2.4',
    // APP_VERSION: '2.3',
    APP_AUTHOR: 'Praveen Sharma',   // v2.4: shown in About, guide and metadata
    COPYRIGHT_YEAR: 2026,           // v2.4: first year; About shows 'first–current'
    SCHEMA_VERSION: 1,
    STORAGE_KEY: 'dr.data.v1',        // synced data: settings, routine, logs
    LOCAL_KEY: 'dr.local.v1',          // device-only: sync config, token, PIN hash
    THEME_KEY: 'color-scheme',         // device-only theme override (light | dark)
    CACHE_PREFIX: 'daily-routine-',    // service worker cache name prefix
    GITHUB_API: 'https://api.github.com',
    SYNC_DEBOUNCE_MS: 3000,
    MAX_IMPORT_BYTES: 5 * 1024 * 1024,
    MAX_RANGE_DAYS: 92,               // Grid → Custom range limit
    DEMO_KEY: 'dr.demo.v1',           // demo data (separate from real data)
    DEMO_FLAG_KEY: 'dr.demo.on',
    DEMO_DAYS: 60,                    // days of sample ticks in demo mode
    // BACK_EXIT_MS: 2000,            // (v1.x)
    BACK_EXIT_MS: 3500,               // v3.0: press Back twice within this time to leave the app (matches the longer message)
    INPUT_SAVE_MS: 500,               // text fields save this long after you stop typing
    KEEPALIVE_MAX_BYTES: 60000,       // sync upload may finish after the app closes if smaller than this
    PUSH_FILE: 'push.json',           // v3.2: push file saved next to the sync data file (read by the GitHub Action)
    PUSH_PLAN_DAYS: 7,                // v3.2: reminders planned ahead (open the app at least once in this many days)
    PUSH_REPLAN_HOURS: 6,             // v3.2: refresh the plan at most this often when nothing changed
    PUSH_PUBLISH_DEBOUNCE_MS: 5000,   // v3.2: wait after routine edits before uploading the plan
    PUSH_WORKFLOW_FILE: 'push-reminders.yml', // v3.2: GitHub Action that sends the pushes
    NOTIFY_TAG: 'dr-reminder',        // app notifications replace each other instead of piling up
    TICK_ANIM_MS: 400,                // v1.5: slide-up time of one ticker step (keep in step with .ticker CSS)
    HAPTIC_MS: 15,                    // v1.6: vibration length on tick
    // UNDO_MS: 5000,                 // v1.6 (user: messages vanished before they could be read)
    UNDO_MS: 7000,                    // v3.0: how long the Undo message stays (at least)
    TOAST_MIN_MS: 4500,               // v3.0: every message stays at least this long…
    TOAST_PER_CHAR_MS: 55,            // …plus this per character, so longer messages stay longer…
    TOAST_MAX_MS: 10000,              // …up to this. Tap a message to close it sooner.
    BACKUP_SNOOZE_MS: 86400000,       // v1.6: "Later" on the backup reminder hides it for this long
    BACKUP_MIN_DAYS: 3,               // v1.6: no backup reminder until this many days have ticks
    BODY_CHART_POINTS: 30,            // v1.7: last N entries drawn in each body chart
    NOTES_MAX: 200,                   // v1.7: most notes listed in Stats → Notes
    CELEBRATE_MS: 2600,               // v1.8: how long the 100% confetti stays
    CONFETTI_COUNT: 40,               // v1.8: pieces of confetti
    // v2.0: falling celebrations — one is picked at random each time (or the one chosen in Settings)
    CELEBRATIONS: {
      petals: { label: 'Flower petals 🌸', items: ['🌸', '🌺', '🌼', '🌷', '🏵️', 'petal', 'petal', 'petal'] , pool: 'flowers' },
      hearts: { label: 'Hearts ❤️', items: ['❤️', '💖', '💕', '💗', '💛', '💚', '💙', '💜'] , pool: 'hearts' },
      smileys: { label: 'Smileys 😄', items: ['😀', '😄', '😁', '🥳', '😍', '🤩', '😎', '🙌'] , pool: 'smileys' },
      clap: { label: 'Clapping 👏', items: ['👏', '👏🏻', '👏🏽', '🙌', '💪', '⭐', '🌟'] , pool: 'fun' },
      party: { label: 'Party 🎉', items: ['🎉', '🎊', '🥳', '✨', '🎈', 'confetti', 'confetti', 'confetti'] , pool: 'fun' },
      confetti: { label: 'Confetti', items: ['confetti'] },
    },
    // v2.8: endless variety (variety.js)
    QUOTES_URL: 'https://dummyjson.com/quotes?limit=0', // free, no key, ~1,400 quotes with authors
    QUOTES_REFRESH_DAYS: 7,
    QUOTES_TIMEOUT_MS: 12000,
    QUOTE_MAX_LEN: 160,               // longer quotes don't fit Buddy's bubble nicely
    PETAL_HUES: [340, 350, 355, 0, 10, 25, 45, 280, 300, 320], // v2.8: pinks, reds, peach, yellow, lilac petals
    EMOJI_POOLS: {                    // v2.8: Unicode code points / ranges — cheerful ones only
      smileys: [[0x1F600, 0x1F606], [0x1F609, 0x1F60E], [0x1F617, 0x1F61B], 0x1F642, 0x1F643, 0x1F917, 0x1F929, 0x1F970, 0x1F973, 0x1F60A, 0x1F607],
      // (v2.8: emoji newer than 2020 left out — older phones show them as empty boxes)
      flowers: [[0x1F337, 0x1F33C], 0x1F490, 0x1F4AE, 0x1F340, 0x1F33F],
      hearts: [0x2764, [0x1F493, 0x1F493], [0x1F495, 0x1F49F], 0x1F9E1, 0x1F90D, 0x1F49D],
      fun: [0x1F389, 0x1F38A, 0x1F388, 0x2728, 0x1F31F, 0x2B50, 0x1F3C6, 0x1F947, 0x1F3C5, 0x1F4AA, 0x1F44F, 0x1F64C, 0x1F525, 0x1F680, 0x1F308, 0x1F381, 0x1F451, 0x1F48E, 0x1F3AF, 0x1F4AF, 0x1F44D, 0x1F918, 0x1F57A, 0x1F483],
    },
    CELEBRATE_PIECES: [28, 46],       // v2.0: random number of falling pieces between these
    CELEBRATE_TEXT: {                 // v2.0: banner text, picked at random
      step: ['Nice going!', 'Keep it up!', 'On track!', 'Great progress!', 'Well done!', 'Shabash!'],
      full: ['Congratulations! 🎉', '100% — every task done!', 'Perfect day! 🌟', 'You did it! 🏆', 'Champion! 💪'],
      extra: ['Extra mile! 🔥', 'Going beyond! 🚀', 'Unstoppable! ⚡', 'Bonus round! ⭐'],
    },
    SHARE_IMG_SIZE: 1080,             // v1.8: progress image is SIZE × SIZE pixels
    SHARE_IMG_W: 1080, SHARE_IMG_H: 1350, // v2.0: picture size (4:5, fits Instagram and WhatsApp)
    SHARE_COLORS: { bg: '#ffffff', head: '#ffffff', tile: '#eef3fb', label: '#475569', value: '#0f172a', bar: '#b8c7dd', foot: '#64748b' }, // v1.8: picture colours (accent comes from Settings)
    // v1.9: ready-made accent colours (all keep white button text readable, contrast ≥ 4.5:1)
    ACCENT_PRESETS: [
      ['Blue', '#2370cd'], ['Sky', '#0369a1'], ['Teal', '#0f766e'], ['Green', '#15803d'], ['Indigo', '#4f46e5'],
      ['Purple', '#7e22ce'], ['Pink', '#be185d'], ['Red', '#c62828'], ['Orange', '#c2410c'], ['Slate', '#475569'],
    ],
    GREET_HOURS: { morning: 4, afternoon: 12, evening: 17, night: 21 }, // v2.1: greeting starts at these hours
    NAME_MAX: 40,
    DEMO_PROFILE: { name: 'Friend', goal: 'Fit body & clear skin', birthday: '' }, // v2.1: profile used inside the demo                     // v2.1: longest name accepted
    // v2.2: running tracker (js/run.js)
    RUN_MAX_ACC_M: 35,                // ignore GPS fixes less accurate than this
    RUN_MIN_STEP_M: 4,                // ignore movement smaller than this (standing still)
    RUN_MAX_SPEED: 9,                 // m/s; faster jumps are bad fixes or a vehicle
    RUN_MIN_SAVE_M: 50,               // shorter runs are not saved
    RUN_PACE_MIN_M: 50,               // show pace after this distance
    RUN_GPS_TIMEOUT_MS: 20000,
    RUN_LIST_MAX: 10,                 // runs listed in Stats
    RUN_ITEM: { section: 'exercise', text: 'Running', target: 2, step: 0.5 }, // item created if missing (target in km)
    RUN_KALMAN_Q: 4,                  // v2.7: GPS smoothing — how fast (m/s) the runner can change position; lower = smoother, more lag
    RUN_KM_FROM_M: 1000,              // v2.5: below this the run shows metres, then km
    // RUN_STEP_THRESH: 1.6,          // v2.5 (too sensitive: a light shake counted)
    RUN_STEP_THRESH: 2.2,             // v2.6: smoothed m/s² above the average needed for a footstep peak
    // RUN_STEP_LOW: -1.0,            // v2.6 draft (replaced by the push-phase length check below)
    RUN_STEP_UP_MS: [100, 650],       // v2.6: a real step's push phase lasts this long (a shake is ~60 ms)
    RUN_STEP_LPF: 0.25,               // v2.6: noise smoothing of the sensor (0–1, lower = smoother)
    RUN_STEP_MAX_MS: 2000,            // v2.6: a longer gap ends the rhythm (standing still)
    RUN_STEP_START: 8,                // v2.6: steps in a regular rhythm before counting starts (then they are all added)
    RUN_STEP_RHYTHM: 0.45,            // v2.6: each step gap may differ from the average gap by at most ±45%
    // v2.9: two step modes (Settings → General). Keys override the RUN_STEP_* values above.
    RUN_STEP_MODES: {
      // normal draft: UP_MS [60, 700], no MAX_MS — counted a fast 8 Hz shake and lone taps
      normal: { RUN_STEP_THRESH: 1.2, RUN_STEP_START: 4, RUN_STEP_RHYTHM: 0.5, RUN_STEP_LPF: 0.35, RUN_STEP_UP_MS: [90, 700], RUN_STEP_MIN_MS: 250, RUN_STEP_MAX_MS: 1500, cap: false },
      strict: { cap: true }, // = the RUN_STEP_* values above, plus the GPS cap (only while GPS is good)
    },
    RUN_MIN_STRIDE_M: 0.35,           // v2.6: with GPS, steps can't exceed distance ÷ this (+ RUN_STEP_CAP_EXTRA)
    RUN_STEP_CAP_EXTRA: 40,
    // RUN_STEP_MIN_MS: 240,          // v2.5
    RUN_STEP_MIN_MS: 280,             // v2.6: two steps can't be closer than this (max ~3.5 steps/s, fast sprint)
    // RUN_STEP_SMOOTH: 0.9,          // v2.5
    RUN_STEP_SMOOTH: 0.97,            // v2.6: how slowly the "gravity" average follows the sensor (0–1)
    RUN_UNLOCK_MS: 1500,              // v2.6: hold the lock button this long to unlock touch
    RUN_LOCK_VIBRATE_MS: 14,          // v2.6: tiny buzz for a tap on the locked screen
    RUN_LOCK_SOUND_GAP_MS: 90,        // v2.6: at most one tap sound this often
    RUN_LOCK_BUBBLE_MS: 1100,         // v2.6: how long a tap bubble floats
    RUN_LOCK_EMOJIS: ['👟', '💪', '🔥', '⭐', '💙', '😄', '🏃', '✨', '🎵', '🌸', '⚡', '🙌'], // v2.6: tap bubbles
    // v2.3: Buddy bot (js/bot.js)
    BOT_W: 64, BOT_H: 90,             // size on screen (px)
    BOT_TYPE_MS: 22,                  // typing speed of the speech bubble
    BOT_SAY_MS: 4500,                 // bubble stays this long (+ typing time)
    BOT_DRAG_PX: 6,                   // finger movement that counts as a drag, not a tap
    BOT_DBL_MS: 280,                  // v3.1: wait this long after a tap to see if it is a double tap
    BOT_SPEAK_GAP_MS: 150,            // v3.1: pause after cancelling speech (Chrome Android drops a speak() right after cancel())
    // BOT_SPEAK_RATE: 1.02,          // v3.1: voice speed
    // BOT_SPEAK_PITCH: 1.3,         // v3.1: voice pitch (robot-ish)
    BOT_SPEAK_RATE: 0.97,             // v3.3: natural speaking speed
    BOT_SPEAK_PITCH: 1.0,             // v3.3: normal human pitch
    BOT_SPEAK_JITTER: 0.04,           // v3.6: tiny speed/pitch change per sentence so it sounds less flat
    BOT_VOICE_PREFER: /google|natural|neural|enhanced|premium|online/i, // v3.3: voice names that sound most human
    BOT_FIRST_MS: 900,                // first greeting after opening
    NINJA: {                          // v3.4: "Cyber Ninja" theme (Settings → Theme); colours are in css/app.css (v3.4 block)
      NAME: 'Cyber Ninja 🥷',          // shown in the Theme list — rename here
      THEME_VALUE: 'ninja',            // value saved on the device (CONFIG.THEME_KEY)
      RAIN_CHARS: '01०१२३४५६७८९अआइउकखगघचजटडतदनपबमयरलवसह<>/{}=+*', // code rain letters (0/1 + Devanagari)
      RAIN_FONT_PX: 16,                // size of one rain letter
      RAIN_FPS: 14,                    // frames per second (low = less battery)
      RAIN_FADE: 0.08,                 // trail length: lower = longer trails
      CELEBRATE_ITEMS: ['0', '1', '0', '1', '</>', '{ }', '✓', '⚡', '🥷', '💾'], // falling pieces on achievements
      PETAL_HUES: [120, 135, 150],     // green petals
      BOOT_TYPE_MS: 28,                // splash "booting…" typing speed per letter
      SOUND: {                         // v3.5: background "hacker" sound (ninja-sound.js) — all made live, no files
        // MASTER: 0.6,                // loudness at 100% volume  (v3.5: too quiet on phone speakers)
        // HUM: 0.035,                 // soft low background hum (0 = no hum)  (v3.5)
        MASTER: 4,                     // v3.6: loudness at 100% volume (~4x v3.5; the limiter below keeps it from crackling)
        HUM: 0.05,                     // v3.6: soft low background hum (0 = no hum)
        LIMIT_DB: -18,                 // v3.6: limiter threshold — loud parts are squeezed so quiet ones can be turned up
        LIMIT_RATIO: 12,               // v3.6: limiter strength
        DUCK: 0.3,                     // volume share while Buddy is speaking
        GAP_MS: [1200, 4500],          // random pause between sound events
        ROOT_HZ: 220,                  // notes come from this root…
        SCALE: [0, 3, 5, 7, 10],       // …and this minor-pentatonic scale (semitones)
        OCTAVES: 2,                    // how many octaves the beeps may use
        WEIGHTS: { typing: 5, data: 4, glitch: 2, scan: 2, sonar: 2, modem: 1, access: 1 }, // how often each kind plays
      },
    },
    SPLASH_MS: 1700,                  // v2.7: welcome animation length on app open (tap skips it)
    BOT_DANCE_MS: 3200,               // v3.0: Buddy dances this long in the middle of the screen on an achievement
    BOT_DANCE_SCALE: 1.7,             // v3.0: how big Buddy gets while dancing
    BOT_DANCE_Y: 0.64,                // v3.0: dance spot (share of screen height) — below the cheer banner at 38%
    TUNE_BPM: 168,                    // v3.0: tempo of the little celebration tunes (sound.js)
    TUNE_BASE_HZ: 523.25,             // v3.0: C5 — notes below are semitones from this
    TUNES: [                          // v3.0: [semitones, beats]; one is picked at random
      [[0, .5], [4, .5], [7, .5], [12, 1.5]],
      [[7, .5], [9, .5], [11, .5], [12, .5], [14, .5], [12, .5], [16, 1.5]],
      [[0, .25], [0, .25], [7, .5], [5, .25], [4, .25], [5, .5], [7, 1.5]],
      [[12, .5], [11, .25], [9, .25], [7, .5], [9, .5], [12, 1.5]],
      [[4, .5], [7, .5], [4, .5], [9, .5], [7, .5], [12, 1.5]],
      [[0, .5], [2, .5], [4, .5], [7, .5], [9, .5], [7, .25], [9, .25], [12, 1.5]],
    ],
    INSTALL_SNOOZE_MS: 86400000,      // v3.0: "Later" hides the install bar for a day
    INSTALL_SHOW_DELAY_MS: 2500,      // v3.0: show the install bar after the welcome animation
    // PIECE_FALL_S: [7, 10.5],       // v3.5 draft: one fixed speed
    FALL_SPEEDS: { slow: [7, 10.5], normal: [4, 6], fast: [2, 3.2] }, // v3.5: fall time (seconds) per Settings choice
    FALL_RUSH_RATE: 6,                // v3.5: "⏩ Clear" button makes the pieces fall this many times faster
    PIECE_DELAY_S: [0, 3],            // v3.5: pieces start at different moments
    TAP_SOUNDS: ['pop', 'chime', 'bubble', 'sparkle', 'pluck', 'drop', 'bell', 'boing', 'coin', 'twinkle'], // v3.5: a different one each tap
    TAP_SOUNDS_NINJA: ['blip', 'laser', 'coin', 'glitch', 'chime', 'zap'], // v3.5: digital set in Cyber Ninja
    TAP_SCALE: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], // v3.5: each tap goes one note higher (pentatonic), so taps make a tune
    TAP_ROOT_HZ: 523.25,              // v3.5: C5
    TICK_EMOJIS: ['✨', '💪', '🔥', '⭐', '✅', '🎯', '👏', '🌟', '🙌', '💯'], // v3.6: one pops up when you tick an item
    TICK_EMOJIS_NINJA: ['✓', '⚡', '</>', '1', '🥷', '💾', '[OK]'],         // v3.6: Cyber Ninja set
    TICK_SOUND_VOL: 0.2,              // v3.6: loudness of the tick / untick sound (0-1)
    PIECE_SPARKS: 7,                  // v3.0: sparks when a falling petal/emoji is touched
    BOT_MINI_SCROLL: 140,             // v2.9: scrolled further than this → Buddy tucks into the edge (tap brings it back)
    BOT_BUBBLE_MIN_W: 170,            // v2.6: narrower space beside Buddy → the bubble goes above/below instead
    BOT_BUBBLE_MAX_W: 300,            // v2.6: widest a floating bubble gets
    TICK_MS: 60000,                   // how often the "Now" strip refreshes (only while the app is visible)
  };
  DR.CONFIG.GUIDE_URL = 'docs/Guide-v' + DR.CONFIG.APP_VERSION + '.html';

  // Device-only defaults (never uploaded to GitHub).
  DR.LOCAL_DEFAULTS = {
    sync: {
      enabled: false,
      owner: '',
      repo: '',
      branch: 'main',
      path: 'routine-data.json',
      token: '',
      autoSync: true,
      lastSync: 0,
      lastError: '',
    },
    push: { on: false, endpoint: '', lastPlan: 0, planHash: '', lastError: '' }, // v3.2: push on this device
    pinHash: '',
    pinSalt: '',
    // ui: { gridMode: 'month', rangeStart: '', rangeEnd: '' }, // Grid tab choices on this device  (v1.6)
    ui: { gridMode: 'month', rangeStart: '', rangeEnd: '', reportSeen: '', botPos: null, installSnooze: 0 }, // Grid tab choices; v1.7 reportSeen = week start whose report card was closed
    notify: { enabled: false },       // app notifications on this device
    backup: { last: 0, snoozeUntil: 0 }, // v1.6: when a backup file was last made on this device
    runLive: null,                    // v2.2: a run in progress on this device
  };

  // Synced settings defaults.
  DR.DEFAULT_SETTINGS = {
    title: 'Daily Routine',
    profile: { name: '', goal: '', birthday: '' }, // v2.1: asked on first open; only name is required
    msgLang: 'hinglish',
    bot: true,              // v2.3: Buddy bot on screen
    botDance: true,         // v3.0: Buddy dances in the middle of the screen on achievements
    danceMusic: true,       // v3.0: …with a short light tune
    installBar: true,       // v3.0: show the 'Install app' bar when opened in a browser
    petalTouch: true,       // v3.0: falling petals/emojis burst when touched
    tapSound: true,         // v3.5: a sound on each petal tap
    tickSound: true,        // v3.6: a sound + small emoji when you tick (softer sound when you untick)
    fallSpeed: 'slow',      // v3.5: 'slow' | 'normal' | 'fast' falling petals
    onlineQuotes: true,     // v2.8: fetch fresh quotes when online (kept on this device for offline)
    splash: true,           // v2.7: animated welcome when the app opens
    ninjaRain: true,        // v3.4: code rain behind the Cyber Ninja theme
    ninjaSound: false,      // v3.5: background hacker sound in the Cyber Ninja theme (off until you turn it on)
    ninjaSoundVol: 40,      // v3.5: its volume, 0-100
    // botVoice: 'beep',    // v2.3: 'beep' | 'speak' (phone voice) | 'off'
    botVoice: 'speak',      // v3.3: Buddy reads its text aloud by default
    botVoiceV: 0,           // v3.3: one-time switch of the old 'beep' default to 'speak' (2 = done)
    greetStyle: 'compact',  // v2.3: greeting on Today: 'off' | 'compact' (one line) | 'full' (card)
    runTracker: true,       // v2.2: Running card on Today
    runItemId: '',          // v2.2: id of the Running number item
    runAutoLock: false,     // v2.6: lock touch as soon as a GPS run starts
    runLockSound: true,     // v2.6: soft pop + vibration when the locked screen is touched
    stepMode: 'normal',     // v2.9: 'normal' (counts easily) or 'strict' (stricter rhythm + GPS cap)
    strideCm: 100,          // v2.5: step length, used to estimate steps when the phone has no motion sensor    // v2.1: 'hinglish' or 'english' — language of greetings and motivation (coach.js)
    motto: 'Discipline + Consistency = Transformation',
    startDate: '',          // set to the first day the app is used
    weekStart: 1,           // 0 = Sunday, 1 = Monday
    dayStartHour: 0,        // a "day" begins at this hour (0-6) for late sleepers
    goalPercent: 80,        // a day counts toward the streak at or above this %
    accent: '#2370cd',
    fontScale: 100,         // percent
    reminderMinutes: 5,
    pushKey: '',            // v3.2: public push key (made in Settings; the private half goes into a GitHub secret)
    // pushLead: 5,         // v3.2: send pushes this many minutes earlier (GitHub's timer runs late)
    pushExtra: 0,           // v3.3: extra minutes early for push only (on top of reminderMinutes); 0 = same as the alert time     // calendar (.ics) alarm, minutes before
    autoLockMinutes: 5,     // PIN lock after the app is hidden this long (0 = every time)
    highlightCurrent: true, // highlight the section whose time is now
    timeFormat: '12h',      // '12h' (4:00 AM) or '24h' (04:00)
    haptics: true,          // v1.6: short vibration on tick (Android; iPhone ignores it)
    undoToast: true,        // v1.6: "Undo" message after each tick
    backupReminderDays: 7,  // v1.6: remind to save a backup file every N days when GitHub sync is off (0 = never)
    weekendDays: [0, 6],    // v1.7: days that use "weekend time" (0 = Sunday … 6 = Saturday)
    measures: [             // v1.7: body tracker (Stats) — edit in Settings → Body tracker
      { id: 'm_weight', name: 'Weight', unit: 'kg' },
      { id: 'm_waist', name: 'Waist', unit: 'cm' },
      { id: 'm_chest', name: 'Chest', unit: 'cm' },
      { id: 'm_arms', name: 'Arms', unit: 'cm' },
    ],
    celebrate: true,        // v1.8: confetti when a day reaches 100%
    celebrateStep: 25,      // v2.0: also celebrate every N% (25 → 25, 50, 75, 100%); 0 = only at 100%
    celebrateStyle: 'random', // v2.0: 'random' or one of CONFIG.CELEBRATIONS keys
    tickerSeconds: 3,       // v1.5: Now strip/card shows the next pending task every N seconds (0 = off)
    updatedAt: 0,
  };

  // Default routine, taken from the user's DAILY ROUTINE sheet (Feb-26).
  // type: 'check' (tick) or 'count' (number with target). freq: 'daily' | 'weekly' | 'days'.
  const I = (id, text, time, extra) =>
    Object.assign({ id, text, time: time || '', type: 'check', target: 1, unit: '', step: 1,
      freq: 'daily', days: [], active: true, since: '' }, extra || {});

  DR.DEFAULT_ROUTINE = {
    updatedAt: 0,
    sections: [
      { id: 's-morning', name: 'Morning Routine', time: '04:00', icon: '🌅', items: [
        I('i-wake', 'Wake up (apply aloe vera gel on face)', '04:00'),
        I('i-mandir', 'Mandir', '04:30'),
        I('i-water-lemon', '2 glasses warm water with lemon + honey', '05:00'),
      ] },
      { id: 's-exercise', name: 'Exercise', time: '05:15', icon: '💪', items: [
        I('i-yoga', '1 hr yoga & breathing'),
        I('i-cardio', '20 mins cardio (running, skipping, HIIT)'),
        I('i-strength', '30 mins strength training (push-ups / squats / planks / dumbbells)'),
      ] },
      { id: 's-breakfast', name: 'Breakfast + Newspaper', time: '07:30', icon: '🍳', items: [
        I('i-eggs', '4–5 eggs / paneer'),
        I('i-roti', '1 roti / oats / daliya / poha + fruits'),
        I('i-nuts', '5 almonds + 2 walnuts + 1 tsp chia seeds'),
        I('i-milk-am', '1 glass warm turmeric milk'),
        I('i-news', 'Newspaper'),
      ] },
      { id: 's-work', name: 'Start Work', time: '08:00', icon: '💼', items: [
        I('i-work', 'Start work', '08:00'),
      ] },
      { id: 's-snack', name: 'Snack', time: '10:00', icon: '🍊', items: [
        I('i-fruit', '1 seasonal fruit'),
        I('i-tea', 'Green tea / lemon water'),
      ] },
      { id: 's-lunch', name: 'Lunch', time: '13:00', icon: '🍛', items: [
        I('i-rotis', '2 rotis (multigrain / brown)'),
        I('i-dal', '1 bowl dal + 1 sabzi (green leafy preferred)'),
        I('i-salad', 'Salad (carrot, cucumber, beetroot, tomato, lemon)'),
        I('i-curd', '1 bowl curd (good skin bacteria, protein)'),
      ] },
      { id: 's-evening', name: 'Evening Snack', time: '16:00', icon: '🥥', items: [
        I('i-chana', 'Roasted chana / makhana / sprouts'),
        I('i-coconut', 'Coconut water (hydrates skin, natural glow)'),
      ] },
      { id: 's-dinner', name: 'Dinner', time: '19:30', icon: '🥗', items: [
        I('i-dinner', 'Light dinner: 1 bowl soup + salad + boiled sabzi / grilled paneer / chicken / fish (if non-veg)'),
        I('i-norice', 'Avoid rice at night'),
      ] },
      { id: 's-night', name: 'Night Routine', time: '', icon: '🌙', items: [
        I('i-facepack', 'Face pack + hair oiling'),
        I('i-milk-pm', 'Warm milk with turmeric (before bed)', '21:30'),
        I('i-reading', 'Reading books', '22:00'),
        I('i-sleep', 'Sleep', '23:00'),
      ] },
      { id: 's-rules', name: 'Lifestyle Rules (Glow + Strength)', time: '', icon: '✅', items: [
        I('i-nojunk', 'No sugar / no junk food / no outside food'),
        I('i-water', 'Drink 3-4 litres water daily (clear skin)', '', { type: 'count', target: 3, unit: 'L', step: 0.5 }),
        I('i-sun', '10 mins daily sunlight (Vitamin D > skin + muscles)'),
        I('i-weekly-face', 'Weekly face care: multani mitti + rose water face pack', '', { freq: 'weekly' }),
      ] },
    ],
  };
})(typeof self !== 'undefined' ? self : this);
