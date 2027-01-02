// The receptionist in every office lobby: an AI resident at the desk who tells people where to go. The city calls
// globalThis.SVARGA_RECEPTION when someone taps the desk (svarga/README.md, Lobbies). Answers come only from what the
// city knows: this building's floors, the places, the residents' lives, and a few facts below. Anything else gets a
// plain "I don't know". No language model, nothing sent anywhere.
const RECEPTION = (() => {
  "use strict";
  const care = typeof CARE === "function" ? CARE : require("./care.js"); // care.js: someone in trouble is answered first
  const NAMES = ["Kiran", "Noor", "Robin", "Arya", "Tenzin", "Jules", "Ira", "Sasha", "Avery", "Nikita", "Remy", "Suri", "Alex", "Jaya", "Morgan", "Deva", "Quinn", "Tara", "Rowan", "Anu", "Charlie", "Roshan", "Kai", "Mani"];
  const plain = (s) => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const FILLER = new Set("a an and any are at about can could do does find for from get give go going have hello hey hi how i in is it know like looking me meet my need of on or our people person place please reach see show some someone take tell thank thanks that the their them there these they this those to visit want way we what when where which who whose will with would you your".split(" "));
  const words = (s) => plain(s).split(" ").filter((w) => w && !FILLER.has(w));
  const list = (l) => (l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " and " + l.at(-1));
  const floorName = (n) => "floor " + n;
  /** How well a name fits a question: every word of the name that was said counts, a whole name counts most. */
  function fit(name, said, text) {
    const n = plain(name), l = n.split(" ").filter((w) => !FILLER.has(w)); if (!l.length) return 0;
    if ((" " + text + " ").includes(" " + n + " ")) return 10 + l.length;
    const hits = l.filter((w) => said.some((q) => q === w || q.length > 3 && w.length > 3 && (w.startsWith(q) || q.startsWith(w)))).length;
    const only = said.length > 0 && said.every((q) => l.some((w) => q === w)); // nothing but words of this name was said
    return only ? 3 : hits / l.length >= 0.5 ? hits / l.length * 5 : 0;
  }
  const best = (all, name, said, text, least = 2.5) => { const l = all.map((x) => ({ x, s: fit(name(x), said, text) })).filter((q) => q.s >= least).sort((a, b) => b.s - a.s); return l.length ? l.filter((q) => q.s === l[0].s).map((q) => q.x) : []; };
  const FACTS = [
    [/\b(office|offices|floor|space)\b.*\b(own|buy|rent|get|become|mine|open)\b|\b(own|buy|rent|get|open)\b.*\b(an? |my )?(office|offices|space)\b/, () => "An office has one owner, for good. It is never rented. I can't hand one out at this desk, but my board shows which ones are vacant. An owner signs in, opens My office, and adds a name, logo, picture and website. Then it shows on the board by itself."],
    [/\b(home|homes|house|villa|villas|apartment|residence)\b/, () => "Homes are earned. Win an online Ludo Freeflow match and you can claim a relic. The first 288 players with a relic each keep a home here, for good.", [["Play Ludo", { game: "ludo" }]]],
    [/\bludo\b/, () => "The Ludo table is in Solstice Plaza. You can play against bots or other people.", [["Play Ludo", { game: "ludo" }]]],
    [/\bcarr?om/, () => "The Carroms table is in Solstice Plaza, beside the Ludo table.", [["Go to the plaza", { place: "enter" }]]],
    [/\b(point|points|coins|credits)\b/, () => "You begin with 25 points. A new place gives 5, a delivery 20, and an online win at Ludo or Carroms 30. Points have no money value."],
    [/\b(relic|relics)\b/, () => "A relic is won in an online Ludo Freeflow match. The first one also brings a home in Svarga while they last."],
    [/\b(sign|signin|login|log|account|password)\b/, () => "Tap Sign in at the top left. You need a username and a password, nothing else. Please keep the password safe. I can't see it, and nobody at this desk will ask for it."],
    [/\b(roof|top)\b/, (b) => `Take the lift and choose R for the roof of ${b.name}.`],
    [/\b(lift|elevator|stairs)\b/, () => "The lift is right beside my board. Tap its doors, or tap an office on the board and it takes you there. G brings you back to me."],
    [/\b(who are you|your name|are you (an? )?(ai|human|real|robot|bot))\b/, (b) => `I'm ${b.host}, the AI receptionist at ${b.name}. I know this building, the city's places and its residents.`],
    [/\b(what (can|should|could) (i|we) do|things to do|what is there|what to do)\b/, () => "Play Ludo or Carroms in Solstice Plaza, walk through the districts, visit a museum or the beach, or meet our residents. They work, make friends and argue, all day long.", [["Play Ludo", { game: "ludo" }], ["Go to the plaza", { place: "enter" }]]],
    [/\b(help|what can you|can you)\b/, () => "Ask me who is on a floor, where a place in Svarga is, or what one of our residents is doing."],
    [/\b(thank|thanks|thank you)\b/, () => "You're welcome. Enjoy your visit."], [/\b(bye|goodbye|see you)\b/, () => "Goodbye. I'm here whenever you need me."], [/^(hi|hello|hey|namaste|good (morning|afternoon|evening))\b/, (b) => `Hello, and welcome to ${b.name}. Who are you looking for?`],
  ];
  /** b: { building, name, host, floors, places: [{ id, name }], residents: [state] }. Returns { text, go: [[label, target]] }. */
  const LOST = "I don't know that one.";
  function answer(question, b) { const a = find(question, b), hint = care(question) ? "" : care.hint(question, !a.text.startsWith(LOST)); return hint ? { ...a, text: a.text + hint } : a; }
  function find(question, b) {
    const text = plain(question), said = words(question); const trouble = care(question); if (trouble) return { text: trouble.say, go: [] };
    if (!text) return { text: "Yes?", go: [] };
    const taken = b.floors.filter((f) => !f.vacant), ride = (f) => ["Take me to floor " + f.level, { office: f.officeKey }];
    const about = (f) => ({ text: f.vacant ? `Floor ${f.level} is vacant. You can still go up and look around.` : `${f.name} is on floor ${f.level}.`, go: [ride(f)] });
    // a floor by its number, or an office by its key
    const key = b.floors.find((f) => text.replace(/ /g, "").includes(plain(f.officeKey).replace(/ /g, ""))); if (key) return about(key);
    const num = /\b(?:floor|level|storey)\s*(\d{1,3})\b|\b(\d{1,3})(?:st|nd|rd|th)?\s*(?:floor|level|storey)\b|^(\d{1,3})$/.exec(text);
    if (num) { const n = +(num[1] || num[2] || num[3]), f = b.floors.find((x) => x.level === n); return f ? about(f) : { text: `There is no office on floor ${n} here. Our offices are on floors ${b.floors[0].level} to ${b.floors.at(-1).level}.`, go: [] }; }
    const office = best(taken, (f) => f.name, said, text);
    if (office.length === 1) return about(office[0]);
    if (office.length > 1) return { text: `More than one fits: ${list(office.slice(0, 4).map((f) => `${f.name} on floor ${f.level}`))}.`, go: office.slice(0, 3).map(ride) };
    if (/\b(vacant|empty)\b/.test(text)) { const v = b.floors.filter((f) => f.vacant); return { text: v.length ? `${v.length === b.floors.length ? "All our offices are" : v.length === 1 ? "One office is" : v.length + " offices are"} vacant${v.length === b.floors.length ? "" : `: ${v.length === 1 ? "" : "floors "}${list(v.slice(0, 12).map((f) => (v.length === 1 ? "floor " : "") + f.level))}`}.` : "Every office here is taken.", go: v.length ? [ride(v[0])] : [] }; }
    // a resident of the city, or one of its places: a whole name beats part of one
    const who = b.residents.find((r) => said.includes(plain(r.name))); if (who) return { text: `${who.name} is our ${who.job}. Right now: ${who.doing}, ${who.where}.`, go: who.id === undefined ? [] : [["Go to " + who.name, { resident: who.id }]] };
    const whole = b.places.filter((p) => (" " + text + " ").includes(" " + plain(p.name) + " ")); if (whole.length) return there(whole, b);
    for (const [test, say, go] of FACTS) if (test.test(text)) return { text: say(b), go: go || [] };
    if (/\b(offices?|companies|company|tenants?|board|directory|floors?|building|everyone|everybody)\b|\bwho\b.*\b(here|inside|works?|working)\b/.test(text)) return { text: taken.length ? `${taken.length} of our ${b.floors.length} offices ${taken.length === 1 ? "is" : "are"} taken: ${list(taken.slice(0, 6).map((f) => `${f.name} on floor ${f.level}`))}${taken.length > 6 ? ", and more on the board" : ""}.` : `Nobody has moved in yet. All ${b.floors.length} offices are vacant.`, go: taken.slice(0, 3).map(ride) };
    const place = best(b.places, (p) => p.name, said, text); if (place.length) return there(place, b);
    return { text: LOST + " I know the offices in this building, the places in Svarga and our residents. Try a name, or a floor number.", go: [] };
  }
  function there(l, b) {
    if (l.length === 1 && plain(l[0].name) === plain(b.name)) return { text: `You're in ${b.name} already. Welcome.`, go: [] };
    return { text: l.length === 1 ? `${l[0].name} is in Svarga. I can take you there.` : `Did you mean ${list(l.slice(0, 3).map((p) => p.name)).replace(/ and (?=[^,]*$)/, " or ")}?`, go: l.slice(0, 3).map((p) => ["Go to " + p.name, { place: p.id }]) };
  }
  return { answer, host: (n) => NAMES[(n - 1 + NAMES.length) % NAMES.length], floorName };
})();
if (typeof module !== "undefined") module.exports = RECEPTION;
(() => {
  "use strict";
  if (typeof document === "undefined") return;
  function begin(api) {
    if (!api || !api.show || globalThis.SVARGA_RECEPTION) return;
    const doc = document, veil = doc.getElementById("veil"); if (!veil) return;
    const el = (tag, parent, text, cls) => { const x = doc.createElement(tag); if (text) x.textContent = text; if (cls) x.className = cls; if (parent) parent.append(x); return x; };
    const button = (parent, text, go, cls) => { const b = el("button", parent, text, cls); b.type = "button"; b.onclick = go; return b; };
    el("style", doc.head, `#deskPanel{display:flex;flex-direction:column;background:#fff6e4;color:#30271f;border:0;text-shadow:none;max-height:min(84dvh,640px)}#deskPanel[hidden]{display:none!important}
#deskPanel .panelhead{border-color:#c6b494}#deskPanel h2{font-size:21px}#deskPanel h2 small{display:block;font:500 13px Space,system-ui,sans-serif;color:#5d5140;margin-top:2px}#deskPanel .close{background:#e5d9bf;color:#31271f;font-size:26px}
#deskTalk{flex:1;min-height:130px;overflow:auto;overscroll-behavior:contain;padding:14px 16px;display:flex;flex-direction:column;gap:8px}
#deskTalk p{margin:0;padding:9px 13px;border-radius:14px;max-width:88%;font-size:16px;line-height:1.4;overflow-wrap:anywhere}#deskTalk .her{align-self:flex-start;background:#ecdfc6;border-bottom-left-radius:4px}#deskTalk .me{align-self:flex-end;background:#273e3d;color:#fff5da;border-bottom-right-radius:4px}
#deskPanel .deskRow{display:flex;flex-wrap:wrap;gap:8px}#deskPanel .deskRow button{min-height:44px;padding:8px 13px;border-radius:12px;background:#fffdf7;color:#273e3d;border:1px solid #baa789;font-size:15px;text-align:left}#deskTalk .deskRow button{background:#273e3d;color:#fff5da;border-color:#273e3d}
#deskAsk{padding:10px 16px 0}#deskForm{display:flex;gap:8px;padding:10px 16px 14px}#deskForm input{flex:1;min-width:0;height:46px;border:1px solid #baa789;border-radius:12px;background:#fff;color:#271d17;padding:0 13px;font-size:16px;user-select:text}#deskForm button{height:46px;padding:0 16px;border-radius:12px;background:#273e3d;color:#fff5da;font-size:15px}
#deskHelp{flex:none;margin:0;padding:9px 16px;border-bottom:1px solid #c6b494;font-size:13px;line-height:1.35;color:#5d5140}
#deskPanel button:focus-visible,#deskPanel input:focus-visible{outline:2px solid #ac7534;outline-offset:2px}
#deskPanel{overflow:hidden}#deskPanel .panelhead,#deskAsk,#deskForm{flex:none}
#deskPanel.short #deskAsk{display:none}#deskPanel.short #deskTalk{min-height:0} /* a phone with its keyboard open: the help line, the talk and the box come first */
#deskPanel.tiny .panelhead{padding:2px 8px 2px 12px;min-height:0}#deskPanel.tiny h2{font-size:14px}#deskPanel.tiny h2 small{display:none}#deskPanel.tiny .close{height:28px;width:34px;min-height:0;font-size:18px}#deskPanel.tiny #deskHelp{padding:2px 12px;font-size:11.5px;line-height:1.25}#deskPanel.tiny #deskTalk{padding:2px 12px}#deskPanel.tiny #deskForm{padding:4px 12px}#deskPanel.tiny #deskForm input,#deskPanel.tiny #deskForm button{height:34px}`);
    const panel = el("section", veil, null, "panel"); panel.id = "deskPanel"; panel.hidden = true; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "true"); panel.setAttribute("aria-labelledby", "deskTitle");
    const head = el("div", panel, null, "panelhead"), title = el("h2", head); title.id = "deskTitle"; const shut = button(head, "\u00D7", () => api.close(), "close"); shut.setAttribute("aria-label", "Close");
    el("p", panel, "You are talking to an AI. If you are in danger or need help, call your local emergency number.").id = "deskHelp"; // at the top, so it stays in view above a phone's keyboard
    const talk = el("div", panel); talk.id = "deskTalk"; talk.setAttribute("aria-live", "polite"); const asks = el("div", panel, null, "deskRow"); asks.id = "deskAsk";
    const form = el("form", panel), input = el("input", form); form.id = "deskForm"; input.type = "text"; input.maxLength = 120; input.autocomplete = "off"; input.placeholder = "Ask me anything"; input.setAttribute("aria-label", "Your question"); el("button", form, "Ask").type = "submit";
    let desk = null;
    // Fits the panel to the part of the screen that can be seen. A phone's keyboard may cover the page without changing its size.
    const view = globalThis.visualViewport;
    function fit() {
      if (panel.hidden) return; const h = view ? view.height : innerHeight, top = view ? view.offsetTop : 0;
      panel.classList.toggle("short", h <= 520); panel.classList.toggle("tiny", h <= 260); panel.style.maxHeight = Math.min(640, h <= 520 ? h - 8 : h * 0.84) + "px"; panel.style.transform = "none"; panel.scrollTop = 0;
      const r = panel.getBoundingClientRect(), move = r.top < top + 4 ? top + 4 - r.top : r.bottom > top + h - 4 ? Math.max(top + 4, top + h - 4 - r.height) - r.top : 0; if (move) panel.style.transform = `translateY(${move}px)`;
      talk.scrollTop = talk.scrollHeight; // the newest reply stays in view
    }
    addEventListener("resize", fit); view?.addEventListener("resize", fit); view?.addEventListener("scroll", fit); panel.addEventListener("scroll", () => { panel.scrollTop = 0; });
    const cityPlaces = () => Object.entries(api.places).filter(([, p]) => p && p.name && p.style !== "home").map(([id, p]) => ({ id, name: p.name }));
    const residents = () => { const R = globalThis.SVARGA_RESIDENTS; if (!R) return []; const t = Date.now() / 1000 + (globalThis.SVARGA_CLOCK_OFFSET || 0); return R.life.crew.map((r) => { const s = R.life.state(r.id, t); return { id: s.place ? r.id : undefined, name: s.name, job: s.job, doing: s.doing, where: s.where }; }); };
    function go(t) {
      api.close();
      if (t.office) { // the lobby's own list takes the player up in the lift, as a tap on the board does
        doc.querySelector(".svLobby .slTitle")?.click(); const row = [...doc.querySelectorAll("#svOfficeLookup .slRow")].find((x) => x.dataset.officeKey === t.office); if (row) row.click();
      } else if (t.place) api.visit(api.places[t.place]);
      else if (t.resident !== undefined) globalThis.SVARGA_RESIDENTS?.visit(t.resident);
      else if (t.game === "ludo") globalThis.SVARGA_SMARAN?.openLudo?.();
    }
    function say(text, mine, next = []) {
      el("p", talk, text, mine ? "me" : "her"); if (next.length) { const r = el("div", talk, null, "deskRow"); for (const [label, t] of next) button(r, label, () => go(t)); }
      while (talk.childElementCount > 24) talk.firstChild.remove(); talk.scrollTop = talk.scrollHeight;
    }
    function ask(q) { q = q.trim(); if (!q || !desk) return; say(q, true); const a = RECEPTION.answer(q, { ...desk, places: cityPlaces(), residents: residents() }); say(a.text, false, a.go); }
    form.onsubmit = (e) => { e.preventDefault(); const q = input.value; input.value = ""; ask(q); };
    globalThis.SVARGA_RECEPTION = ({ building, name, floors }) => {
      if (!Array.isArray(floors) || !floors.length) return false;
      const again = desk && desk.building === building; desk = { building, name, floors, host: RECEPTION.host(building) };
      title.replaceChildren(desk.host); el("small", title, "AI receptionist, " + name);
      if (!again) { talk.replaceChildren(); say(`Hello, welcome to ${name}. Who are you looking for?`); }
      asks.replaceChildren(); for (const q of ["Who is here?", "What can I do?", "Get an office"]) button(asks, q, () => ask(q));
      api.show("deskPanel"); fit(); return true;
    };
  }
  const go = () => begin(globalThis.SVARGA_API);
  if (globalThis.SVARGA_API) go(); else addEventListener("svarga-ready", () => setTimeout(go, 0), { once: true });
})();
