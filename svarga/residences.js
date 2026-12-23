// Svarga residences on Smaran. patch.py puts this function in place of Svarga's own residences panel, inside the
// page's bundle, and passes it the bundle's own parts in K (their minified names are in patch.py's NAMES): the villas,
// the towers, the neighbourhoods, getElementById, a 3-digit pad, the icon maker, the camera, the eye height, and which
// tower and floor the camera is in.
//
// Homes are no longer gifted as offline copies. Each one is kept by a relic earner, as SmaranWorld's villages are:
// svarga-smaran.js reads the finalized relic records and calls setKeepers(). Nothing here writes to the browser's
// storage, and nothing is downloaded.
function svargaResidences({ show: n, visit: e, notify: t, near: i, allowed: r, plots }, K) {
  const { villas: Vn, towers: Ur, hoods: An, byId: ei, pad: qp, icon: Ei, camera: ve, eye: Le, towerAt: Qn, floorAt: hi } = K;
  const panel = ei("homesBody");
  const homes = [
    ...Vn.map((C) => ({ code: C.code, d: C.d, h: C, label: C.address, plan: C.name.split(" \xB7 ")[1] })),
    ...Ur.flatMap((C) => C.floors.slice(1, -1).map((D) => ({ code: D.code, d: C.d, b: C, f: D, label: C.name + " \xB7 Floor " + D.i, plan: D.name }))),
  ];
  const find = (code) => homes.find((h) => h.code === code);
  // keepers: code -> { key, name, mine }; mine: the signed-in player's home code, or ""
  let keepers = {}, mine = "", w = 0, g = false, u = 0;
  const myHome = () => find(mine);
  const pick = (C) => { w = C.d.index; g = !!C.f; u = (Number(C.code.slice(1)) - 1) % 12; };
  const current = () => find((g ? "A" : "V") + qp(w * 12 + u + 1));
  const enter = (C, view = false) => { if (C) C.h ? e(C.h, view ? 4 : 1) : e(C.b, view && C.f.outlook ? 6 : 5, C.f); };
  const el = (tag, parent, cls = "", text = "") => { const x = document.createElement(tag); x.className = cls; x.textContent = text; parent.append(x); return x; };
  const div = (parent, cls, text) => el("div", parent, cls, text);
  function button(parent, text, onclick, cls = "", icon) {
    const b = el("button", parent, cls, text);
    b.type = "button";
    if (icon) b.insertAdjacentHTML("afterbegin", Ei(icon));
    b.onclick = onclick;
    return b;
  }
  // the n-th relic earner keeps home n: V001 to V144, then A001 to A144 (and, if n is 144 or less, village n in
  // SmaranWorld too: the first players have the advantage)
  const rankOf = (code) => (code[0] === "V" ? 0 : 144) + Number(code.slice(1));
  // two views: "mine" (the player's own residence, what the button opens) and "all" (every neighborhood, to browse)
  let view = "mine";
  function head() {
    const kept = Object.keys(keepers).length;
    ei("keysCount").textContent = kept + " kept  /  288";
    ei("keysBook").hidden = true;
    ei("keysMine").hidden = false;
    ei("keysMine").textContent = "My residence" + (myHome() ? " \xB7 " + myHome().code : "");
    ei("keysMine").onclick = () => { view = "mine"; show(); };
    ei("keysAll").textContent = "All homes";
    ei("keysAll").onclick = () => { view = "all"; show(); };
    ei("keysMine").classList.toggle("ks", view === "mine");
    ei("keysAll").classList.toggle("ks", view === "all");
    for (const t of ei("keysPanel").querySelector("h2").childNodes) if (t.nodeType === 3 && t.textContent.trim()) t.textContent = view === "mine" ? "My residence" : "All homes";
    panel.replaceChildren();
    panel.scrollTop = 0;
  }
  const show = () => (view === "mine" ? renderMine() : render());
  // the actions and note for one home, shared by both views
  function detail(right, C, D) {
    const box = div(right, "kDetail");
    el("h3", box, "", keepers[D.code] ? (keepers[D.code].mine ? "Your home" : keepers[D.code].name + "'s home") + "   \xB7   " + D.code : D.code + "   \xB7   " + D.label);
    el("p", box, "", D.h?.buildMode === "empty" ? "Custom plot   /   39 \xD7 45 m" : D.h?.buildMode === "shell" ? "Open plan   /   " + D.h.storeys + " floors" : D.h ? D.plan + "   /   " + D.h.storeys + " floors   /   " + D.h.suite : D.plan + "   /   " + D.f.beds + " bedrooms   /   " + D.f.area.toLocaleString("en-US") + " m\xB2");
    const actions = div(right, "kActions");
    button(actions, D.h?.buildMode === "empty" ? "Visit plot" : "Enter", () => enter(D), "primary", "home");
    // only the villa's keeper, signed in, may change it (as only a village's keeper may build in SmaranWorld)
    if (D.h && keepers[D.code]?.mine && plots?.allowed(D.h)) button(actions, "\u270E Edit my villa", () => plots.open(D.h), "buildKey");
    if (D.h || D.f.outlook) button(actions, D.h ? "Water view" : "Window view", () => enter(D, true), "", "eye");
    if (!D.h) button(actions, "Lobby", () => e(D.b, 3));
    button(actions, "Square", () => e(C.square), "", "pin");
    const k = keepers[D.code];
    el("p", right, "kNote", k
      ? (k.mine ? "Your home, for good. You earned it with your first relic." + (D.h ? " Tap Edit my villa to change its plan, rooms, furniture and gardens." : "") : "Kept by " + k.name + ", for good.")
      : "No keeper yet. This home goes to the " + ordinal(rankOf(D.code)) + " player to earn a relic in a Smaran game, such as a Ludo Freeflow win with all four tokens home.");
  }
  // the player's own residence, or how to earn one
  function renderMine() {
    head();
    const right = div(div(panel, "keyLayout kMine"), "keyRight"), home = myHome();
    if (home) {
      pick(home);
      scape(An[w], right);
      detail(right, An[w], home);
      return;
    }
    const box = div(right, "kDetail");
    el("h3", box, "", "No residence yet");
    el("p", right, "kNote", "Your home in Svarga comes with your first relic. Win an online Ludo Freeflow match with all four of your tokens home, then claim your relic. Your home is then yours for good, under your name. Sign in first, so the win is yours.");
    const actions = div(right, "kActions");
    const play = button(actions, "Play Ludo Freeflow", () => { location.href = "../ludo-freeflow/"; }, "primary");
    play.title = "Win a match with all four tokens home, then claim your relic";
    button(actions, "See all homes", () => { view = "all"; show(); }, "", "city");
  }
  function scape(C, parent) {
    const snow = C.kind === "snow", coast = C.kind === "coast", box = div(parent, "kScape");
    let s = '<svg aria-hidden="true" viewBox="0 0 600 148" preserveAspectRatio="xMaxYMid slice"><defs><linearGradient id="horizon" x2="0" y2="1"><stop stop-color="' + (snow ? "#355582" : coast ? "#a24578" : "#214973") + '"/><stop offset=".62" stop-color="' + (coast ? "#ff9862" : C.color) + '"/><stop offset="1" stop-color="#132c58"/></linearGradient></defs><rect width="600" height="148" fill="url(#horizon)"/><circle cx="472" cy="68" r="47" fill="#ffde96"/>';
    if (!coast) for (let X = 0; X < 14; X++) {
      const q = X * 54 - 34, ie = 25 + 28 * (1 + Math.sin(X * 2.7 + C.index));
      s += '<path d="M' + (q - 76) + " 117L" + q + " " + ie + "l96 " + (117 - ie) + 'Z" fill="' + (snow ? "#517ca6" : "#337574") + '"/>';
      if (snow) s += '<path d="M' + q + " " + ie + "l19 " + (117 - ie) * 0.2 + '-17 -4 -17 4Z" fill="#e1fdff"/>';
    }
    s += '<path d="M0 94H600V148H0Z" fill="' + (snow ? "#72b2da" : coast ? "#277489" : "#3c919a") + '"/>';
    for (let X = 0; X < 24; X++) s += '<path d="M' + (452 + Math.sin(X * 4) * 22) + " " + (95 + X * 2.3) + "h" + (41 + 17 * Math.cos(X * 3)) + '" stroke="#ffe6a4" opacity=".77" stroke-width="1.4"/>';
    s += '<path fill="#14334b" d="M238 149L412 98 424 97 402 149M508 149Q527 111 610 103V149Z"/>';
    if (coast) s += '<path fill="#15294a" d="M568 143Q573 66 540 43Q521 45 506 67Q502 40 530 38Q506 31 489 37Q509 14 532 31Q515 8 508 6Q539 8 542 28Q558 1 587 19Q566 18 551 33Q582 18 599 51Q574 36 552 41Q580 75 579 148Z"/>';
    else for (let X = 0; X < 10; X++) { const q = 540 + X * 7, ie = 38 + 26 * Math.sin(X * 6.67); s += '<path d="M' + q + " 127l12 -" + ie + " 12 " + ie + 'Z" fill="#122e46"/>'; }
    box.innerHTML = s + "</svg>";
    const info = div(box, "kInfo");
    el("small", info, "kUpper", "NEIGHBORHOOD  " + String(w + 1).padStart(2, "0") + "   /   12");
    el("h3", info, "", C.name);
    el("span", info, "", C.water + "   \xB7   " + C.lane);
  }
  function render() {
    head();
    const C = An[w], D = current(), layout = div(panel, "keyLayout"), side = div(layout, "keySide"), right = div(layout, "keyRight");
    const form = el("form", side, "kSearch"), input = el("input", form);
    input.placeholder = "Find V001 or A144";
    input.setAttribute("aria-label", "Find a home by its code");
    input.maxLength = 12;
    button(form, "", () => form.requestSubmit(), "", "search").setAttribute("aria-label", "Look up code");
    form.onsubmit = (ev) => {
      ev.preventDefault();
      const q = input.value.trim().toUpperCase().replace(/[- ]/g, "");
      const hit = find(q[0] + qp(Number(q.slice(1)))) || homes.find((h) => h.d.name.toUpperCase().startsWith(q))
        || Object.entries(keepers).map(([code, k]) => k.name && k.name.toUpperCase() === q ? find(code) : null).find(Boolean);
      if (hit) { pick(hit); render(); } else { input.value = ""; input.placeholder = "Enter V001\u2013V144, A001\u2013A144 or a name"; }
    };
    const zones = div(side, "kZones scroll");
    for (const z of An) {
      const b = button(zones, "", () => { w = z.index; u = 0; render(); }, z.index === w ? "ks" : "");
      el("i", b).style.background = z.color;
      el("span", b, "", z.name);
      el("small", b, "", String(1 + z.index).padStart(2, "0"));
      b.setAttribute("aria-pressed", z.index === w);
    }
    const select = el("select", side, "kZonePicker");
    select.setAttribute("aria-label", "Neighborhood");
    for (const z of An) el("option", select, "", z.name).value = z.index;
    select.value = w;
    select.onchange = () => { w = Number(select.value); u = 0; render(); };
    scape(C, right);
    const kinds = div(right, "kKind");
    for (const k of [0, 1]) button(kinds, k ? "Apartments  \xB7  12" : "Villas  \xB7  12", () => { g = !!k; render(); }, g === !!k ? "ks" : "", k ? "city" : "home");
    const grid = div(right, "kGrid");
    for (let k = 0; k < 12; k++) {
      const code = (g ? "A" : "V") + qp(w * 12 + k + 1), b = button(grid, code, () => { u = k; render(); }, k === u ? "ks" : "");
      b.dataset.unit = code;
      b.setAttribute("aria-pressed", k === u);
      if (keepers[code]) { el("i", b); b.title = "Kept by " + keepers[code].name; }
    }
    detail(right, C, D);
  }
  function ordinal(n) { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function open() {
    if (!r()) return;
    view = "mine";
    const near = i(), p = ve.position, tower = Qn(p.x, p.z, p.y - Le);
    const code = near?.code || (tower && !tower.office && hi(tower, p.y - Le).code);
    if (find(code)) pick(find(code));
    else if (near?.d?.residential) { w = near.d.index; u = 0; g = near.style === "tower"; }
    else if (myHome()) pick(myHome());
    else if (!panel.childElementCount) { w = 9; u = 1; }
    n("keysPanel");
    show();
  }
  ei("keyShow").onclick = open;
  // the bar button names what it opens now: the player's own residence
  for (const t of ei("keyShow").childNodes) if (t.nodeType === 3 && t.textContent.trim()) t.textContent = "My residence";
  ei("keyShow").title = "My residence (G)";
  return {
    open,
    goHome: () => enter(myHome()),
    mine: myHome,
    welcome: () => false,
    homes: () => homes,
    find,
    enter,
    setKeepers(next, myCode) {
      keepers = next || {};
      mine = myCode || "";
      if (!ei("keysPanel").hidden && panel.querySelector(".keyLayout")) show();
    },
  };
}
