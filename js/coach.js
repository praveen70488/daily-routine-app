/* coach.js — v2.1: the "human" layer. Name, time-based greetings, progress-aware lines, thought of the day,
   birthday, mood emoji. All wording lives in MSG below (Hinglish + English); the language is chosen in Settings → Profile.
   {name}, {goal}, {n}, {pct}, {title} are filled in by t(). */
(function () {
  const DR = window.DR;

  const MSG = {
    hinglish: {
      greet: { morning: 'Good morning', afternoon: 'Good afternoon', evening: 'Good evening', night: 'Good night' },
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
      run: { title: ['Chalo {name}, daudo! 🏃', 'Run time, {name} 🔥', 'Kadam badhao, {name} 👟'], saved: ['{km} km — shabash {name}! 🏃🔥', 'Wah {name}! {km} km ho gaye 👟', '{km} km done, {name} 💪'],
        inProgress: '🏃 Run chal raha hai', manual: 'Kitne km daude?' },
      notify: '{name}, {title}',
      report: '📊 {name}, last week: {pct}% average',
      backup: '💾 {name}, backup ka time',
      birthday: 'Happy Birthday, {name}! 🎂 Aaj apne liye kuch khaas karo.',
      welcome: 'Namaste {name}! 🙏 Chalo shuru karte hain.',
      pictureTitle: "{name} ki progress",
    },
    english: {
      greet: { morning: 'Good morning', afternoon: 'Good afternoon', evening: 'Good evening', night: 'Good night' },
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
      run: { title: ["Let's go, {name}! 🏃", 'Run time, {name} 🔥', 'One step at a time, {name} 👟'], saved: ['{km} km — great run, {name}! 🏃🔥', 'Nice, {name}! {km} km done 👟', '{km} km, {name} 💪'],
        inProgress: '🏃 Run in progress', manual: 'How many km did you run?' },
      notify: '{name}, {title}',
      report: '📊 {name}, last week: {pct}% average',
      backup: '💾 {name}, time for a backup',
      birthday: 'Happy Birthday, {name}! 🎂 Do something special for yourself today.',
      welcome: "Welcome {name}! 🙏 Let's begin.",
      pictureTitle: "{name}'s progress",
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
  const mood = (pct) => { let e = MOOD[0][1]; for (const [m, x] of MOOD) if (pct >= m) e = x; return e; };
  const needsProfile = () => !name();

  DR.coach = { MSG, t, fill, name, greeting, coachLine, thought, mood, isBirthday, needsProfile, lang, part };
})();
