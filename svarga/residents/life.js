// The residents' lives. Whole-number rules on the shared clock, no server and no saving: every browser works out the
// same city, and the days nobody watched are lived through when the next page opens. Nothing here is random: hash()
// always gives the same answer for the same resident and day. (life.js needs map.js; view.js draws what this says.)
//
// A Svarga day is 2 hours, in three shifts, so someone is always about. A resident walks to work, works, meets their
// friend, walks home and sleeps. What happens is kept: skill grows with work, friends argue and make up, and a master
// of one trade takes up another.
const RESIDENT_LIFE = (map) => {
  "use strict";
  const DAY = 7200, START = 1798502400 /* 29 Dec 2026, 00:00 UTC */, OUT = 2700, MEET = 3900, TALK = 1500;
  const JOBS = {
    "boat mechanic": ["beach", ["repaired a yacht", "changed an old propeller", "cleaned two engines"]], gardener: ["themepark", ["planted forty marigolds", "trimmed the long hedge", "watered the rose beds"]],
    barista: ["cafe", ["served coffee since dawn", "baked a tray of almond cakes", "fixed the coffee machine"]], librarian: ["library", ["sorted a shelf of star charts", "found a lost atlas", "read to six children"]],
    projectionist: ["theatre", ["cleaned the projector", "spliced an old film", "swept the front rows"]], "postal carrier": ["post", ["delivered thirty letters", "carried a heavy parcel uphill", "sorted the morning mail"]],
    "arcade technician": ["arcade", ["repaired a pinball table", "changed a broken joystick", "tested nine machines"]], weaver: ["carpet", ["finished a red carpet", "dyed some blue wool", "repaired a loom"]],
    "swimming coach": ["pool", ["taught ten beginners", "timed the morning races", "checked the water"]], "museum guide": ["finearts", ["led two tours", "hung a new painting", "dusted the old frames"]],
    baker: ["fleamarket", ["baked sixty loaves", "made honey buns", "sold out of bread by noon"]], tailor: ["shop", ["sewed a silver coat", "mended three jackets", "cut cloth for a gown"]],
    "stage singer": ["club", ["rehearsed a slow song", "wrote half a melody", "warmed up the band"]], "car designer": ["carshowcase", ["drew a new door", "tested a quiet motor", "painted a model car"]],
    teacher: ["campus", ["taught a class on stars", "marked twenty papers", "helped a shy student"]], "lamp maker": ["furniture", ["shaped nine glass lamps", "mended a cracked lantern"]],
    "clock keeper": ["cityhall", ["wound the big clock", "oiled the brass gears"]], "bank teller": ["bank", ["counted coins all morning", "opened three accounts"]],
    "stadium keeper": ["stadium", ["painted the white lines", "swept the stands"]], "ride operator": ["funpark", ["ran the big wheel", "greased the carousel"]],
    sculptor: ["largeitems", ["carved a stone horse", "moved a heavy block"]], "shop keeper": ["shopping", ["arranged the windows", "sold eleven hats"]],
    "park ranger": ["ne_game", ["cleared the forest path", "counted the owls"]], "jail guide": ["jail", ["told ghost stories to visitors", "unlocked the old cells"]],
    auctioneer: ["blackmarket", ["sold a silver lamp", "shouted until I was hoarse"]], "dance teacher": ["gameshow", ["taught a fast step", "rehearsed the finale"]], "job guide": ["employment", ["found work for four newcomers", "wrote six letters of advice"]],
  };
  const TRADES = Object.keys(JOBS), TRAITS = ["warm", "grumpy", "curious", "shy", "proud", "playful", "calm", "stubborn"];
  const NAMES = ["Meera", "Davis", "Kabir", "Nila", "Otto", "Lena", "Farid", "June", "Teo", "Padma", "Hugo", "Yara", "Kofi", "Rosa", "Omar", "Greta", "Samir", "Lata", "Milo", "Uma", "Viktor", "Chitra", "Dev", "Nora"];
  const LESSONS = ["how to sail against the wind", "how to bake with figs", "the names of the northern stars", "how to mend a clock", "how to listen before I speak", "a shorter way to the harbour", "how to play a small drum", "how to say sorry first", "how to grow lilies in sand", "how to read an old map"];
  const JOY = ["laughed at an old joke", "watched the lights together", "shared a long walk", "told each other stories"], ROW = ["argued about money", "argued about the lamps", "argued about loud music", "had a fight over a broken cup"];
  const NEED = [0, 0, 8, 20, 36, 60, 90, 130, 180, 240]; // good days of work for each level
  function hash(a, b, c) { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 16), 2246822519); return (h ^ (h >>> 13)) >>> 0; }
  const pick = (list, ...k) => list[hash(...k) % list.length];
  // ---- routes: [x, z] corners with the distance walked at each
  const paths = new Map();
  function path(from, to) {
    const key = from + to; if (paths.has(key)) return paths.get(key);
    let s = map.routes[key], back = !s; if (back) s = map.routes[to + from]; if (!s) return null;
    let x = 0, z = 0; const p = s.split(" ").map((q) => { const [a, b] = q.split(",").map(Number); x += a; z += b; return { x, z, at: 0 }; });
    if (back) p.reverse();
    for (let i = 1; i < p.length; i++) p[i].at = p[i - 1].at + Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z);
    const r = { p, length: p[p.length - 1].at }; paths.set(key, r); return r;
  }
  function along(r, d) {
    const p = r.p; let i = 1; while (i < p.length - 1 && p[i].at < d) i++;
    const a = p[i - 1], b = p[i], f = Math.max(0, Math.min(1, (d - a.at) / (b.at - a.at || 1)));
    return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
  }
  // ---- who lives here
  const crew = NAMES.map((name, id) => {
    const trade = id, job = TRADES[trade], work = map.work[JOBS[job][0]];
    let home = 0; for (let h = 1; h < map.homes.length; h++) if (path("h" + h, work).length < path("h" + home, work).length) home = h;
    return { id, name, trait: TRAITS[hash(id, 3, 1) % 8], home, look: (id * 5 + 2) % 11, speed: (84 + hash(id, 9, 9) % 12) / 100, friend: id ^ 1, shift: (id >> 1) % 3, first: { trade, xp: hash(id, 5, 5) % 70, seen: [] } };
  });
  const levelOf = (xp) => { let l = 1; while (l < 9 && xp >= NEED[l + 1]) l++; return l; };
  const dayOf = (r, t) => Math.floor((t - START - r.shift * (DAY / 3)) / DAY), into = (r, t) => { const d = (t - START - r.shift * (DAY / 3)) % DAY; return d < 0 ? d + DAY : d; };
  const meetAt = (pair, day, event, k) => { const n = map.meet.length, i = (pair * 5 + hash(day, 31, pair % 3) % n) % n; return "m" + (event === "apart" ? (i + (k ? 4 : 0)) % n : i); };
  // ---- one pair of friends, one day: what each brings into it, and what they take out of it
  const start = (pair) => [pair * 2, pair * 2 + 1].map((id) => { const f = crew[id].first; return { trade: f.trade, xp: f.xp, did: null, learned: null, mood: "peaceful", why: "the day is new", lately: "met for the first time", apart: false }; });
  // tell = false only moves the lives on: no words and no walks, for the days nobody will read about
  function live(pair, day, was, tell = true) {
    const now = was.map((s) => ({ ...s })), log = [];
    for (let k = 0; k < 2; k++) {
      const id = pair * 2 + k, s = now[k], roll = hash(id, day, 11) % 100, fresh = s.xp >= 300;
      if (fresh) { s.trade = (s.trade + 7 + hash(id, day, 12) % 13) % TRADES.length; s.xp = 0; s.learned = "that it is never too late to start again"; if (tell) log.push({ at: 0, k, text: `took up a new trade: ${TRADES[s.trade]}`, s: { trade: s.trade, xp: 0, learned: s.learned } }); }
      const level = levelOf(s.xp), good = roll < 72 + level * 2; // a new trade starts at its own level
      const did = pick(JOBS[TRADES[s.trade]][1], id, day, 13), after = levelOf(s.xp + (good ? 1 : 0));
      if (good) { s.xp++; s.did = did; s.mood = "happy"; s.why = after > level ? `I reached level ${after} today` : "the work went well"; } else { s.did = did; s.mood = roll > 92 ? "worried" : "tired"; s.why = roll > 92 ? "a job went wrong" : "the work was heavy"; }
      if (tell) log.push({ at: OUT, k, text: good ? (after > level ? `${did}, and reached level ${after}` : did) : "had a hard day at work", s: { xp: s.xp, did, mood: s.mood, why: s.why } });
    }
    const [a, b] = now, r = hash(pair, day, 21) % 100, names = [crew[pair * 2].name, crew[pair * 2 + 1].name]; let event = "joy", said;
    if (was[0].apart) { event = r < 45 ? "peace" : "apart"; } else if (r < 14 + (a.mood !== "happy" ? 6 : 0) + (b.mood !== "happy" ? 6 : 0)) event = "row"; else if (r > 90) event = "lesson";
    if (event === "row") { said = pick(ROW, pair, day, 22); for (const s of now) { s.lately = said; s.apart = true; s.mood = "sad"; } }
    if (event === "peace") { said = "made peace with each other"; for (const s of now) { s.lately = said; s.apart = false; s.mood = "peaceful"; } }
    if (event === "joy") { said = pick(JOY, pair, day, 23); for (const s of now) { s.lately = said; s.mood = "happy"; } }
    if (event === "lesson") { said = "taught each other something"; now.forEach((s, k) => { s.lately = said; s.learned = pick(LESSONS, pair * 2 + k, day, 24); s.mood = "excited"; }); }
    // both are there from this moment: the later of the two walks
    const both = !tell ? 0 : Math.max(...now.map((s, k) => { const c = crew[pair * 2 + k], spot = meetAt(pair, day, event, k); return OUT + path(map.work[JOBS[TRADES[s.trade]][0]], spot).length / c.speed; }));
    const met = Math.max(MEET, both);
    now.forEach((s, k) => {
      const f = names[1 - k]; if (event === "apart") { s.mood = "lonely"; s.why = `${f} and I still do not talk`; } else s.why = event === "row" ? `${f} and I argued` : event === "peace" ? `${f} and I made peace` : event === "lesson" ? `${f} taught me something new` : `I had a good evening with ${f}`;
      if (tell) log.push({ at: met + 600, k, text: event === "apart" ? `kept away from ${f}` : event === "lesson" ? `learned ${s.learned} from ${f}` : `${said.replace(/ together$| with each other$/, "")} with ${f}`, s: { lately: s.lately, apart: s.apart, learned: s.learned, mood: s.mood, why: s.why } });
    });
    return { now, log, event, met, both };
  }
  // The state at the start of a day. Every 128th day is kept, so a clock that steps back, or a look at yesterday, costs little.
  const memo = new Map(), kept = new Map(), told = new Map(), FAR = 440000; // FAR: a hundred years, for a clock that is badly wrong
  function at(pair, day, until = Infinity) {
    let m = memo.get(pair); if (!m || m.day > day) { const list = kept.get(pair) || []; m = list[Math.min(list.length - 1, day >> 7)] || { day: 0, was: start(pair), before: null }; }
    for (let n = 0; m.day < day; n++) {
      if (until !== Infinity && !(n & 63) && performance.now() > until) { memo.set(pair, m); return null; }
      m = { day: m.day + 1, was: live(pair, m.day, m.was, false).now, before: m.was };
      if (!(m.day & 127)) { let list = kept.get(pair); if (!list) kept.set(pair, list = [{ day: 0, was: start(pair), before: null }]); if (list.length === m.day >> 7) list.push(m); }
    }
    memo.set(pair, m); return m;
  }
  // one day of one pair in full: worked out once, then remembered with the day before it
  function full(pair, day, was) { let d = told.get(pair); if (!d) told.set(pair, d = new Map()); let v = d.get(day); if (!v) { if (d.size > 3) d.clear(); d.set(day, v = live(pair, day, was)); } return v; }
  // catches up on unseen days a few milliseconds at a time; true when everyone is ready
  function ready(t, ms) { const until = performance.now() + ms; for (let pair = 0; pair < NAMES.length / 2; pair++) if (!at(pair, Math.min(FAR, Math.max(0, dayOf(crew[pair * 2], t))), until)) return false; return true; }
  // ---- everything about a resident at a moment (seconds since 1970, the shared clock)
  function state(id, t) {
    const r = crew[id], pair = id >> 1, k = id & 1, begun = dayOf(r, t) >= 0, day = Math.min(FAR, Math.max(0, dayOf(r, t))), m = at(pair, day), today = full(pair, day, m.was), s = { ...m.was[k], did: null }, d = begun ? into(r, t) : 0, log = begun ? today.log.filter((e) => e.k === k && e.at <= d) : [];
    for (const e of log) Object.assign(s, e.s);
    if (d < OUT && s.did === null && m.was[k].mood === "sad") s.mood = "sad";
    const job = TRADES[s.trade], workId = JOBS[job][0], work = map.work[workId], home = "h" + r.home, spot = meetAt(pair, day, today.event, k);
    const go = path(home, work), out = path(work, spot), back = path(spot, home), v = r.speed;
    const reach = go.length / v, met = OUT + out.length / v, leave = today.met + TALK, bed = leave + back.length / v;
    let place, doing, where, moving = 0, step = 0;
    const side = k ? 0.5 : -0.5; // friends stand face to face
    if (!begun) { doing = "asleep"; where = `at home in ${map.homes[r.home][0]}`; } // before the first morning of all
    else if (d < reach) { step = d * v; place = along(go, step); moving = 1; doing = "walking to work"; where = `on the way to ${map.names[workId]}`; }
    else if (d < OUT) {
      // at work: from the door to a few spots around it, a minute at each, and back to the door by the end
      const door = map.at[work][0], spots = map.at[work].slice(1), w = d - reach, i = Math.floor(w / 60), last = Math.floor((OUT - reach) / 60), rest = w % 60;
      const spotOf = (i) => (i <= 0 || i >= last ? door : spots[hash(id, i + day * 64, 41) % spots.length]), a = spotOf(i), b = spotOf(i + 1);
      const l1 = Math.hypot(door[0] - a[0], door[1] - a[1]), l2 = Math.hypot(b[0] - door[0], b[1] - door[1]), gone = Math.max(0, (rest - 40) * 0.8);
      if (a === b || rest < 40 || gone >= l1 + l2) { const q = a === b || rest < 40 ? a : b; place = { x: q[0], z: q[1], yaw: (hash(id, q[0] & 255, q[1] & 255) % 628) / 100 }; }
      else { const one = gone < l1, u = one ? a : door, w2 = one ? door : b, f = one ? gone / l1 : (gone - l1) / l2; place = { x: u[0] + (w2[0] - u[0]) * f, z: u[1] + (w2[1] - u[1]) * f, yaw: Math.atan2(w2[0] - u[0], w2[1] - u[1]) }; moving = 1; step = gone; }
      doing = "working"; where = `at ${map.names[workId]}`;
    } else if (d < met) { step = (d - OUT) * v; place = along(out, step); place.x += side * Math.max(0, 1 - (out.length - step) / 3); moving = 1; doing = today.event === "apart" ? "taking a walk alone" : `going to meet ${crew[r.friend].name}`; where = `on the way to ${map.meet[+spot.slice(1)]}`; }
    else if (d < leave) { const [x, z] = map.at[spot][0]; place = { x: x + side, z, yaw: today.event === "apart" ? (hash(id, day, 51) % 628) / 100 : k ? -Math.PI / 2 : Math.PI / 2 }; doing = today.event === "apart" ? "sitting out the evening alone" : `${d < today.both ? "waiting for" : "with"} ${crew[r.friend].name}`; where = `at ${map.meet[+spot.slice(1)]}`; }
    else if (d < bed) { step = (d - leave) * v; place = along(back, step); place.x += side * Math.max(0, 1 - step / 3); moving = 1; doing = "walking home"; where = `on the way to ${map.homes[r.home][0]}`; }
    else { doing = "asleep"; where = `at home in ${map.homes[r.home][0]}`; }
    const yesterday = (day ? full(pair, day - 1, m.before).log : []).filter((e) => e.k === k);
    return { id, name: r.name, trait: r.trait, look: r.look, job, work: map.names[workId], level: levelOf(s.xp), home: map.homes[r.home], mood: s.mood, why: s.why, today: s.did, learned: s.learned, friend: { id: r.friend, name: crew[r.friend].name, lately: s.lately, apart: s.apart }, next: d < OUT ? "finish my work" : d < leave ? "walk home" : "sleep", doing, where, place, moving, step, day: day + 1,
      late: reach > OUT - 300 || bed > DAY, talk: d >= today.met && d < leave && today.event !== "apart" ? { event: today.event, since: d - today.met, first: hash(pair, day, 61) & 1 } : null, news: [...yesterday, ...log].slice(-4).reverse().map((e) => e.text) };
  }
  // ---- what they say. The same facts the city keeps, in their own manner
  const TAIL = { warm: "Come and see me again.", grumpy: "Now let me get on with it.", curious: "What about you?", shy: "That is all, really.", proud: "And I am proud of it.", playful: "Try to keep up!", calm: "There is no hurry.", stubborn: "And that is that." };
  const an = (w) => (/^[aeiou]/.test(w) ? "an " : "a ") + w;
  const ASK = [["Who are you?", (s) => `I am ${s.name}, ${an(s.job)} at ${s.work}. ${TAIL[s.trait]}`], ["How are you?", (s) => `I feel ${s.mood}, because ${s.why}.`], ["What are you doing?", (s) => (s.doing === "asleep" ? "Sleeping. Let us talk later." : `I am ${s.doing}, ${s.where}.`)],
    ["How is work?", (s) => (s.today ? `I ${s.today} today. I am at level ${s.level}.` : `The day has only started. I am at level ${s.level}.`)], ["Who is your friend?", (s) => (s.friend.apart ? `My friend is ${s.friend.name}, but we ${s.friend.lately} and have not made up yet.` : `My friend is ${s.friend.name}. We ${s.friend.lately}.`)],
    ["What have you learned?", (s) => (s.learned ? `I learned ${s.learned}.` : "Nothing new yet. I am still learning my work.")], ["Are you real?", () => "I am an AI resident, not a human. I live my life here in Svarga."]];
  const CHAT = { joy: ["How was your day?", "Better now.", "Remember that old joke?", "I still laugh at it."], row: ["You never listen.", "Neither do you!", "Fine. Good night then.", "Fine."], peace: ["I am sorry.", "So am I.", "Friends again?", "Always."], lesson: ["Let me show you something.", "Do it again, slowly.", "Like this?", "Exactly like that."] };
  const line = (s) => { if (!s.talk) return ""; const n = Math.floor(s.talk.since / 5), i = n % 8; if (i > 3) return ""; return (i & 1) === ((s.id & 1) ^ s.talk.first) ? CHAT[s.talk.event][i] : ""; };
  return { DAY, START, crew, ready, state, ask: ASK, line, path, hash, count: crew.length };
};
if (typeof module !== "undefined") module.exports = RESIDENT_LIFE;
