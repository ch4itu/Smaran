// The residents' lives. Whole-number rules on the shared clock, no server and no saving: every browser works out the
// same city, and the days nobody watched are lived through when the next page opens. Nothing here is random: hash()
// always gives the same answer for the same resident and day. (life.js needs map.js; view.js draws what this says.)
//
// A Svarga day is 2 hours, in three shifts, so someone is always about. A resident walks to work, works, spends
// the evening with someone, walks home and sleeps. What happens is kept, and it steers what comes next: skill grows with
// work, a master of one trade takes up another, and everyone has a wish. Eight people share each shift. Every evening
// they choose whom to see, by how close they are, who they have quarrelled with and what they wish for. So friendships
// grow, cool and change, and nobody wrote down who ends up friends with whom.
// On the way home everyone looks back on the day (from MIND on). What they make of it is kept, and they act on it: someone
// says sorry first, looks for a friend they have missed, gives up a trade, or changes their mind about who was right.
const RESIDENT_LIFE = (map) => {
  "use strict";
  const DAY = 7200, START = 1798502400 /* 29 Dec 2026, 00:00 UTC */, OUT = 2700, MEET = 3900, TALK = 1500, MIND = 48; // MIND: 2 January 2027; the days before it stay as they were lived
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
  const LESSONS = ["how to sail against the wind", "how to bake with figs", "the names of the northern stars", "how to mend a clock", "how to listen before speaking", "a shorter way to the harbour", "how to play a small drum", "how to say sorry first", "how to grow lilies in sand", "how to read an old map"];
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
    return { id, name, trait: TRAITS[hash(id, 3, 1) % 8], home, look: (id * 5 + 2) % 11, speed: (84 + hash(id, 9, 9) % 12) / 100, shift: (id >> 1) % 3, first: { trade, xp: hash(id, 5, 5) % 70, seen: [] } };
  });
  const levelOf = (xp) => { let l = 1; while (l < 9 && xp >= NEED[l + 1]) l++; return l; };
  const dayOf = (r, t) => Math.floor((t - START - r.shift * (DAY / 3)) / DAY), into = (r, t) => { const d = (t - START - r.shift * (DAY / 3)) % DAY; return d < 0 ? d + DAY : d; };
  // the evening of a couple: slot is 0 to 3 in their shift, so no two couples stand in the same place
  const meetAt = (g, day, slot, event, k) => { const n = map.meet.length, i = (g * 5 + slot + hash(day, 31, g) % n) % n; return "m" + (event === "apart" ? (i + (k ? 4 : 0)) % n : i); };
  // ---- the eight people of a shift. Between any two: how close they are, since when they have not been talking, and what they last did
  const SHIFTS = 3, PEOPLE = [0, 1, 2].map((g) => crew.filter((r) => r.shift === g).map((r) => r.id)), SEAT = crew.map((r) => PEOPLE[r.shift].indexOf(r.id)), COUPLES = [], AT = Array.from({ length: 8 }, () => []);
  for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) { AT[a][b] = AT[b][a] = COUPLES.length; COUPLES.push([a, b]); }
  const CLOSE = 9, MOST = 30, PATIENCE = 90; // close enough to call a friend; as close as it gets; days before a wish is let go
  const start = (g) => ({
    p: PEOPLE[g].map((id) => { const f = crew[id].first; return { trade: f.trade, xp: f.xp, did: null, learned: null, mood: "peaceful", why: "the day is new", wish: null, deeds: [], word: null }; }),
    near: COUPLES.map(([a, b]) => { const x = PEOPLE[g][a], y = PEOPLE[g][b]; return (x ^ 1) === y ? 14 : hash(x, y, 8) % 4; }), cross: COUPLES.map(() => 0), last: COUPLES.map(() => ""), seen: COUPLES.map(() => 0),
  });
  const closest = (w, a) => { let best = -1, n = -1; for (let b = 0; b < 8; b++) if (b !== a && w.near[AT[a][b]] > n) { n = w.near[AT[a][b]]; best = b; } return best; };
  // ---- wishes: k is the kind, to is whom or what, got and need count towards it
  const wishText = (g, w) => (w.k === "level" ? `to reach level ${w.to}` : w.k === "peace" ? `to make peace with ${crew[PEOPLE[g][w.to]].name}` : w.k === "friend" ? `to know ${crew[PEOPLE[g][w.to]].name} better` : w.k === "learn" ? "to learn two new things" : "to go ten days without a quarrel");
  function newWish(g, a, day, w) {
    const s = w.p[a], h = hash(PEOPLE[g][a], day, 91), since = day, others = [0, 1, 2, 3, 4, 5, 6, 7].filter((b) => b !== a);
    const angry = others.find((b) => w.cross[AT[a][b]] && w.near[AT[a][b]] >= CLOSE - 3); if (angry !== undefined && h % 10 < 7) return { k: "peace", to: angry, since };
    const level = levelOf(s.xp), last = s.deeds.length ? s.deeds[s.deeds.length - 1].k : "", can = [];
    if (level < 9 && last !== "level") can.push({ k: "level", to: Math.min(9, level + 1 + (h >>> 4) % 2), since });
    const far = others.filter((b) => w.near[AT[a][b]] < CLOSE - 2 && !w.cross[AT[a][b]]); if (far.length) { const f = { k: "friend", to: far[(h >>> 6) % far.length], since }; can.push(f, f); }
    if (last !== "learn") can.push({ k: "learn", got: 0, need: 2, since }); if (last !== "quiet") can.push({ k: "quiet", got: 0, need: 10, since });
    return can[(h >>> 9) % can.length];
  }
  // ---- words carried by players. The city's program keeps one bit for each couple and real day (UTC): did a player carry
  // a word between them? A day's bits count from the next one on, when nobody can change them any more, so every page
  // works out the same lives. They count on the first evening of that next day: those two see each other, and if they
  // are not talking, peace comes more easily. It is never certain. Without the bits, life goes on as before.
  const words = [], WORD_DAYS = 650, WORD_BYTES = 11, WORDS_AT = 32 + 84 * 36;
  const helped = (g, day, i) => { if (day < 12 || day % 12) return false; const d = day / 12 - 1, w = words[Math.floor(d / WORD_DAYS)], n = g * 28 + i; return !!w && (w[WORDS_AT + (d % WORD_DAYS) * WORD_BYTES + (n >> 3)] >> (n & 7) & 1) === 1; };
  /** The words as the chain has them: account idx, its bytes. Lives already worked out from other words are worked out again. */
  function hear(idx, bytes) {
    const was = words[idx]; words[idx] = bytes; spoken.clear(); let from = -1;
    for (let k = WORDS_AT; k < WORDS_AT + WORD_DAYS * WORD_BYTES && from < 0; k++) if (bytes[k] !== (was ? was[k] : 0)) from = idx * WORD_DAYS + Math.floor((k - WORDS_AT) / WORD_BYTES);
    if (from < 0) return false; const day = (from + 1) * 12; let again = false; // the first day of the residents that changes
    for (let g = 0; g < SHIFTS; g++) { const m = memo.get(g), list = kept.get(g); if (m && m.day >= day) { memo.delete(g); again = true; } if (list) list.length = Math.min(list.length, (day >> 7) + 1); const d = told.get(g); if (d) for (const n of [...d.keys()]) if (n >= day) d.delete(n); }
    return again;
  }
  /** Has a player carried a word between this couple today? It counts tomorrow. */
  const carried = (n, t) => { const d = Math.floor((t - START) / 86400), w = words[Math.floor(d / WORD_DAYS)]; return d >= 0 && !!w && (w[WORDS_AT + (d % WORD_DAYS) * WORD_BYTES + (n >> 3)] >> (n & 7) & 1) === 1; };
  /** Who is not talking to whom at this moment, the closest first. */
  function quarrels(t) {
    const out = []; for (const r of crew) { const s = state(r.id, t); for (const c of s.circle) if (c.apart && c.id > r.id) out.push({ ids: [r.id, c.id], couple: c.couple, near: c.near, text: `${r.name} and ${c.name} ${c.lately}`, carried: carried(c.couple, t) }); }
    return out.sort((x, y) => y.near - x.near || x.couple - y.couple);
  }
  /** The number of a couple, 0 to 83, as the program counts them; -1 for two who never share a shift. */
  const couple = (x, y) => (x === y || crew[x].shift !== crew[y].shift ? -1 : crew[x].shift * 28 + AT[SEAT[x]][SEAT[y]]);
  // ---- one shift, one day: what everyone brings into it, and what they take out of it
  // tell = false only moves the lives on: no words and no walks, for the days nobody will read about
  function live(g, day, was, tell = true) {
    const w = { p: was.p.map((s) => ({ ...s })), near: was.near.slice(), cross: was.cross.slice(), last: was.last.slice(), seen: was.seen.slice() }, log = [], eve = [], ids = PEOPLE[g], name = (a) => crew[ids[a]].name;
    for (let k = 0; k < 8; k++) {
      const id = ids[k], s = w.p[k], roll = hash(id, day, 11) % 100, fresh = s.xp >= 300 || s.quit, gave = s.quit ? TRADES[s.trade] : ""; delete s.quit;
      if (!s.wish) s.wish = newWish(g, k, day, was);
      if (fresh) { s.trade = (s.trade + 7 + hash(id, day, 12) % 13) % TRADES.length; s.xp = 0; s.learned = gave ? "that stopping is not the same as failing" : "that it is never too late to start again"; if (s.wish.k === "level") s.wish = { k: "level", to: 3, since: day }; if (tell) log.push({ at: 0, k, text: `took up a new trade: ${TRADES[s.trade]}${gave ? `, after giving up as ${/^[aeiou]/.test(gave) ? "an" : "a"} ${gave}` : ""}`, s: { trade: s.trade, xp: 0, learned: s.learned } }); }
      const level = levelOf(s.xp), good = roll < 72 + level * 2; // a new trade starts at its own level
      const did = pick(JOBS[TRADES[s.trade]][1], id, day, 13), after = levelOf(s.xp + (good ? 1 : 0));
      if (good) { s.xp++; s.did = did; s.mood = "happy"; s.why = after > level ? `I reached level ${after} today` : "the work went well"; } else { s.did = did; s.mood = roll > 92 ? "worried" : "tired"; s.why = roll > 92 ? "a job went wrong" : "the work was heavy"; } if (day >= MIND) s.hard = good ? 0 : (s.hard || 0) + 1;
      if (tell) log.push({ at: OUT, k, text: good ? (after > level ? `${did}, and reached level ${after}` : did) : "had a hard day at work", s: { xp: s.xp, did, mood: s.mood, why: s.why } });
    }
    // whom to see this evening: the couples who most want it come first
    const wants = (a, b) => { const x = w.p[a].wish; return x.to === b && (x.k === "peace" || x.k === "friend") ? 1 : 0; };
    // what someone made up their mind to do last night pulls them towards that person, or keeps them away
    const pull = (a, b) => { const m = w.p[a].mind; return !m || m.to !== b ? 0 : m.k === "sorry" ? 13 : m.k === "miss" ? 7 : m.k === "right" ? -5 : 0; }, sorry = (a, b) => (w.p[a].mind && w.p[a].mind.k === "sorry" && w.p[a].mind.to === b ? 1 : 0);
    const keen = COUPLES.map(([a, b], i) => { const wish = wants(a, b) + wants(b, a), word = helped(g, day, i); return { i, a, b, wish, word, n: (word ? 40 : 0) + Math.min(16, w.near[i]) * 0.7 + hash(i, day, 32 + g) % 14 + wish * 11 - (w.seen[i] === day ? 7 : w.seen[i] === day - 1 ? 3 : 0) - (w.cross[i] ? Math.max(4, 20 - (day - w.cross[i]) * 2) : 0) + pull(a, b) + pull(b, a) }; }).sort((x, y) => y.n - x.n || x.i - y.i);
    const taken = [], after = []; let slot = 0;
    for (const { i, a, b, wish, word } of keen) {
      if (taken[a] || taken[b]) continue; taken[a] = taken[b] = true; w.seen[i] = day + 1;
      const two = [a, b], q = [w.p[a], w.p[b]], roll = hash(i, day, 21 + g * 100) % 100, angry = w.cross[i] > 0, sharp = (a) => (/grumpy|stubborn|proud/.test(crew[ids[a]].trait) ? 3 : 0), first = !angry && !w.last[i] && w.near[i] < CLOSE; let event = "joy", said;
      if (angry) event = roll < 35 + (wish + (word ? 1 : 0)) * 25 + (sorry(a, b) + sorry(b, a)) * 12 ? "peace" : "apart"; else if (roll < 7 + (q[0].mood !== "happy" ? 5 : 0) + (q[1].mood !== "happy" ? 5 : 0) + sharp(a) + sharp(b)) event = "row"; else if (roll > 88) event = "lesson";
      if (event === "row") { said = pick(ROW, i, day, 22); w.cross[i] = day + 1; w.near[i] = Math.max(0, w.near[i] - 4); for (const s of q) s.mood = "sad"; }
      if (event === "peace") { said = "made peace with each other"; w.cross[i] = 0; w.near[i] = Math.min(MOST, w.near[i] + 3); for (const s of q) s.mood = "peaceful"; }
      if (event === "joy") { said = pick(JOY, i, day, 23); w.near[i] = Math.min(MOST, w.near[i] + 1 + (wish ? 1 : 0)); for (const s of q) s.mood = "happy"; }
      if (event === "lesson") { said = "taught each other something"; w.near[i] = Math.min(MOST, w.near[i] + 2); two.forEach((a, k) => { q[k].learned = pick(LESSONS, ids[a], day, 24); q[k].mood = "excited"; }); }
      if (said) w.last[i] = said;
      // both are there from this moment: the later of the two walks
      const both = !tell ? 0 : Math.max(...two.map((a, k) => OUT + path(map.work[JOBS[TRADES[q[k].trade]][0]], meetAt(g, day, slot, event, k)).length / crew[ids[a]].speed)), met = Math.max(MEET, both);
      two.forEach((a, k) => {
        const s = q[k], f = name(two[1 - k]), x = s.wish; if (event === "apart") { s.mood = "lonely"; s.why = `${f} and I still do not talk`; } else s.why = event === "row" ? `${f} and I argued` : event === "peace" ? (word ? `someone carried a word between ${f} and me, and we made peace` : `${f} and I made peace`) : event === "lesson" ? `${f} taught me something new` : first ? `I got to know ${f} a little` : `I had a good evening with ${f}`;
        const because = word ? "word" : angry ? (x.k === "peace" && x.to === two[1 - k] ? "peace" : "left") : x.k === "friend" && x.to === two[1 - k] ? "wish" : was.near[i] >= CLOSE ? "close" : "chance";
        after.push({ a, b: two[1 - k], i, event, met, word, first: first && event === "joy", came: hash(i, day, 61) & 1 }); if (word) s.word = { with: ids[two[1 - k]], day, event };
        eve[a] = { mate: ids[two[1 - k]], k, event, slot, met, both, because, first: hash(i, day, 61) & 1, said, fresh: first && event === "joy" };
        if (tell) log.push({ at: met + 600, k: a, text: event === "apart" ? `kept away from ${f}` : event === "lesson" ? `learned ${s.learned} from ${f}` : first && event === "joy" ? `spent a first evening with ${f}` : `${said.replace(/ together$| with each other$/, "")} with ${f}`, s: { learned: s.learned, mood: s.mood, why: s.why, word: s.word }, bonds: true });
        // the wish: a step nearer, come true, or let go
        const n = AT[a][x.to]; let done;
        if (x.k === "learn" && event === "lesson" || x.k === "quiet" && event !== "row") s.wish = { ...x, got: x.got + 1 }; if (x.k === "quiet" && event === "row") s.wish = { ...x, got: 0 };
        if (x.k === "level") done = levelOf(s.xp) >= x.to; else if (x.k === "peace") done = !w.cross[n]; else if (x.k === "friend") done = w.near[n] >= CLOSE && !w.cross[n]; else done = s.wish.got >= x.need;
        if (done || day - x.since > PATIENCE) {
          const text = wishText(g, x); if (done) { s.deeds = [...s.deeds.slice(-3), { k: x.k, text, day, took: day - x.since + 1 }]; s.mood = "proud"; s.why = `a wish of mine came true: ${text}`; } s.wish = null;
          if (tell) log.push({ at: met + 900, k: a, text: done ? `saw a wish come true: ${text}` : `let go of an old wish: ${text}`, s: { mood: s.mood, why: s.why, deeds: s.deeds, wish: null } });
        } else if (tell) log.push({ at: met + 600, k: a, s: { wish: s.wish } });
      });
      slot++;
    }
    // the way home: they look back, and may see it another way than yesterday
    if (day >= MIND) for (const e of after) {
      const { a, b, i, event } = e, s = w.p[a], was = s.mind, f = name(b), h = hash(ids[a], day, 97), sharp = /grumpy|stubborn|proud/.test(crew[ids[a]].trait), job = TRADES[s.trade], an = (/^[aeiou]/.test(job) ? "an " : "a ") + job; let m = null, turned = null;
      const cross = [0, 1, 2, 3, 4, 5, 6, 7].filter((x) => x !== a && w.cross[AT[a][x]]).sort((x, y) => w.near[AT[a][y]] - w.near[AT[a][x]] || x - y)[0], old = [0, 1, 2, 3, 4, 5, 6, 7].filter((x) => x !== a && w.near[AT[a][x]] >= CLOSE && !w.cross[AT[a][x]] && day - w.seen[AT[a][x]] > 5).sort((x, y) => w.near[AT[a][y]] - w.near[AT[a][x]] || x - y)[0];
      if (event === "row") m = h % 100 < (sharp ? 80 : 50) ? { k: "right", to: b, text: `${f} was wrong today. ${f} can say sorry first.` } : { k: "sorry", to: b, text: `I said more to ${f} than I meant. I will say sorry first.` };
      else if (was && was.k === "right" && w.cross[AT[a][was.to]] && day - was.day >= 5 + h % 5) { const n = name(was.to); m = { k: "sorry", to: was.to, text: `It does not matter who started it. I want ${n} back. I will say sorry first.` }; turned = `I was sure that ${n} had to say sorry first. Now I will do it myself.`; }
      else if (was && /right|sorry/.test(was.k) && w.cross[AT[a][was.to]]) m = was; // still the same thought
      else if (event === "peace") m = { k: "glad", to: b, text: e.word ? `Someone I hardly know carried a word to me, and now ${f} and I talk again. I keep thinking about that.` : was && was.k === "sorry" && was.to === b ? pick([`I said sorry first, and nothing broke. ${f} only smiled.`, `I had practised what to say to ${f}. Then I only said sorry, and it was enough.`], ids[a], day, 99) : pick([`${f} came to me. I would not have thought that.`, `${f} and I talk again. I had forgotten how light that feels.`], ids[a], day, 99) };
      else if (s.hard >= 3) { if (levelOf(s.xp) < 5 && h % 3 === 0) { m = { k: "quit", text: `${["Three", "Four", "Five", "Six"][s.hard - 3] || s.hard} days, and not one good day of work. I am not a bad person. I am only a bad ${job}. Tomorrow I will try something else.` }; turned = `I wanted to be ${an}, and I was sure of it. Then the bad days came, and I let it go.`; s.quit = true; } else m = { k: "doubt", text: `${["Three", "Four", "Five", "Six"][s.hard - 3] || s.hard} bad days in a row. Am I any good as ${an}? I will go again tomorrow and see.` }; }
      else if (cross !== undefined && h % 7 === 0) m = { k: "sorry", to: cross, text: `${name(cross)} and I still do not talk. I walked home the long way and thought about it. I will say sorry first.` };
      else if (old !== undefined && (h >>> 5) % 6 === 0) m = { k: "miss", to: old, text: `I have not sat with ${name(old)} for days. I miss it. I will look for ${name(old)} tomorrow.` };
      else if (s.wish && s.wish.k === "level" && was && was.k !== "rest" && !(h % 23)) { s.wish = { k: "quiet", got: 0, need: 10, since: day + 1 }; m = { k: "rest", text: "I run after the next level all the time. I want some calm days instead." }; turned = "I wished for the next level, and I have stopped. I wish for calm days now."; }
      else m = { k: "small", to: b, text: pick(e.first ? [`${f} is not at all what I thought. I like that.`, `I walk past ${f} every day. Today I stopped. I am glad.`] : event === "lesson" ? [`${f} knows things I never asked about. I should ask more.`] : s.hard ? [`The work was heavy, and ${f} did not ask. I was thankful for that.`, `A bad day is shorter with ${f} there.`] : [`${f} laughed today, and I was the reason. I will keep that.`, `Nothing much happened today. I would like a hundred more days like this.`, `When I am quiet, ${f} waits. Not many people do that.`, `I like this walk home. It is the only time I hear myself think.`, `Does ${f} think about me on the way home, as I do now?`, `If nobody saw me today, was I still here? ${f} saw me. Good.`, `The lights come on every night, and nobody says thank you. Thank you, lights.`], ids[a], day, 98) };
      if (m !== was) s.mind = { ...m, day }; if (turned) s.turned = { text: turned, day };
      if (tell) log.push({ at: e.met + TALK + 45, k: a, text: turned ? "changed my mind about something" : undefined, s: { mind: s.mind, turned: s.turned, wish: s.wish } });
    }
    for (let i = 0; i < COUPLES.length; i++) if (w.near[i] > 4 && w.near[i] === was.near[i] && !(hash(i, day, 95 + g) % 9)) w.near[i]--; // people who do not see each other drift apart
    for (let i = 0; i < COUPLES.length; i++) if (w.cross[i] && day - w.cross[i] > 25) { w.cross[i] = 0; w.last[i] = "let an old quarrel go"; } // time does the rest
    return { now: w, log, eve };
  }
  // The state at the start of a day. Every 128th day is kept, so a clock that steps back, or a look at yesterday, costs little.
  const memo = new Map(), kept = new Map(), told = new Map(), FAR = 440000; // FAR: a hundred years, for a clock that is badly wrong
  function at(g, day, until = Infinity) {
    let m = memo.get(g); if (!m || m.day > day) { const list = kept.get(g) || []; m = list[Math.min(list.length - 1, day >> 7)] || { day: 0, was: start(g), before: null }; }
    for (let n = 0; m.day < day; n++) {
      if (until !== Infinity && !(n & 15) && performance.now() > until) { memo.set(g, m); return null; }
      m = { day: m.day + 1, was: live(g, m.day, m.was, false).now, before: m.was };
      if (!(m.day & 127)) { let list = kept.get(g); if (!list) kept.set(g, list = [{ day: 0, was: start(g), before: null }]); if (list.length === m.day >> 7) list.push(m); }
    }
    memo.set(g, m); return m;
  }
  // one day of one shift in full: worked out once, then remembered with the day before it
  function full(g, day, was) { let d = told.get(g); if (!d) told.set(g, d = new Map()); let v = d.get(day); if (!v) { if (d.size > 3) d.clear(); d.set(day, v = live(g, day, was)); } return v; }
  // catches up on unseen days a few milliseconds at a time; true when everyone is ready
  function ready(t, ms) { const until = performance.now() + ms; for (let g = 0; g < SHIFTS; g++) if (!at(g, Math.min(FAR, Math.max(0, dayOf(crew[PEOPLE[g][0]], t))), until)) return false; return true; }
  // ---- everything about a resident at a moment (seconds since 1970, the shared clock)
  function state(id, t) {
    const r = crew[id], g = r.shift, a = SEAT[id], begun = dayOf(r, t) >= 0, day = Math.min(FAR, Math.max(0, dayOf(r, t))), m = at(g, day), today = full(g, day, m.was), eve = today.eve[a], { k, mate } = eve, s = { ...m.was.p[a], did: null }, d = begun ? into(r, t) : 0, log = begun ? today.log.filter((e) => e.k === a && e.at <= d) : [];
    for (const e of log) Object.assign(s, e.s);
    if (d < OUT && s.did === null && m.was.p[a].mood === "sad") s.mood = "sad";
    const job = TRADES[s.trade], workId = JOBS[job][0], work = map.work[workId], home = "h" + r.home, spot = meetAt(g, day, eve.slot, eve.event, k);
    const go = path(home, work), out = path(work, spot), back = path(spot, home), v = r.speed;
    const reach = go.length / v, met = OUT + out.length / v, leave = eve.met + TALK, bed = leave + back.length / v;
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
    } else if (d < met) { step = (d - OUT) * v; place = along(out, step); place.x += side * Math.max(0, 1 - (out.length - step) / 3); moving = 1; doing = eve.event === "apart" ? "taking a walk alone" : `going to meet ${crew[mate].name}`; where = `on the way to ${map.meet[+spot.slice(1)]}`; }
    else if (d < leave) { const [x, z] = map.at[spot][0]; place = { x: x + side, z, yaw: eve.event === "apart" ? (hash(id, day, 51) % 628) / 100 : k ? -Math.PI / 2 : Math.PI / 2 }; doing = eve.event === "apart" ? "sitting out the evening alone" : `${d < eve.both ? "waiting for" : "with"} ${crew[mate].name}`; where = `at ${map.meet[+spot.slice(1)]}`; }
    else if (d < bed) { step = (d - leave) * v; place = along(back, step); place.x += side * Math.max(0, 1 - step / 3); moving = 1; doing = "walking home"; where = `on the way to ${map.homes[r.home][0]}`; }
    else { doing = "asleep"; where = `at home in ${map.homes[r.home][0]}`; }
    const yesterday = (day ? full(g, day - 1, m.before).log : []).filter((e) => e.k === a);
    // who they know, the closest first: as it was this morning, or as it is after this evening
    const w = log.some((e) => e.bonds) ? today.now : m.was, circle = [0, 1, 2, 3, 4, 5, 6, 7].filter((b) => b !== a).map((b) => { const i = AT[a][b], x = PEOPLE[g][b]; return { id: x, name: crew[x].name, couple: couple(id, x), near: w.near[i], apart: w.cross[i] > 0, lately: w.last[i] || "have worked the same hours for years", back: closest(w, b) === a }; }).sort((x, y) => y.near - x.near || x.id - y.id);
    const wish = s.wish || (d < eve.met ? newWish(g, a, day, m.was) : null);
    return { id, name: r.name, trait: r.trait, look: r.look, job, work: map.names[workId], level: levelOf(s.xp), home: map.homes[r.home], mood: s.mood, why: s.why, today: s.did, learned: s.learned, friend: circle[0], circle, mate: { id: mate, couple: couple(id, mate), name: crew[mate].name, because: eve.because, alone: eve.event === "apart" }, wish: wish && { ...wish, text: wishText(g, wish), name: wish.k === "peace" || wish.k === "friend" ? crew[PEOPLE[g][wish.to]].name : undefined }, word: s.word && day - s.word.day < 84 ? { id: s.word.with, name: crew[s.word.with].name, couple: couple(id, s.word.with), event: s.word.event, ago: day - s.word.day, on: s.word.day / 12 } : null, mind: s.mind && day - s.mind.day < 12 ? { ...s.mind, ago: day - s.mind.day, name: s.mind.to === undefined ? undefined : crew[PEOPLE[g][s.mind.to]].name, to: undefined } : null, turned: s.turned && day - s.turned.day < 84 ? { ...s.turned, ago: day - s.turned.day } : null, deeds: s.deeds.map((x) => ({ ...x, ago: day - x.day })), next: d < OUT ? "finish my work" : d < leave ? "walk home" : "sleep", doing, where, place, moving, step, speed: v, day: day + 1,
      late: reach > OUT - 300 || bed > DAY, talk: d >= eve.met && d < leave && eve.event !== "apart" ? { event: eve.event, since: d - eve.met, first: eve.first, k, g, day, a } : null, news: [...yesterday, ...log].filter((e) => e.text).slice(-4).reverse().map((e) => e.text) };
  }
  // ---- what two friends say when they meet (what they say to a player is in talk.js)
  const CHAT = {
    joy: ["How was your day?", "Better now.", "Remember that old joke?", "I still laugh at it."], joy2: ["You are late.", "You are early.", "Same as always, then.", "Same as always."], joy3: ["Look at the lights.", "They do that every night.", "And I like it every night.", "So do I."],
    row: ["You never listen.", "Neither do you!", "I came here to rest, not to argue.", "Then why did you start?", "I did not start it.", "Of course not. You never do.", "Fine.", "Fine."], peace: ["I am sorry.", "So am I.", "Friends again?", "Always."], lesson: ["Let me show you something.", "Do it again, slowly.", "Like this?", "Exactly like that."],
    fresh: ["I see you every day.", "And we never talk.", "We are talking now.", "So we are."], word: ["Someone told me you miss our talks.", "Someone told me the same about you.", "Is it true?", "Maybe. Sit down."],
  };
  // what two people say in one evening: how they are with each other first, then what is true of their day, their wishes and the people they know
  const spoken = new Map();
  function script(g, day) {
    const key = g + ":" + day; if (spoken.has(key)) return spoken.get(key); if (spoken.size > 5) spoken.clear();
    const m = at(g, day), today = full(g, day, m.was), out = [];
    today.eve.forEach((e, a) => {
      if (e.k || e.event === "apart") return; const b = SEAT[e.mate], two = e.first ? [b, a] : [a, b], q = two.map((x) => today.now.p[x]), old = two.map((x) => m.was.p[x]), l = [...CHAT[e.because === "word" && e.event !== "row" ? "word" : e.fresh ? "fresh" : e.event === "joy" ? pick(["joy", "joy2", "joy3"], a, b, day) : e.event]], third = [0, 1, 2, 3, 4, 5, 6, 7].filter((x) => x !== a && x !== b)[hash(a + b * 8, day, 71) % 6], c = crew[PEOPLE[g][third]].name, ea = today.eve[third];
      if (e.event !== "row") {
        l.push(`I ${q[0].did} today.`, q[1].mood === "tired" || q[1].why === "a job went wrong" ? "I wish my day went like that." : `And I ${q[1].did}.`);
        l.push(`Have you seen ${c}?`, ea.event === "row" ? `${c} is arguing with ${crew[ea.mate].name}. I heard them.` : ea.event === "apart" ? `${c} is sitting alone tonight.` : `With ${crew[ea.mate].name}, I think.`);
        const x = old[0].wish || q[0].wish, y = old[1].wish || q[1].wish; if (x) l.push(`I wish ${wishText(g, x).replace(crew[PEOPLE[g][two[1]]].name, "you")}.`, y ? `And I wish ${wishText(g, y).replace(crew[PEOPLE[g][two[0]]].name, "you")}.` : "You will get there.");
      }
      out[a] = out[b] = { l, first: two[0] };
    });
    spoken.set(key, out); return out;
  }
  /** What a resident is saying at this moment, or nothing. A line stays for 6 seconds; after every four there is a quiet while. */
  const line = (s) => { if (!s.talk) return ""; const { g, day, a, since } = s.talk, { l, first } = script(g, day)[a], n = Math.floor(since / 6), turn = n % 7; if (turn > 3) return ""; const i = Math.floor(n / 7) * 4 + turn, at = i % l.length; return (at & 1 ? a !== first : a === first) ? l[at] : ""; };
  /** What goes through someone's head on the way home, for those who walk close by: a part of it at a time. */
  const thought = (s) => { if (!s.mind || s.mind.ago || s.doing !== "walking home") return ""; const l = s.mind.text.match(/[^.?!]+[.?!]/g).map((x) => x.trim()), n = Math.floor(s.step / s.speed / 7) - 7; return n < 0 ? "" : l[n % (l.length + 4)] || ""; }; // then a few quiet steps
  // ---- what a resident knows of itself. Each morning it has a guess whom it will spend the evening with, from what it wants
  // and whom it likes. It does not see the plan the city works out from everybody's wishes, so it can be wrong, and it can
  // tell how often. The rest is counted from its own last days, not from how it is described.
  const SPAN = 36, mirrors = new Map(); // three days for the player
  const guess = (w, a) => { const s = w.p[a], m = s.mind, x = s.wish; return m && /sorry|miss/.test(m.k) ? m.to : x && /peace|friend/.test(x.k) ? x.to : [0, 1, 2, 3, 4, 5, 6, 7].filter((b) => b !== a && !w.cross[AT[a][b]]).sort((p, q) => w.near[AT[a][q]] - w.near[AT[a][p]] || p - q)[0] ?? closest(w, a); };
  function mirror(g, day) {
    const key = g + ":" + day, had = mirrors.get(key); if (had) return had; if (mirrors.size > 5) mirrors.clear();
    const from = Math.max(0, day - SPAN), list = kept.get(g) || [], near = list[Math.min(list.length - 1, from >> 7)]; let w = near && near.day <= from ? near.was : start(g), n = near && near.day <= from ? near.day : 0; for (; n < from; n++) w = live(g, n, w, false).now;
    const out = PEOPLE[g].map(() => ({ days: 0, right: 0, good: 0, rows: 0, sorry: 0, alone: 0, people: new Set() }));
    for (; n < day; n++) { const d = live(g, n, w, false); d.eve.forEach((e, a) => { const o = out[a], b = SEAT[e.mate]; o.days++; if (guess(w, a) === b) o.right++; if (d.now.p[a].xp !== w.p[a].xp) o.good++; if (e.event === "row") o.rows++; if (e.event === "peace") o.sorry++; if (e.event === "apart") o.alone++; else o.people.add(b); }); w = d.now; }
    mirrors.set(key, out); return out;
  }
  /** What a resident can tell about itself now, or nothing before it has lived ten days. */
  function self(id, t) {
    const r = crew[id], g = r.shift, a = SEAT[id], day = Math.min(FAR, dayOf(r, t)); if (day < 10) return null;
    const o = mirror(g, day)[a], m = at(g, day), b = guess(m.was, a), mate = into(r, t) < OUT ? null : full(g, day, m.was).eve[a].mate;
    return { ...o, people: o.people.size, guess: crew[PEOPLE[g][b]].name, was: mate === null ? null : crew[mate].name, right10: Math.round(o.right / o.days * 10) };
  }
  /** The news of the city: what happened in the last two of their days, the most telling first. on: seconds ago; ids: who. */
  function news(t, most = 6) {
    const out = [];
    for (let g = 0; g < SHIFTS; g++) { const r = crew[PEOPLE[g][0]], day = Math.min(FAR, dayOf(r, t)); if (day < 0) continue; const m = at(g, day);
      for (const [n, was] of [[day, m.was], [day - 1, m.before]]) { if (n < 0 || !was) continue; const f = full(g, n, was), began = START + g * (DAY / 3) + n * DAY, id = (a) => PEOPLE[g][a], name = (a) => crew[id(a)].name, put = (at, weight, ids, text, extra) => { const ago = t - began - at; if (ago >= 0 && ago < DAY * 1.5) out.push({ ago, weight, ids, text, ...extra }); };
        f.eve.forEach((e, a) => { if (e.k) return; const b = SEAT[e.mate], pair = [id(a), id(b)], both = `${name(a)} and ${name(b)}`; if (e.event === "peace") put(e.met + 600, e.because === "word" ? 9 : 7, pair, `${both} made peace`, { couple: e.because === "word" ? couple(...pair) : -1, on: n / 12 }); else if (e.event === "row") put(e.met + 600, 6, pair, `${both} ${e.said}`); else if (e.fresh) put(e.met + 600, 3, pair, `${both} spent a first evening together`); else if (e.event === "joy") put(e.met + 600, 1, pair, `${both} ${e.said}`); });
        for (const x of f.log) if (x.text) { if (/^took up/.test(x.text)) put(x.at, 8, [id(x.k)], `${name(x.k)} ${x.text}`); else if (/^saw a wish/.test(x.text)) put(x.at, 5, [id(x.k)], `${name(x.k)} ${x.text}`); else if (/reached level (\d)/.test(x.text)) put(x.at, 4 + (/level 9/.test(x.text) ? 4 : 0), [id(x.k)], `${name(x.k)} reached ${/level \d/.exec(x.text)[0]}`); } } }
    return out.sort((x, y) => y.weight - x.weight || x.ago - y.ago || x.ids[0] - y.ids[0]).filter((x, i, l) => l.slice(0, i).filter((y) => y.weight === x.weight).length < 2).slice(0, most).sort((x, y) => x.ago - y.ago);
  }
  return { DAY, START, crew, ready, hear, couple, carried, quarrels, news, state, line, thought, self, path, hash, count: crew.length };
};
if (typeof module !== "undefined") module.exports = RESIDENT_LIFE;
