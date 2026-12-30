// The residents in the city: their bodies (Svarga's own avatars), names, words, and the panel about them.
// svarga-smaran.js is not touched; this uses the same small API (globalThis.SVARGA_API). life.js says who is where.
(() => {
  "use strict";
  function begin(api) {
    if (!api || !api.makeAvatar || globalThis.SVARGA_RESIDENTS) return;
    const L = RESIDENT_LIFE(RESIDENT_MAP), PLAY = RESIDENT_PLAY(L), TALK = RESIDENT_TALK(L, RESIDENT_MAP, PLAY), doc = document, el = (tag, parent, text, cls) => { const x = doc.createElement(tag); if (text) x.textContent = text; if (cls) x.className = cls; if (parent) parent.append(x); return x; };
    const clock = () => Date.now() / 1000 + (globalThis.SVARGA_CLOCK_OFFSET || 0), inCity = () => { const c = api.current?.(); return !c || c === api.world; };
    const SEE = 75, MOST = 10; // how far a resident is drawn, and how many at once (phones)
    const css = el("style", doc.head);
    css.textContent = `#svResidents{position:fixed;inset:0;pointer-events:none;overflow:hidden}
#svResidents button{position:absolute;left:0;top:0;pointer-events:auto;max-width:62vw;font:600 12px/1.25 Space,system-ui,sans-serif;color:#fff3dc;background:#3a1d14e6;border:1px solid #e0a35e99;border-radius:8px;padding:4px 8px;text-align:center;cursor:pointer}
#svResidents small{display:block;font-weight:500;color:#f0c79a;font-size:11px}#svResidents b{display:block;font-weight:500;max-width:220px;white-space:normal}
.clean #svResidents{opacity:0;visibility:hidden}#svResidents button:focus-visible{outline:2px solid #ffe0a6}
#residentPanel .rBody{padding:14px var(--pad,18px);overflow:auto;overscroll-behavior:contain}#residentPanel p{margin:0 0 10px;line-height:1.45}
#residentPanel .rRow{display:flex;gap:10px;align-items:center;width:100%;min-height:52px;text-align:left;padding:8px 12px;margin:0 0 6px;border-radius:12px}#residentPanel .rRow span{flex:1;min-width:0}#residentPanel .rRow small{display:block;opacity:.75;font-weight:400}
#residentPanel .rAsk{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}#residentPanel .rAsk button,#residentPanel .rRow{border:1px solid #e0a35e66;background:#3a1d1466}#residentPanel .rAsk button{min-height:44px;padding:8px 12px;border-radius:12px}#residentPanel .rAsk button.primary{background:#e0a35e;color:#2a130b;font-weight:700}
#residentPanel .rTalk{display:flex;flex-direction:column;gap:8px;margin:0 0 12px}#residentPanel .rTalk p{margin:0;padding:10px 12px;border-radius:12px;max-width:88%}#residentPanel .rThem{align-self:flex-start;background:#3a1d1466;border:1px solid #e0a35e66}#residentPanel .rTalk .rNote{align-self:center;text-align:center;max-width:100%;font-size:13px;opacity:.85;padding:2px 8px}#residentPanel .rMe{align-self:flex-end;background:#e0a35e;color:#2a130b}
#residentPanel .rHint{font-size:13px;opacity:.85}#residentPanel h3{margin:14px 0 6px;font-size:15px}#residentPanel ul{margin:0;padding-left:18px;line-height:1.5}#residentPanel [hidden]{display:none!important}`;
    const layer = el("div"); layer.id = "svResidents"; (doc.getElementById("smaranTags") || doc.getElementById("pins") || doc.body.firstChild).after(layer);
    const shown = new Map(); // id -> { body, tag, x, z, yaw, walk, time, phase }
    function drop(id) { const a = shown.get(id); if (!a) return; a.body.remove(); a.tag.remove(); shown.delete(id); }
    // ---- the panel
    const veil = doc.getElementById("veil"), panel = el("section", veil, null, "panel"); panel.id = "residentPanel"; panel.hidden = true;
    panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "true"); panel.setAttribute("aria-labelledby", "residentTitle");
    const head = el("div", panel, null, "panelhead"), title = el("h2", head, "Residents"); title.id = "residentTitle";
    const shut = el("button", head, "\u00D7", "close"); shut.type = "button"; shut.setAttribute("aria-label", "Close"); shut.onclick = () => api.close();
    const body = el("div", panel, null, "rBody"); let open = null, live = null;
    const button = (parent, text, go, cls) => { const b = el("button", parent, text, cls); b.type = "button"; b.onclick = go; return b; };
    const cap = (s) => s[0].toUpperCase() + s.slice(1);
    const ago = (s) => (s < 90 ? "just now" : s < 5400 ? `${Math.round(s / 60)} minutes ago` : `${Math.round(s / 3600)} hours ago`);
    // peace after a word a player carried is told with that player's name, when the city knows it
    const newsText = (n) => { if (!(n.couple >= 0)) return n.text; const c = people()?.carriers?.[n.couple]; return `${n.text}, after ${c && c.day === n.on ? c.name : "a player"} carried a word between them`; };
    function list() {
      open = "all"; live = null; title.textContent = "Residents of Svarga"; body.replaceChildren(); body.scrollTop = 0;
      el("p", body, "AI residents who live and work here. Their lives go on whether anyone is watching or not. A Svarga day is two hours.");
      const t = clock(), c = api.camera.position, rows = L.crew.map((r) => L.state(r.id, t)).map((s) => ({ s, far: s.place ? Math.hypot(s.place.x - c.x, s.place.z - c.z) : 1e9 })).sort((a, b) => a.far - b.far || a.s.id - b.s.id);
      const told = L.news(t); if (told.length) { el("h3", body, "News of the city"); const list = el("div", body, null, "rNews"); for (const n of told) { const b = button(list, null, () => one(n.ids[0]), "rRow"), x = el("span", b, newsText(n) + "."); el("small", x, ago(n.ago)); } }
      const need = globalThis.SVARGA_SMARAN?.wordsOpen?.() ? L.quarrels(t).slice(0, 4) : []; if (need.length) { el("h3", body, "Who needs a word"); el("p", body, me()?.name ? "Go to one of them, and carry a word to the other. You have one a day, and it counts tomorrow." : "Sign in to carry a word between two of them. You have one a day, and it counts tomorrow.", "rHint"); const list = el("div", body, null, "rNews"); for (const n of need) { const b = button(list, null, () => one(n.ids[0], n.ids[1]), "rRow"), x = el("span", b, n.text + "."); el("small", x, n.carried ? "Somebody has carried a word today. See tomorrow" : "Not talking"); } }
      if (told.length || need.length) el("h3", body, "Everyone, the nearest first"); const lines = [];
      for (const { s } of rows) { const b = button(body, null, () => one(s.id), "rRow"), name = el("span", b), text = doc.createTextNode(""); name.append(text); lines.push({ id: s.id, text, small: el("small", name) }); }
      let shownAt = 0; live = () => { const t = clock(); if (Math.abs(t - shownAt) < 2) return; shownAt = t; for (const l of lines) { const s = L.state(l.id, t), a = `${s.name}, ${s.job}`, b = `${cap(s.doing)}, ${s.where}`; if (l.text.data !== a) l.text.data = a; if (l.small.textContent !== b) l.small.textContent = b; } }; // the list keeps up while it is open
      live();
    }
    function one(id, toward) {
      open = id; let s = L.state(id, clock()); title.textContent = s.name; body.replaceChildren(); body.scrollTop = 0;
      const now = el("p", body), about = el("p", body), talk = el("div", body, null, "rTalk"); talk.setAttribute("role", "log"); talk.setAttribute("aria-live", "polite"); talk.setAttribute("aria-label", "Talk with " + s.name);
      const asks = el("div", body, null, "rAsk"), met = remembered(id), c = { t: clock(), seen: met, carry: carried.get(id), asked: [], people: people(), about: toward, tables: ["ludo", ...(globalThis.SVARGA_SMARAN?.carroms?.() ? ["carroms"] : [])] }; let awake = null;
      const speak = (text, me) => { el("p", talk, text, me ? "rMe" : "rThem"); while (talk.children.length > 6) talk.firstChild.remove(); }; // the last three questions stay in view
      const offer = (last, meet) => {
        asks.replaceChildren(); s = L.state(id, c.t = clock()); awake = s.doing !== "asleep"; if (!awake) return;
        for (const a of TALK.asks(s, c, last)) button(asks, a.text, () => {
          s = L.state(id, c.t = clock()); if (s.doing === "asleep") return live();
          const r = TALK.reply(a.key, s, c), from = c.carry; speak(a.text, true); speak(r.text);
          if (r.word >= 0 && globalThis.SVARGA_SMARAN?.carryWord) globalThis.SVARGA_SMARAN.carryWord(r.word).then((x) => { if (x === "kept") globalThis.SVARGA_SMARAN.readWords?.(); const t = TALK.given(x, s, from); if (t && open === id && talk.isConnected) { el("p", talk, t, "rNote"); asks.scrollIntoView({ block: "nearest" }); } }).catch(() => {}); c.asked.push(a.key); if (r.carry) carried.set(r.to, r.carry); if (a.key === "message") { carried.delete(id); c.carry = undefined; }
          remember(id, TALK.note(s, met, a.key)); offer(a.key, r.meet); asks.querySelector("button")?.focus({ preventScroll: true }); talk.lastChild.previousSibling.scrollIntoView({ block: "nearest" }); asks.scrollIntoView({ block: "nearest" });
        });
        if (last && TALK.table(last)) button(asks, "Go to the table", () => { api.close(); globalThis.SVARGA_SMARAN?.playWith?.(last, id); }, "primary");
        if (meet !== undefined && (meet !== s.friend.id || toward !== undefined)) button(asks, "Meet " + L.crew[meet].name, () => one(meet), "primary");
      };
      speak(s.doing === "asleep" ? `${s.name} is asleep.` : TALK.greet(s, met, me())); offer();
      const acts = el("div", body, null, "rAsk"), go = button(acts, "Go to " + s.name, () => visit(id), "primary"); button(acts, "Meet " + s.friend.name, () => one(s.friend.id)); button(acts, "All residents", list);
      const h = el("h3", body, "Lately"), news = el("ul", body); let last = "";
      live = () => {
        s = L.state(id, clock()); const k = [s.doing, s.where, s.level, s.job, s.mood, s.why, s.wish && s.wish.text, s.news].join("|"); if (k === last) return; last = k;
        now.textContent = `${cap(s.doing)}, ${s.where}.`; about.textContent = `AI resident. ${cap(s.job)}, level ${s.level}. ${cap(s.trait)}. Lives at ${s.home[0]} in ${s.home[1]}. Feeling ${s.mood}, because ${s.why}.${s.wish ? ` Wishes ${s.wish.text}.` : ""}`;
        if (awake !== (s.doing !== "asleep")) { speak(s.doing === "asleep" ? `${s.name} is asleep.` : TALK.greet(s, met, me())); offer(); } go.hidden = !s.place; h.hidden = !s.news.length; news.replaceChildren(...s.news.map((n) => el("li", null, cap(n))));
      };
      live();
    }
    // what a resident remembers of this player: how often they talked, and what about. Kept in this browser only.
    const carried = new Map(), people = () => { try { return globalThis.SVARGA_SMARAN.people(); } catch { return undefined; } }, me = () => people()?.me; let book = null, bookOf = null; // each player who signs in on this device has a book of their own
    const KEY = () => "svarga.residents.met" + (me()?.name ? "." + me().name : ""); // carried: messages between friends, for this visit
    const pages = () => { if (!book || bookOf !== KEY()) { bookOf = KEY(); try { book = JSON.parse(localStorage.getItem(bookOf)) || {}; } catch { book = {}; } if (typeof book !== "object" || Array.isArray(book)) book = {}; } return book; };
    const remembered = (id) => { const m = pages()[id]; return m && (m.n > 0 || m.games) && typeof m.job === "string" ? { ...m } : undefined; };
    const remember = (id, m) => { pages()[id] = m; try { localStorage.setItem(bookOf, JSON.stringify(book)); } catch { /* private window: remembered until it closes */ } };
    const showPanel = (id) => { if (id === undefined) list(); else one(id); api.show("residentPanel"); };
    function visit(id) {
      const t = clock(), s = L.state(id, t); if (!s.place) return;
      let best = api.places.enter, d = 1e9; for (const p of Object.values(api.places)) if (p && p.p && p.style !== "home" && p.p[1] < 1.3) { const q = Math.hypot(p.p[0] - s.place.x, p.p[2] - s.place.z); if (q < d) { d = q; best = p; } }
      api.visit(best); // the city's own way of moving a player, then beside the resident
      // in front of someone alone, behind someone walking; beside two friends who are talking, so both are in view
      const step = 3.2, c = api.camera, mate = s.talk ? L.state(s.mate.id, t).place : null, tx = mate ? (s.place.x + mate.x) / 2 : s.place.x, tz = mate ? (s.place.z + mate.z) / 2 : s.place.z, face = s.place.yaw + (mate ? Math.PI / 2 : s.moving ? Math.PI : 0); let yaw = null;
      for (const turn of mate ? [0, 4, 1, 7, 3, 5, 2, 6] : [0, 1, 7, 2, 6, 3, 5, 4]) { const a = face + turn * Math.PI / 4; const x = tx + Math.sin(a) * step, z = tz + Math.cos(a) * step; if (free(x, z) && Math.abs(ground(x, z) - ground(tx, tz)) < 1) { yaw = a; break; } }
      if (yaw === null) { c.rotation.y = Math.atan2(c.position.x - tx, c.position.z - tz); return; } // no clear spot beside them: stay where the city put the player, and look their way
      c.position.x = tx + Math.sin(yaw) * step; c.position.z = tz + Math.cos(yaw) * step; c.position.y = api.eye + ground(c.position.x, c.position.z); c.rotation.y = yaw; c.rotation.x = 0;
    }
    // ---- at the game tables. While a resident sits at this player's table, they are not in the street as well
    const away = new Set();
    function ludo(first) {
      const l = PLAY.four(clock(), first); if (l.length < 3) return null;
      let see = PLAY.watch(0), said = null, quiet = 0; const tell = (p, what, now) => { said = { p, text: PLAY.line(l[p - 1], what), until: now + 4500 }; quiet = now + 6000; };
      const sit = () => { for (const s of l) away.add(s.id); }; sit();
      return {
        names: l.map((s) => s.name), looks: l.map((s) => s.look), tastes: l.map((s) => PLAY.taste(s)),
        again() { see = PLAY.watch(0); said = null; quiet = 0; sit(); },
        // the table as it stands, many times a second: at most one of them speaks, and not all the time
        see(seats, winner, now) {
          const e = see(seats, winner); if (!said && !quiet) tell(1 + Math.floor(now) % 3, "start", now);
          if (e && (now > quiet || winner !== null)) tell(e.p, e.what, now);
          if (e && winner !== null) for (const s of l) remember(s.id, PLAY.after(remembered(s.id) || { ...TALK.note(s, null), n: 0 }, "ludo", winner === 0));
        },
        says: (p, now) => (said && said.p === p && now < said.until ? said.text : ""),
        leave() { for (const s of l) away.delete(s.id); },
      };
    }
    const rivals = (first) => PLAY.rivals(clock(), first).map((s) => ({ id: s.id, name: s.name, level: PLAY.hand(s.id), skill: PLAY.skill(s), start: PLAY.line(s, "start"), won: PLAY.line(s, "won"), lost: PLAY.line(s, "lost"), ended: (won) => remember(s.id, PLAY.after(remembered(s.id) || { ...TALK.note(s, null), n: 0 }, "carroms", won)) }));
    const ground = (x, z) => api.world.terrain?.land?.(x, z) ?? 0;
    // every wall and prop of the city, for standing clear of them and for seeing past them
    let walls = null; const allWalls = () => walls || (walls = [...new Set(Object.values(api.places).flatMap((p) => (p && p.d && p.d.blocks) || []))].filter((w) => w.h > 0.135));
    const free = (x, z) => { const y = ground(x, z); return !allWalls().some((w) => w.y < y + 1.27 && x > w.l - 0.5 && x < w.r + 0.5 && z > w.b - 0.5 && z < w.t + 0.5); };
    // is something tall between the player and a resident? then the label must not show, or take a tap
    let tall = null;
    function hidden(x, z) {
      const e = api.camera.position, dx = x - e.x, dz = z - e.z, top = ground(x, z) + 1.5;
      for (const w of tall || (tall = allWalls().filter((w) => w.h > 1))) {
        if (w.y + w.h < Math.max(e.y, top) || w.y > Math.min(e.y, top)) continue; let a = 0.02, b = 0.98;
        for (const [o, d, lo, hi] of [[e.x, dx, w.l, w.r], [e.z, dz, w.b, w.t]]) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) { a = 2; break; } continue; } const p = (lo - o) / d, q = (hi - o) / d; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)); }
        if (a < b) return true;
      }
      return false;
    }
    // ---- every frame
    let sits = []; // the buttons to sit at a table: no label goes over them
    let hail = null; const hailed = new Map(); // one resident at a time says a word to a player who comes close, and not again for five minutes
    let then = performance.now(), look = 0, near = [], bad = false;
    function frame(ms) {
      if (bad) return; requestAnimationFrame(frame);
      const dt = Math.min(0.1, (ms - then) / 1000); then = ms;
      if (doc.hidden) return;
      const here = inCity(); layer.hidden = !here; if (!here) { for (const id of [...shown.keys()]) drop(id); near = []; look = 0; return; }
      try { if (L.ready(clock(), 4)) draw(ms, dt); } catch (e) { bad = true; for (const id of [...shown.keys()]) drop(id); console.warn("Residents", e); }
    }
    function draw(ms, dt) {
      const t = clock(), eye = api.camera.position, cam = api.world.renderCamera || api.camera;
      if (ms - look > 500) { // who is near: twice a second is enough
        look = ms; sits = [...doc.querySelectorAll(".tableSit")].filter((b) => !b.hidden && b.offsetWidth).map((b) => b.getBoundingClientRect()); near = L.crew.map((r) => ({ id: r.id, s: L.state(r.id, t) })).filter((n) => n.s.place && !away.has(n.id)).map((n) => ({ ...n, far: Math.hypot(n.s.place.x - eye.x, n.s.place.z - eye.z) })).filter((n) => n.far < SEE).sort((a, b) => a.far - b.far).slice(0, MOST).map((n) => n.id);
        for (const id of [...shown.keys()]) if (!near.includes(id)) drop(id);
        for (const id of near) { const a = shown.get(id); if (a) a.behind = hidden(a.x, a.z); }
        if (!panel.hidden && !veil.hidden && live) live();
      }
      const labels = [];
      if (hail && ms > hail.until) hail = null;
      for (const id of near) {
        const s = L.state(id, t); if (!s.place) { drop(id); continue; }
        let a = shown.get(id);
        if (!a) { a = { body: api.makeAvatar(s.look), tag: el("button", layer), x: s.place.x, z: s.place.z, yaw: s.place.yaw, walk: 0, time: id * 1.7, phase: 0, behind: hidden(s.place.x, s.place.z) }; a.tag.type = "button"; a.tag.onclick = () => showPanel(id); shown.set(id, a); }
        const k = 1 - Math.exp(-dt * 8), jump = Math.hypot(s.place.x - a.x, s.place.z - a.z) > 6, px = a.x, pz = a.z;
        a.x = jump ? s.place.x : a.x + (s.place.x - a.x) * k; a.z = jump ? s.place.z : a.z + (s.place.z - a.z) * k;
        const turn = !s.moving && !s.talk && Math.hypot(eye.x - a.x, eye.z - a.z) < 4 ? Math.atan2(eye.x - a.x, eye.z - a.z) : s.place.yaw; // someone standing turns to a player who comes close
        a.yaw += Math.atan2(Math.sin(turn - a.yaw), Math.cos(turn - a.yaw)) * (1 - Math.exp(-dt * 6));
        const step = jump ? 0 : Math.hypot(a.x - px, a.z - pz); a.walk += ((s.moving ? 1 : 0) - a.walk) * (1 - Math.exp(-dt * 9)); a.time += dt; a.phase += step / a.body.cycle(0);
        const r = a.body.root; r.position.set(a.x, ground(a.x, a.z), a.z); r.rotation.y = a.yaw;
        const busy = s.doing === "working" && !s.moving ? ((a.time * 0.22 + id * 0.37) % 1.6) : 0; // hands busy at work, now and then
        a.body.pose(a.time, a.phase, a.walk, busy > 0 && busy < 1 ? busy : 0, 0, 0);
        const p = r.position.clone(); p.y += 2.05 / api.scale; const far = p.distanceTo(cam.position); p.project(cam);
        if (a.behind || far > 45 || p.z > 1 || Math.abs(p.x) > 1.1 || Math.abs(p.y) > 1.1) { a.tag.style.display = "none"; continue; }
        a.tag.style.display = ""; a.tag.style.zIndex = String(1000 - Math.round(far * 10)); if (!hail && !s.talk && far < 5 && panel.hidden && ms - (hailed.get(id) ?? -1e9) > 300000 && s.doing !== "asleep") { hailed.set(id, ms); hail = { id, until: ms + 5000, text: TALK.passing(s, remembered(id), people()) }; }
        const said = hail && hail.id === id ? hail.text : far < 16 ? L.line(s) || L.thought(s) : "", sub = far < 14 ? s.doing : "", key = said + "|" + sub;
        if (a.key !== key) { a.key = key; a.tag.replaceChildren(s.name); if (said) el("b", a.tag, said); else if (sub) el("small", a.tag, cap(sub)); a.tag.setAttribute("aria-label", `${s.name}, AI resident, ${s.job}. Open`); }
        if (!a.size || a.sized !== key || a.wide !== innerWidth) { a.size = [a.tag.offsetWidth, a.tag.offsetHeight]; a.sized = key; a.wide = innerWidth; } // measured only when the words change
        labels.push({ a, far, x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight, w: a.size[0], h: a.size[1] });
      }
      // no label covers another: the nearest keeps its place over the head, the others move up out of its way
      const put = sits.map((q) => ({ x: q.left + q.width / 2, y: q.bottom, w: q.width, h: q.height })); labels.sort((m, n) => m.far - n.far || m.a.time - n.a.time);
      for (const l of labels) {
        l.x = Math.max(l.w / 2 + 6, Math.min(innerWidth - l.w / 2 - 6, l.x)); let y = l.y;
        for (let again = true, n = 0; again && n < 12; n++) { again = false; for (const o of put) if (Math.abs(o.x - l.x) < (o.w + l.w) / 2 + 4 && y > o.y - o.h - 4 && y - l.h < o.y + 4) { y = o.y - o.h - 5; again = true; } }
        l.a.up = (l.a.up ?? 0) + (y - l.y - (l.a.up ?? 0)) * (l.a.set ? 1 - Math.exp(-dt * 14) : 1); l.a.set = true; put.push({ x: l.x, y, w: l.w, h: l.h }); // it slides there, and does not jump
        l.a.tag.style.transform = `translate(${l.x.toFixed(1)}px,${(l.y + l.a.up).toFixed(1)}px) translate(-50%,-100%)`;
      }
    }
    requestAnimationFrame(frame);
    addEventListener("svarga-words", (e) => { try { L.hear(e.detail.idx, e.detail.bytes); if (!panel.hidden && !veil.hidden && live) live(); } catch (x) { console.warn("Residents", x); } }); // the words players carried
    globalThis.SVARGA_SMARAN?.readWords?.();
    // the Menu is made once the whole page is here, which can be a little later than this
    let looks = 0;
    const inMenu = () => { const row = doc.querySelector("#faMenu .faRow"); if (row) button(row, "Residents", () => showPanel(), "glass").id = "faResidents"; else if (looks++ < 240) setTimeout(inMenu, 500); };
    inMenu();
    globalThis.SVARGA_RESIDENTS = Object.freeze({ life: L, open: showPanel, visit, shown: () => [...shown.keys()], ludo, rivals, company: () => PLAY.four(clock()).map((s) => s.name) });
  }
  const go = () => begin(globalThis.SVARGA_API);
  if (globalThis.SVARGA_API) go(); else addEventListener("svarga-ready", () => setTimeout(go, 0), { once: true });
})();
