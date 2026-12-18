/* coach.js — v2.1: the "human" layer. Name, time-based greetings, progress-aware lines, thought of the day,
   birthday, mood emoji. All wording lives in MSG below (Hinglish + English); the language is chosen in Settings → Profile.
   {name}, {goal}, {n}, {pct}, {title} are filled in by t(). */
(function () {
  const DR = window.DR;

  const MSG = {
    hinglish: {
      // greet: { ..., night: 'Good night' },  (v2.1: sounds like goodbye when the app is opened at night)
      greet: { morning: 'Good morning', afternoon: 'Good afternoon', evening: 'Good evening', night: 'Raat ka check-in' }, // v2.9
      greetSub: {
        morning: ['Aaj ka din aapka hai ✨', 'Nayi subah, naya mauka 🌅', 'Chalo aaj bhi jeet-te hain 💪'],
        afternoon: ['Din aadha gaya, josh poora rakho ⚡', 'Lunch ke baad bhi lage raho 🍱', 'Abhi bhi bahut time hai 🙌'],
        evening: ['Shaam ho gayi, din ko achha khatam karo 🌇', 'Thoda aur, phir aaram 😌', 'Aaj ka hisaab poora karte hain ✅'],
        night: ['Aaram karo, kal phir milte hain 🌙', 'Achhi neend bhi routine ka hissa hai 😴', 'Kal ke liye ready? 🌟'],
      },
      coach: {
        rest: ['Aaram bhi zaroori hai, {name} 😴 Kal phir shuru karenge.'],
        zero: ['Chalo {name}, pehla tick lagao — shuruaat sabse zaroori hai 💪', '{name}, ek chhota kadam abhi uthao 🚀', 'Aaj ka pehla kaam kaunsa hoga, {name}? 🙂'],
        low: ['Achhi shuruaat, {name}! Lage raho 🚀', 'Badhiya chal raha hai, {name} 👍', 'Ek-ek karke sab ho jaayega 🙌'],
        mid: ['Aadhe se zyada ho gaya, {name} 🔥', 'Wah {name}! Raftaar banaye rakho ⚡', 'Aaj ka din strong ja raha hai 💪'],
        high: ['Goal ke bilkul paas ho, {name}! Bas thoda aur 🏁', '{name}, finish line dikh rahi hai 🏆', 'Thoda sa aur, phir perfect day 🌟'],
        full: ['Perfect day, {name}! 🏆 Aap pe garv hai.', '100%! {name}, aaj aapne kamaal kar diya 🤩', 'Sab kuch done, {name} 🎉 Aisa hi roz!'],
        streak: ['🔥 {n} din ki streak — todna mat, {name}!', '🔥 {n} din lagaataar! Kamaal ka discipline.'],
        goal: ['Yaad rakho: {goal} 🎯', 'Har tick aapko "{goal}" ke kareeb le jaata hai 🎯'],
        future: ['Ye din abhi aaya nahi hai, {name} 🙂'],
        past: ['Pichhla din — kuch tick karna bhool gaye ho to abhi kar lo ✍️'],
      },
      cheer: {
        step: ['{pct}% ho gaya, {name}! 👏', 'Shabash {name}! {pct}% done 💪', '{pct}%! Aise hi chalte raho, {name} 🚀', 'Wah {name}, {pct}% complete 🌟'],
        full: ['Congratulations {name}! 🎉', 'Perfect day, {name}! 🏆', '{name}, aaj 100%! 🤩', 'Kamaal kar diya, {name}! 🌟', 'Shabash {name}! Sab done 🎊'],
        extra: ['Extra mile, {name}! 🔥', '{name}, aap to rukte hi nahi! 🚀', 'Bonus round! Wah {name} ⚡', 'Limit se aage, {name}! 💪'],
        birthday: ['Happy Birthday, {name}! 🎂🎉'],
      },
      // v3.4: Cyber Ninja theme — mission-style lines
      ninja: {
        cheer: {
          step: ['Level {pct}% unlocked 🔓 Keep hacking, {name}!', 'Progress {pct}% ✓ System stable, {name} 💚', '> {pct}% loaded… mission chalu hai, {name} ⚡', 'Firewall {pct}% paar! Aage badho {name} 🥷'],
          full: ['ACCESS GRANTED ✓ {name}, aaj ka mission complete 🥷', '100% compiled, zero errors — wah {name}! 💚', 'Mission accomplished, Agent {name} 🎯', 'System upgrade complete: {name} v100% 🚀'],
          extra: ['Overclock mode ON, {name}! ⚡', 'Bonus level hacked, {name} 🔓', 'Extra XP mil gaya, {name}! 💾'],
        },
        lines: ['> scanning routine… sab theek hai, {name} ✓', 'Agent {name}, agla target ready hai 🎯', 'Discipline.exe chal raha hai 💚', 'Ek task = ek line of code. Likhte raho, {name} ⌨️', 'Ninja rule #1: consistency kabhi crash nahi hoti 🥷', '> git commit -m "aaj bhi strong" 💪', 'Focus mode loaded… distractions blocked 🛡️'],
        boot: ['> booting {title}…', '> loading routine.db ✓', '> access granted — welcome, {name} 🥷'],
      },
      // v2.8: Buddy builds lines from these parts — 10 × 12 × 10 = 1,200 combinations
      mix: {
        open: ['{name},', 'Suno {name},', 'Arre {name},', 'Dekho {name},', 'Chalo {name},', 'Yaad rakho {name},', 'Sach kahoon {name}?', 'Ek baat bolun, {name}?', 'Hey {name}!', 'Pata hai {name}?'],
        mid: ['har chhota kadam bada fark laata hai', 'aaj ka effort kal ki taakat hai', 'consistency hi asli superpower hai', 'tum soch se zyada strong ho', 'thoda thoda roz, bahut kuch saal bhar mein', 'discipline aaj, aazadi kal', 'shuruaat hi aadhi jeet hai', 'body sab yaad rakhti hai — achhe kaam bhi', 'aaj ka 1% sudhaar bhi kaafi hai', 'perfect nahi, bas lagatar raho', 'paani, neend aur mehnat — yahi magic hai', 'tumhara future self tumhe thank you bolega'],
        end: ['💪', '🔥', '🌟', '🚀', '✨', '🙌', '🌈', '💙', '🏆', '👟'],
      },
      thoughts: [
        'Roz thoda-thoda, saal mein bahut zyada 📈',
        'Motivation shuru karta hai, aadat aage le jaati hai 🔁',
        'Perfect nahi, consistent bano 🎯',
        'Aaj ka kaam aaj — kal ka bojh halka 🪶',
        'Chhoti jeet bhi jeet hoti hai 🏅',
        'Jo aap roz karte ho, wahi aap bante ho 🌱',
        'Thakan ho to rukna, haar mat maanna 🧗',
        'Discipline = khud se kiya hua vaada 🤝',
        'Ek din ka miss chalega, do din ka nahi ✋',
        'Aapka future aapki aaj ki aadaton mein hai 🔮',
        'Paani, neend, mehnat — teeno zaroori 💧😴💪',
        'Shuru karna hi aadha kaam hai 🚪',
        'Sabse achha investment: apni health 💚',
        'Mushkil din bhi aapko strong banate hain 🪨',
        'Aaj ka 1% sudhaar, kal ka bada fark 📊',
      ],
      run: { title: ['Chalo {name}, daudo! 🏃', 'Run time, {name} 🔥', 'Kadam badhao, {name} 👟'], saved: ['{dist} — shabash {name}! 🏃🔥', 'Wah {name}! {dist} ho gaye 👟', '{dist} done, {name} 💪'], // v2.5: {dist} = '350 m' or '1.25 km' (was '{km} km')
        inProgress: 'Run chal raha hai… 🔴', /* v2.5 was '🏃 Run chal raha hai' */ manual: 'Kitne km daude?' },
      notify: '{name}, {title}',
      report: '📊 {name}, last week: {pct}% average',
      backup: '💾 {name}, backup ka time',
      birthday: 'Happy Birthday, {name}! 🎂 Aaj apne liye kuch khaas karo.',
      welcome: 'Namaste {name}! 🙏 Chalo shuru karte hain.',
      pictureTitle: "{name} ki progress",
      // v2.5: every app message, in a friendly human voice. {vars} are filled in; an array = one picked at random.
      say: {
        fallClear: '⏩ Hatao', 
        pushNoSupport: 'Ye browser push notification support nahi karta. iPhone par pehle app ko Home Screen par add karo (iOS 16.4+).',
        pushNoKey: 'Pehle "🔑 Make push keys" dabao', pushNoSync: 'Pehle GitHub sync on karo (Settings → Sync) — push ki list wahi save hoti hai 🔄',
        pushDenied: 'Notification ki permission nahi mili. Browser/app settings mein Notifications allow karo 🔔',
        pushOn: '🔔 Push on! App band ho tab bhi reminder aayega (GitHub set-up poora hona chahiye)', pushOff: 'Push band kar diya 🔕',
        pushSaved: '📤 Reminder list GitHub par update ho gayi ✓', pushFail: 'Push update nahi hua: {err}', pushCopied: 'Copy ho gaya 📋',
        pushKeyMade: '🔑 Nayi keys ban gayi — private key abhi GitHub secret mein daal do',
        tick: ['✓ {item} — badhiya! 👏', '✓ {item} — ho gaya, {name}! 💪', '✓ {item} — ek aur done 🔥', '✓ {item} — wah! 🌟'],
        untick: ['↩️ {item} — koi baat nahi, baad mein kar lena 🙂', '↩️ {item} hata diya'],
        count: ['{item}: {v} {unit} — chalte raho! 💧', '{item}: {v} {unit} 👍', '{item}: {v} {unit} — badhiya {name}!'],
        markedDone: ['✓ {items} — notification se hi done, smart! 😎', '✓ Ho gaya: {items} 🙌'],
        demoOn: '🎬 Demo chalu — yeh sample data hai, aapka asli data safe hai 🔒', demoOff: '👋 Demo band — aapka apna data wapas aa gaya',
        backupSaved: ['💾 Backup Downloads mein save ho gaya — ab tension free! 😌', '💾 Backup ready, {name} — data ekdum safe 🔒'],
        backupShared: ['📤 Backup bhej diya — shabash, {name}! 🔒', '📤 Backup share ho gaya 👍'],
        pictureSaved: ['🖼️ Picture Downloads mein save ho gayi — dikhao sabko! 🎉', '🖼️ Picture ready, {name} — share karo aur inspire karo ✨'],
        backAgain: '👋 App band karni hai? Ek baar aur Back dabao',
        saveFail: '😟 Is device par save nahi ho paaya ({err}). Abhi ek backup download kar lo, please.',
        syncOff: '🔌 Sync abhi set nahi hai — Settings → Sync mein 2 minute ka kaam hai',
        synced: ['☁️ GitHub ke saath sync ho gaya ✓', '☁️ Sab sync ho gaya, {name} 👍'], syncFail: '😕 Sync nahi ho paaya ({err}). Thodi der mein phir try karenge.',
        nameEmpty: '🙂 Naam khaali nahi chhod sakte — aapko naam se hi bulaunga!',
        colourReset: '🎨 Colour wapas default — fresh look!', textReset: '🔤 Text size wapas normal',
        sectionCopied: '📋 Section copy ho gaya — ab upar uske din chuno',
        noTimes: '⏰ Pehle sections ya items mein time daalo, phir reminder banenge', remindersMade: '⏰ {n} reminders taiyaar — ab kuch nahi bhoologe! 😉',
        notifOn: '🔔 Notifications on — main time par yaad dila dunga!', pinBad: '🔢 PIN 4 se 8 digits ka hona chahiye', pinSaved: '🔐 PIN save ho gaya — app ab safe hai',
        fileBig: '📦 File bahut badi hai — sahi backup file chuno', restored: '♻️ Backup wapas aa gaya — welcome back, {name}! 🎉', importFail: '😕 Backup nahi khul paaya ({err}). Sahi file hai na?',
        done: '✓ Ho gaya', measures: ['📏 Measurements save — progress dikh rahi hai, {name}! 💪', '📏 Save ho gaya — har number ek kadam aage 👣'],
        runShort: ['🏃 Abhi sirf {m} m hua, {name} — thoda aur! {min} m ke baad save hoga 💪', '👟 {m} m — achhi shuruaat! Bas thoda aur daudo, phir save karenge 🔥', '😄 Itni jaldi? {m} m hi hua hai — chalo {left} m aur! 🚀'],
        runDiscard: '🗑️ Run hata diya — koi baat nahi, agli baar pakka! 💪',
        runNoGps: '📵 Is browser mein GPS nahi hai — "+ km" se haath se daal do 🙂', runHttps: '🔒 GPS ke liye app ko uske https link se kholo',
        runDenied: '📍 Location ki permission nahi mili — browser settings mein is site ko allow karo', runNoSignal: '📡 GPS signal nahi mil raha — khule mein jao aur Location on karo', runWaiting: '📡 GPS dhoondh raha hoon…',
        runItemAdded: '🏃 "{text}" item {sec} mein add ho gaya (target {target} km — Routine mein badal sakte ho)',
        runStill: ['🏃 Run abhi bhi chal raha hai — wapas jaane ke liye "Back to run" dabao', '👟 Run chalu hai, {name} — "Back to run" se screen wapas'],
        runMilestone: ['🎉 {km} km poore, {name}! Kya baat hai! 🔥', '🏅 {km} km! Aise hi chalte raho 💪', '🚀 {km} km cross — tum rukne wale nahi ho!'],
        runKeep: 'Yeh screen khuli rakho — phone lock karoge to GPS ruk sakta hai 🙂',
        stepsOff: '👣 Steps ke liye motion sensor nahi mila — distance se andaza dikhayenge',
        installTitle: 'Daily Routine app install karo', installText: 'Ek tap mein home screen par — full screen, offline aur fast 🚀', installBtn: '📲 Install',
        installIos: 'Safari mein Share ⬆️ dabao, phir "Add to Home Screen" ➕', installLater: 'Baad mein',
        installedTitle: 'App pehle se install hai ✅', installedText: 'Home screen par Daily Routine icon se kholo — wahan full app milega. Chrome ⋮ menu mein "Open in Daily Routine" bhi hota hai (browser khud app nahi khol sakta)', // v3.1 (was: ...wahan full app milega)
        // installDone: '🎉 App install ho gaya — ab home screen se kholo!',  (v3.0: Android shows this while it is still installing)
        installDone: '📲 Install ho raha hai… 1-2 second mein home screen par Daily Routine icon aa jayega, wahan se kholo 🙌',
        voiceTest: 'Namaste! Main Buddy hoon, aapka routine dost 🤖', botHome: 'Wapas apni jagah 🏠',
        weekDone: '✓ Is hafte ho gaya · {day}', // v2.9: weekly item done on another day
        quotesOk: '💬 {n} quotes aa gaye — ab Buddy roz kuch naya bolega!', quotesFail: '📡 Abhi quotes nahi aa paaye — internet check karo, baad mein try karenge',
        blockDone: '🎉 {sec} poora ho gaya — shabash, {name}!', // v2.6: Now card when the current block is finished
        // v2.6: touch lock on the run screen
        lockTitle: ['🔒 Touch lock on — bindaas daudo, {name}!', '🔒 Screen lock hai — ab sirf daudna hai 🏃', '🔒 Locked! GPS aur steps chal rahe hain 👟'],
        lockTap: ['Arre, lock hai 😄 — daudte raho!', 'Haha, gudgudi hui 😆', 'Main yahin hoon, tum daudo 💪', 'Touch se kuch nahi hoga 😎 — kadam badhao!', 'Pocket mein daal do, main sambhal lunga 🙌', 'Boop! 🎵', 'Wah, kya speed hai! 🔥'],
        lockBack: '🔙 Back abhi band hai — unlock karne ke liye 🔒 dabake rakho',
        lockHint: '🔒 ko {s} second dabake rakho to unlock',
        unlocked: ['🔓 Unlock ho gaya — shabash, {name}!', '🔓 Touch wapas on 👍'],
        pinTip: 'Tip: Home/Recent button bhi rokne hain? Android: Settings → Security → App pinning. iPhone: Guided Access.',
      },
    },
    english: {
      // greet: { ..., night: 'Good night' },  (v2.1)
      greet: { morning: 'Good morning', afternoon: 'Good afternoon', evening: 'Good evening', night: 'Late night check-in' }, // v2.9
      greetSub: {
        morning: ['Today is yours ✨', 'New morning, new chance 🌅', "Let's win today too 💪"],
        afternoon: ['Half the day done — keep the energy ⚡', 'Keep going after lunch 🍱', 'Plenty of time left 🙌'],
        evening: ['Evening — finish the day strong 🌇', 'A little more, then rest 😌', "Let's close today's list ✅"],
        night: ['Rest well, see you tomorrow 🌙', 'Good sleep is part of the routine 😴', 'Ready for tomorrow? 🌟'],
      },
      coach: {
        rest: ['Rest matters too, {name} 😴 Back at it tomorrow.'],
        zero: ["Come on {name}, tick the first one — starting is what counts 💪", '{name}, take one small step now 🚀', "What's first today, {name}? 🙂"],
        low: ['Good start, {name}! Keep going 🚀', "You're doing well, {name} 👍", 'One by one, it all gets done 🙌'],
        mid: ['More than half done, {name} 🔥', 'Nice pace, {name}! Keep it up ⚡', "Today's going strong 💪"],
        high: ["You're close to your goal, {name}! Just a bit more 🏁", '{name}, the finish line is in sight 🏆', 'A little more and it’s a perfect day 🌟'],
        full: ['Perfect day, {name}! 🏆 Proud of you.', '100%! {name}, you nailed it today 🤩', 'All done, {name} 🎉 Same again tomorrow!'],
        streak: ["🔥 {n}-day streak — don't break it, {name}!", '🔥 {n} days in a row! Great discipline.'],
        goal: ['Remember: {goal} 🎯', 'Every tick brings you closer to "{goal}" 🎯'],
        future: ["This day hasn't come yet, {name} 🙂"],
        past: ['A past day — tick anything you forgot ✍️'],
      },
      cheer: {
        step: ['{pct}% done, {name}! 👏', 'Great job {name}! {pct}% done 💪', '{pct}%! Keep going, {name} 🚀', 'Nice, {name} — {pct}% complete 🌟'],
        full: ['Congratulations {name}! 🎉', 'Perfect day, {name}! 🏆', '{name}, 100% today! 🤩', 'You did it, {name}! 🌟', 'Well done {name}! All done 🎊'],
        extra: ['Extra mile, {name}! 🔥', "{name}, you don't stop! 🚀", 'Bonus round! Wow {name} ⚡', 'Beyond the limit, {name}! 💪'],
        birthday: ['Happy Birthday, {name}! 🎂🎉'],
      },
      // v3.4: Cyber Ninja theme — mission-style lines
      ninja: {
        cheer: {
          step: ['Level {pct}% unlocked 🔓 Keep hacking, {name}!', 'Progress {pct}% ✓ System stable, {name} 💚', '> {pct}% loaded… mission running, {name} ⚡', 'Firewall {pct}% breached! Keep going {name} 🥷'],
          full: ['ACCESS GRANTED ✓ {name}, today\'s mission complete 🥷', '100% compiled, zero errors — nice, {name}! 💚', 'Mission accomplished, Agent {name} 🎯', 'System upgrade complete: {name} v100% 🚀'],
          extra: ['Overclock mode ON, {name}! ⚡', 'Bonus level hacked, {name} 🔓', 'Extra XP earned, {name}! 💾'],
        },
        lines: ['> scanning routine… all good, {name} ✓', 'Agent {name}, next target is ready 🎯', 'Discipline.exe is running 💚', 'One task = one line of code. Keep writing, {name} ⌨️', 'Ninja rule #1: consistency never crashes 🥷', '> git commit -m "strong again today" 💪', 'Focus mode loaded… distractions blocked 🛡️'],
        boot: ['> booting {title}…', '> loading routine.db ✓', '> access granted — welcome, {name} 🥷'],
      },
      // v2.8: Buddy builds lines from these parts — 10 × 12 × 10 = 1,200 combinations
      mix: {
        open: ['{name},', 'Listen {name},', 'Hey {name},', 'Look {name},', "Come on {name},", 'Remember {name},', 'Truth is, {name},', 'Quick one, {name}:', 'Psst {name}!', 'You know what, {name}?'],
        mid: ['small steps make a big difference', "today's effort is tomorrow's strength", 'consistency is the real superpower', "you're stronger than you think", 'a little every day adds up to a lot', 'discipline today, freedom tomorrow', 'starting is half the win', 'your body remembers every good choice', 'even 1% better today is enough', "not perfect, just steady", 'water, sleep and effort — that is the magic', 'future you will say thank you'],
        end: ['💪', '🔥', '🌟', '🚀', '✨', '🙌', '🌈', '💙', '🏆', '👟'],
      },
      thoughts: [
        'A little every day adds up to a lot 📈',
        'Motivation starts it, habit keeps it going 🔁',
        "Don't be perfect, be consistent 🎯",
        "Do today's work today — tomorrow feels lighter 🪶",
        'Small wins are still wins 🏅',
        'You become what you do every day 🌱',
        'Rest when tired, never quit 🧗',
        'Discipline is a promise to yourself 🤝',
        'Missing one day is fine, two is a pattern ✋',
        'Your future is hidden in your daily habits 🔮',
        'Water, sleep, effort — all three matter 💧😴💪',
        'Starting is half the work 🚪',
        'Your best investment: your health 💚',
        'Hard days make you stronger 🪨',
        "1% better today, a big difference tomorrow 📊",
      ],
      run: { title: ["Let's go, {name}! 🏃", 'Run time, {name} 🔥', 'One step at a time, {name} 👟'], saved: ['{dist} — great run, {name}! 🏃🔥', 'Nice, {name}! {dist} done 👟', '{dist}, {name} 💪'], // v2.5: {dist} (was '{km} km')
        inProgress: 'Run in progress… 🔴', /* v2.5 was '🏃 Run in progress' */ manual: 'How many km did you run?' },
      notify: '{name}, {title}',
      report: '📊 {name}, last week: {pct}% average',
      backup: '💾 {name}, time for a backup',
      birthday: 'Happy Birthday, {name}! 🎂 Do something special for yourself today.',
      welcome: "Welcome {name}! 🙏 Let's begin.",
      pictureTitle: "{name}'s progress",
      // v2.5: every app message, in a friendly human voice.
      say: {
        fallClear: '⏩ Clear', 
        pushNoSupport: 'This browser does not support push notifications. On iPhone, add the app to the Home Screen first (iOS 16.4+).',
        pushNoKey: 'Tap "Make push keys" first 🔑', pushNoSync: 'Turn on GitHub sync first (Settings → Sync) — the push list is saved there 🔄',
        pushDenied: 'Notification permission was not given. Allow notifications in the browser/app settings 🔔',
        pushOn: '🔔 Push is on! Reminders come even when the app is closed (finish the GitHub set-up)', pushOff: 'Push turned off 🔕',
        pushSaved: '📤 Reminder list updated on GitHub ✓', pushFail: 'Push update failed: {err}', pushCopied: 'Copied 📋',
        pushKeyMade: '🔑 New keys made — put the private key into the GitHub secret now',
        tick: ['✓ {item} — nice! 👏', '✓ {item} — done, {name}! 💪', '✓ {item} — one more down 🔥', '✓ {item} — great! 🌟'],
        untick: ["↩️ {item} — no worries, do it later 🙂", '↩️ {item} unticked'],
        count: ['{item}: {v} {unit} — keep going! 💧', '{item}: {v} {unit} 👍', '{item}: {v} {unit} — nice, {name}!'],
        markedDone: ['✓ {items} — done right from the notification, smart! 😎', '✓ Done: {items} 🙌'],
        demoOn: '🎬 Demo on — this is sample data, your real data is safe 🔒', demoOff: '👋 Demo closed — your own data is back',
        backupSaved: ['💾 Backup saved to Downloads — worry-free now! 😌', '💾 Backup ready, {name} — your data is safe 🔒'],
        backupShared: ['📤 Backup sent — well done, {name}! 🔒', '📤 Backup shared 👍'],
        pictureSaved: ['🖼️ Picture saved to Downloads — show it off! 🎉', '🖼️ Picture ready, {name} — share it and inspire someone ✨'],
        backAgain: '👋 Leaving? Press Back once more',
        saveFail: '😟 Could not save on this device ({err}). Please download a backup now.',
        syncOff: '🔌 Sync is not set up yet — Settings → Sync takes 2 minutes',
        synced: ['☁️ Synced with GitHub ✓', '☁️ All synced, {name} 👍'], syncFail: "😕 Sync failed ({err}). We'll try again soon.",
        nameEmpty: "🙂 Name can't be empty — I like calling you by your name!",
        colourReset: '🎨 Colour back to default — fresh look!', textReset: '🔤 Text size back to normal',
        sectionCopied: '📋 Section copied — now pick its days above',
        noTimes: '⏰ Add times to sections or items first, then reminders can be made', remindersMade: "⏰ {n} reminders ready — you won't forget a thing! 😉",
        notifOn: "🔔 Notifications on — I'll remind you on time!", pinBad: '🔢 The PIN needs 4 to 8 digits', pinSaved: '🔐 PIN saved — the app is locked down',
        fileBig: '📦 That file is too big — choose the backup file', restored: '♻️ Backup restored — welcome back, {name}! 🎉', importFail: '😕 Could not open the backup ({err}). Is it the right file?',
        done: '✓ Done', measures: ['📏 Measurements saved — progress is showing, {name}! 💪', '📏 Saved — every number is a step forward 👣'],
        runShort: ['🏃 Only {m} m so far, {name} — a bit more! It saves after {min} m 💪', '👟 {m} m — great start! Keep going a little, then we save 🔥', '😄 Already? Just {m} m — {left} m more! 🚀'],
        runDiscard: '🗑️ Run discarded — no worries, next time for sure! 💪',
        runNoGps: '📵 This browser has no GPS — add your run with "+ km" 🙂', runHttps: '🔒 GPS needs the app opened from its https link',
        runDenied: '📍 Location permission denied — allow this site in browser settings', runNoSignal: '📡 No GPS signal — go outside and turn on Location', runWaiting: '📡 Looking for GPS…',
        runItemAdded: '🏃 "{text}" added to {sec} (target {target} km — change it in Routine)',
        runStill: ['🏃 Your run is still going — tap "Back to run" to see it', '👟 Run in progress, {name} — "Back to run" brings it back'],
        runMilestone: ['🎉 {km} km done, {name}! Amazing! 🔥', '🏅 {km} km! Keep it up 💪', "🚀 {km} km — you're unstoppable!"],
        runKeep: 'Keep this screen open — the phone may pause GPS if you lock it 🙂',
        stepsOff: '👣 No motion sensor for steps — showing an estimate from distance',
        installTitle: 'Install the Daily Routine app', installText: 'One tap to your home screen — full screen, offline and fast 🚀', installBtn: '📲 Install',
        installIos: 'In Safari tap Share ⬆️, then "Add to Home Screen" ➕', installLater: 'Later',
        installedTitle: 'App already installed ✅', installedText: 'Open it from the Daily Routine icon on your home screen for the full app. Chrome\'s ⋮ menu also has "Open in Daily Routine" (a browser tab cannot open the app by itself)', // v3.1
        // installDone: '🎉 App installed — open it from your home screen!',  (v3.0: Android shows this while it is still installing)
        installDone: '📲 Installing… the Daily Routine icon will be on your home screen in a moment, open it from there 🙌',
        voiceTest: 'Hi! I am Buddy, your routine friend 🤖', botHome: 'Back in my spot 🏠',
        weekDone: '✓ Done this week · {day}', // v2.9
        quotesOk: '💬 {n} quotes saved — Buddy has something new every day!', quotesFail: "📡 Couldn't get quotes right now — check the internet, we'll try later",
        blockDone: '🎉 {sec} all done — well done, {name}!', // v2.6
        // v2.6: touch lock on the run screen
        lockTitle: ['🔒 Touch lock on — run freely, {name}!', '🔒 Screen locked — just run now 🏃', '🔒 Locked! GPS and steps keep going 👟'],
        lockTap: ["Hey, it's locked 😄 — keep running!", 'Haha, that tickles 😆', "I've got this, you run 💪", 'Taps do nothing now 😎 — keep moving!', "Pop it in your pocket, I'll handle it 🙌", 'Boop! 🎵', 'Look at you go! 🔥'],
        lockBack: '🔙 Back is off for now — hold 🔒 to unlock',
        lockHint: 'Hold 🔒 for {s} seconds to unlock',
        unlocked: ['🔓 Unlocked — great job, {name}!', '🔓 Touch is back 👍'],
        pinTip: 'Tip: want Home/Recents blocked too? Android: Settings → Security → App pinning. iPhone: Guided Access.',
      },
    },
  };
  const GREET_EMOJI = { morning: ['☀️', '🌅', '🌤️'], afternoon: ['🌞', '⚡', '🌻'], evening: ['🌇', '🌆', '✨'], night: ['🌙', '⭐', '😴'] };
  const MOOD = [[0, '😴'], [1, '🙂'], [25, '😊'], [50, '😄'], [75, '😁'], [100, '🤩']];

  const S = () => DR.store.S();
  const P = () => S().profile || {};
  const lang = () => (MSG[S().msgLang] ? S().msgLang : 'hinglish');
  const M = () => MSG[lang()];
  const name = () => (P().name || '').trim();
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  // Same pick for the whole day (so the screen does not change on every redraw).
  const dayPick = (a, salt) => { const k = DR.store.today() + (salt || ''); let x = 0; for (const c of k) x = (x * 31 + c.charCodeAt(0)) >>> 0; return a[x % a.length]; };
  function fill(s, v) {
    v = Object.assign({ name: name() || '🙂', goal: P().goal || '' }, v);
    return String(s).replace(/\{(\w+)\}/g, (_, k) => (v[k] ?? '')).replace(/\s+([,!])/g, '$1').trim();
  }
  const t = (key, v) => { const x = key.split('.').reduce((o, k) => (o ? o[k] : null), M()); return fill(Array.isArray(x) ? pick(x) : x || '', v); };

  function part() { // time of day, hours from CONFIG.GREET_HOURS
    const h = new Date().getHours(), G = DR.CONFIG.GREET_HOURS;
    return h >= G.morning && h < G.afternoon ? 'morning' : h >= G.afternoon && h < G.evening ? 'afternoon' : h >= G.evening && h < G.night ? 'evening' : 'night';
  }
  function isBirthday() { const b = P().birthday; return !!b && b.slice(5) === DR.store.today().slice(5); }
  function greeting() {
    const p = part();
    if (isBirthday()) return { emoji: '🎂', title: fill(M().birthday), sub: dayPick(M().greetSub[p], 'g') };
    return { emoji: dayPick(GREET_EMOJI[p], 'e'), title: `${M().greet[p]}, ${name() || '🙂'}`, sub: dayPick(M().greetSub[p], 'g') };
  }
  function coachLine(k) { // progress-aware line for the day being viewed
    const st = DR.store, sc = st.dayScore(k), t0 = st.today(), C = M().coach;
    if (k > t0) return fill(dayPick(C.future));
    if (sc.rest) return fill(dayPick(C.rest));
    const band = sc.pct >= 100 ? 'full' : sc.pct >= st.S().goalPercent ? 'high' : sc.pct >= 50 ? 'mid' : sc.pct > 0 ? 'low' : 'zero';
    const lines = [fill(dayPick(C[band], band))];
    if (k < t0 && sc.pct < 100) lines[0] = fill(dayPick(C.past));
    const s = st.streaks().cur; if (k === t0 && s >= 3) lines.push(fill(dayPick(C.streak), { n: s }));
    if (k === t0 && P().goal) lines.push(fill(dayPick(C.goal, 'goal')));
    return lines.join(' · ');
  }
  const thought = () => dayPick(M().thoughts, 'th');
  // v2.8: a generated line; parts come from no-repeat shuffle bags when variety.js is loaded
  function mix() {
    const m = M().mix, V = DR.variety, p = (n, l) => (V ? V.bagPick('mix-' + lang() + '-' + n, l) : l[Math.floor(Math.random() * l.length)]);
    const mid = p('mid', m.mid); return fill(`${p('open', m.open)} ${mid} ${p('end', m.end)}`);
  }
  const mood = (pct) => { let e = MOOD[0][1]; for (const [m, x] of MOOD) if (pct >= m) e = x; return e; };
  const needsProfile = () => !name();

  // DR.coach = { MSG, t, fill, name, greeting, coachLine, thought, mood, isBirthday, needsProfile, lang, part };  (v2.1)
  DR.coach = { MSG, t, fill, name, greeting, coachLine, thought, mood, isBirthday, needsProfile, lang, part, mix }; // v2.8: + mix
})();
