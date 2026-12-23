// Svarga on Smaran: sign-in, relic homes, billboards and other players, for the Svarga page (svarga/index.html).
// login/build.py inlines this file into the page after Svarga's own bundle; svarga/patch.py gives that bundle a small
// API (globalThis.SVARGA_API) for it.
//
//  * Sign-in: Smaran (smaran.js), the same username and password as every Smaran app. No wallet, no seed phrase, no SOL.
//  * Homes: every player who earns a relic in a Smaran game keeps one home for good, in SmaranWorld or here, never
//    both. SmaranWorld's 144 villages go to the first 144 players to earn a first relic (village n to the n-th, as
//    SmaranWorld already does); Svarga's homes go to the players after them: the 145th keeps V001, on to V144 (villas),
//    then A001 to A144 (apartments). The keeper is the relic's earner (its origin, which never changes), read from the
//    finalized relic records on Solana (relics.js), so giving a relic away, a lost password or a stolen key never moves
//    a home.
//  * Billboards and airships: SmaranWorld's ads (ads/ads.js), read from the ads account on MagicBlock's rollup, or the
//    built-in ones. Billboards are drawn as SmaranWorld's boards are; airships carry the ad's title in Svarga's style.
//  * Other players: signed-in players' positions and chat lines live in room 1 and chat 1 of SmaranWorld's program
//    (programs/city) on MagicBlock's public rollup, written with the player's own Smaran key at no cost. SmaranWorld
//    uses room 0 and chat 0, so the two worlds do not mix. A name shows only after the Smaran registry confirms it
//    belongs to the key that wrote it; anything else shows as "Visitor".
//
// How a position fits the program's slot (x and y are u32, facing is 0-7):
//   x: bits 0-18 the world x as (x + 8192) * 32, bits 19-26 the heading (0-255), bits 27-31 the avatar
//   y: bits 0-18 the world z as (z + 8192) * 32, bits 19-31 the feet's height as (y + 128) * 8
(() => {
  "use strict";
  const ROOM_IDX = 1; // SmaranWorld uses 0
  const TAU = Math.PI * 2;

  function start(api) {
    const W = globalThis.solanaWeb3, R = globalThis.smaranRelics, A = globalThis.SmaranAds;
    if (!api || !W) return;
    const doc = document, CFG = (globalThis.SMARAN_CONFIG && typeof globalThis.SMARAN_CONFIG === "object") ? globalThis.SMARAN_CONFIG : {};
    const PLAY = CFG.playProgram || "HUS4FPeXKqybWdZh4MGb6bjhH87A1oRCoSNQQck2SN5B";
    const BASE_URL = (globalThis.SabhaSol && globalThis.SabhaSol.DEFAULT_BASE) || CFG.baseUrl || "https://api.devnet.solana.com";
    const ER_URL = (globalThis.SabhaSol && globalThis.SabhaSol.DEFAULT_ER) || CFG.erUrl || "https://devnet-as.magicblock.app";
    const PROGRAM = new W.PublicKey(CFG.cityProgram || "HPEA1Ht9rBnqEQVdaEQ9QuqwiWAbY6fgCKs2ZPuQvcCW");
    const conn = new W.Connection(ER_URL, { commitment: "confirmed", wsEndpoint: CFG.erWsUrl || ER_URL.replace(/^http/, "ws") });
    const enc = new TextEncoder(), dec = new TextDecoder();
    const pda = (seed) => W.PublicKey.findProgramAddressSync([enc.encode(seed), Uint8Array.of(ROOM_IDX)], PROGRAM)[0];
    const ROOM = pda("city-room"), CHAT = pda("city-chat");
    const CLOCK = new W.PublicKey("SysvarC1ock11111111111111111111111111111111");
    const HEADER = 16, SLOT = 96, SLOTS = 42, FRESH = 45, CHAT_N = 24, MSG = 160;
    const short = (key) => key.slice(0, 4) + "\u2026" + key.slice(-4);
    const clean = (s, n) => Array.from(String(s || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim()).slice(0, n).join("");
    const bytes = (s, max) => { let b = enc.encode(s); while (b.length > max) { s = Array.from(s).slice(0, -1).join(""); b = enc.encode(s); } return b; };
    const el = (tag, parent, text, cls) => { const x = doc.createElement(tag); if (text) x.textContent = text; if (cls) x.className = cls; if (parent) parent.append(x); return x; };
    // typing in our boxes must not walk the player or open Svarga's panels
    const quiet = (input) => input.addEventListener("keydown", (e) => e.stopPropagation());

    let me = null; // the signed-in Smaran player
    let officesReady = false; // set below, once the offices part has started
    const names = new Map(); // key -> verified name
    const claimed = new Map(), checking = new Map();
    function verify(name, key) {
      if (!name || names.get(key) === name) return;
      const id = name + ":" + key;
      if (checking.has(id) || !globalThis.Smaran) return;
      checking.set(id, true);
      Promise.resolve(globalThis.Smaran.lookup(name)).then((f) => { if (f && f.publicKey === key) { names.set(key, name); refreshHomes(); } }).catch(() => checking.delete(id));
    }
    const nameOf = (key) => (me && key === me.publicKey ? me.name : names.get(key)) || null;

    // ---------------------------------------------------------------- style: Svarga's own panels and buttons
    const css = el("style", doc.head);
    css.textContent = `
#smaranPanel{max-width:460px}
#smaranBody{padding:6px var(--pad) var(--pad)}
#smaranBody .kTabs{display:flex;gap:8px;margin:8px 0 2px}
#smaranBody .kTabs button,#smaranBody .giveForm button,#smaranBody .kActions button{min-height:42px}
#smaranBody .kTabs button{flex:1;border:1px solid var(--border);border-radius:10px;background:#b7cdf413;color:#edf6ff;font-size:14px}
#smaranBody .kTabs button[aria-selected=true]{background:var(--aqua);color:#112836}
#smaranBody .giveForm button.primary,#smaranBody .kActions button.primary{background:var(--aqua);color:#112836}
#smaranBody [role=status]{min-height:1.4em}
#smaranTags{position:fixed;inset:0;pointer-events:none;overflow:hidden}
#smaranTags span{position:absolute;left:0;top:0;transform:translate(-50%,-100%);white-space:nowrap;max-width:60vw;overflow:hidden;text-overflow:ellipsis;font:600 12px/1.25 Space,system-ui,sans-serif;color:#f2f6ff;background:#081330d9;border:1px solid var(--border);border-radius:8px;padding:2px 7px}
#smaranTags span b{display:block;font-weight:500;color:#ffe0a6;white-space:normal;max-width:220px}
#smaranChat{position:absolute;left:var(--left);bottom:calc(var(--bottom) + 150px);display:grid;gap:4px;max-width:min(70vw,340px);pointer-events:none}
#smaranChat div{font:500 13px/1.35 Space,system-ui,sans-serif;color:#e7efff;background:#081330d9;border:1px solid var(--border);border-radius:10px;padding:4px 9px;overflow-wrap:anywhere}
#smaranChat b{color:#ffd69a;margin-right:5px}
#smaranSay{position:absolute;left:50%;bottom:calc(var(--bottom) + 96px);transform:translateX(-50%);display:flex;gap:6px;width:min(92vw,420px);pointer-events:auto;padding:6px}
#smaranSay input{flex:1;min-width:0;height:42px;font:16px Space,system-ui,sans-serif;border:1px solid var(--border);border-radius:10px;background:#071123;color:#fff;padding:0 12px;user-select:text}
#smaranSay button{height:42px;padding:0 14px;border-radius:10px;background:var(--aqua);color:#112836}
.clean #smaranChat,.clean #smaranTags,.clean #smaranSay{opacity:0;visibility:hidden}`;

    // ---------------------------------------------------------------- the account button and panel
    const nav = doc.getElementById("auralNav"), hud = doc.getElementById("hud"), veil = doc.getElementById("veil");
    const open = el("button", null, "Sign in", "glass");
    open.id = "smaranOpen"; open.type = "button"; open.title = "Smaran sign-in";
    nav.prepend(open);
    const talk = el("button", null, "Say", "glass");
    talk.id = "smaranTalk"; talk.type = "button"; talk.hidden = true; talk.title = "Say something to everyone here";
    open.after(talk);
    // a keeper sees at a glance that their villa can be rebuilt: this button shows only for a signed-in villa keeper
    const editBtn = el("button", null, "\u270E My villa", "glass");
    editBtn.id = "smaranEdit"; editBtn.type = "button"; editBtn.hidden = true;
    talk.after(editBtn);
    // and an office's owner has the way to their office
    const officeBtn = el("button", null, "\u270E My office", "glass");
    officeBtn.id = "smaranOffice"; officeBtn.type = "button"; officeBtn.hidden = true;
    editBtn.after(officeBtn);
    officeBtn.onclick = () => openOffice(myOffices()[0]);
    function editHome(home) {
      const P = api.world && api.world.plots;
      if (!home || !home.h || !P || !P.open) { api.notify("The city is still loading. Try again in a moment."); return; }
      if (P.allowed && !P.allowed(home.h)) { api.notify("Your villa opens for editing once your home is read. Try again in a moment."); return; }
      api.close();
      P.open(home.h);
    }
    editBtn.onclick = () => editHome(api.registry.mine());
    function showEdit() {
      const home = me && api.registry.mine();
      editBtn.hidden = !(home && home.h);
      if (home && home.h) editBtn.title = "Edit your villa " + home.code + ": change the plan, add rooms, furniture and gardens";
    }
    const panel = el("section", veil, null, "panel");
    panel.id = "smaranPanel"; panel.hidden = true;
    panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "true"); panel.setAttribute("aria-labelledby", "smaranTitle");
    const ph = el("div", panel, null, "panelhead"), title = el("h2", ph, "Sign in");
    title.id = "smaranTitle";
    const close = el("button", ph, "\u00D7", "close");
    close.type = "button"; close.setAttribute("aria-label", "Close sign-in"); close.onclick = () => api.close();
    const body = el("div", panel); body.id = "smaranBody";

    let creating = false, version = 0;
    function renderSignedOut(message = "") {
      title.textContent = creating ? "Create an account" : "Sign in";
      body.replaceChildren();
      el("p", body, "One username and password for every Smaran app. No wallet. No seed phrase. No crypto to buy.", "kNote");
      const tabs = el("div", body, null, "kTabs");
      tabs.setAttribute("role", "tablist");
      for (const [label, value] of [["Sign in", false], ["Create account", true]]) {
        const b = el("button", tabs, label);
        b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(creating === value));
        b.onclick = () => { creating = value; renderSignedOut(); };
      }
      const form = el("form", body, null, "giveForm");
      const field = (label, name, type, auto, ph2) => {
        const l = el("label", form, label), i = el("input", l);
        i.name = name; i.type = type; i.required = true; i.autocomplete = auto; i.spellcheck = false; i.autocapitalize = "none";
        if (ph2) i.placeholder = ph2;
        quiet(i);
        return i;
      };
      const name = field("Username", "name", "text", "username", "Letters, digits, _ or -");
      const pass = field("Password", "passphrase", "password", creating ? "new-password" : "current-password", "At least 16 characters");
      const again = creating ? field("Confirm password", "confirm", "password", "new-password") : null;
      if (creating) el("p", form, "There is no password change and no password reset, so choose one you will remember. This account is for Smaran app sign-in only: never use it to keep or move funds, tokens or NFTs. Your name is public and stays for good: don't use your real name.", "kNote");
      const go = el("button", form, creating ? "Create account" : "Sign in", "primary");
      go.type = "submit";
      const status = el("p", form, message, "kNote");
      status.setAttribute("role", "status");
      form.onsubmit = async (event) => {
        event.preventDefault();
        if (again && pass.value !== again.value) { status.textContent = "The passwords do not match."; again.focus(); return; }
        const current = ++version, credentials = { name: name.value, passphrase: pass.value };
        pass.value = ""; if (again) again.value = "";
        go.disabled = true;
        status.textContent = creating ? "Creating your account\u2026" : "Signing in\u2026";
        try {
          const S = globalThis.Smaran;
          if (!S) throw new Error("Sign-in could not start on this page.");
          const signed = creating ? await S.signUp(credentials) : await S.signIn(credentials);
          if (current !== version) { signed.forget(); return; }
          join(signed);
          api.close();
        } catch (error) {
          if (current !== version) return;
          const m = error instanceof Error ? error.message : "";
          status.textContent = /failed to fetch|networkerror|network request failed|load failed|no answer from/i.test(m)
            ? "Could not check your username. Check your connection and try again, or close this to explore on your own."
            : m || "Could not sign in. Try again.";
        } finally { if (current === version) go.disabled = false; }
      };
      setTimeout(() => name.focus({ preventScroll: true }), 0);
    }
    function renderSignedIn() {
      title.textContent = me.name;
      body.replaceChildren();
      const home = api.registry.mine(), village = villageOf(me.publicKey);
      el("p", body, home ? "Your home, for good: " + home.code + " \u00B7 " + home.label + " \u00B7 " + home.d.name + "." + (village ? " You also keep village " + village + " in SmaranWorld." : "") + (home.h ? " You can rebuild it any time: change the plan, rooms, furniture and gardens." : "")
        : homesRead ? "You have no home yet. Earn a relic in a Smaran game, such as a Ludo Freeflow win with all four tokens home, and the next home here is yours for good."
        : "Reading the relic records\u2026", "kNote");
      el("p", body, roomOpen === false ? "Other players show here once Svarga's room is open on MagicBlock." : "Other players here see you walk and can read what you say.", "kNote");
      const row = el("div", body, null, "kActions");
      if (home) { const g = el("button", row, "Go home", "primary"); g.type = "button"; g.onclick = () => { api.close(); api.registry.enter(home); }; }
      if (home && home.h) { const e = el("button", row, "\u270E Edit my villa", "primary"); e.type = "button"; e.onclick = () => editHome(home); }
      for (const code of myOffices()) { const b = el("button", row, "\u270E Edit my office " + code, "primary"); b.type = "button"; b.onclick = () => { api.close(); openOffice(code); }; }
      if (home) {
        const s = el("button", row, "Share my home"); s.type = "button";
        s.onclick = async () => {
          const url = location.origin + location.pathname + "?home=" + home.code, text = "Come and see my home in Svarga, a city above the clouds.";
          if (navigator.share) { try { await navigator.share({ title: "My home in Svarga", text, url }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
          try { await navigator.clipboard.writeText(url); s.textContent = "Link copied"; } catch (e) { s.textContent = url; }
          setTimeout(() => { s.textContent = "Share my home"; }, 3000);
        };
      }
      if (village) { const g = el("a", row, "Open my village", "primary"); g.href = (CFG.smaranWorldUrl || "../smaranworld/") + "?keeper=" + encodeURIComponent(me.publicKey); g.style.cssText = "display:inline-flex;align-items:center;min-height:42px;padding:8px 13px;border-radius:10px;background:var(--aqua);color:#112836;text-decoration:none;font-weight:650;font-size:14px"; }
      const out = el("button", row, "Sign out"); out.type = "button"; out.onclick = () => { signOut(); renderSignedOut(); };
    }
    open.onclick = () => {
      me ? renderSignedIn() : renderSignedOut();
      api.show("smaranPanel");
    };

    function join(player) {
      me = player;
      names.set(me.publicKey, me.name);
      open.textContent = Array.from(me.name).length > 12 ? Array.from(me.name).slice(0, 11).join("") + "\u2026" : me.name; // the row stays one line on a phone
      open.title = "Signed in as " + me.name;
      talk.hidden = false;
      last = null; welcomed = false;
      refreshHomes();
      setTimeout(() => { loadAvatar().catch(() => {}); }, 0);
      api.notify("Signed in as " + me.name);
    }
    function signOut() {
      version++;
      const who = me;
      me = null; last = null;
      if (who) { try { send(who, ROOM, Uint8Array.of(3, ROOM_IDX)).catch(() => {}); } catch (_e) { /* already gone */ } who.forget(); }
      open.textContent = "Sign in"; open.title = "Smaran sign-in";
      talk.hidden = true; sayForm.hidden = true;
      refreshHomes();
    }
    addEventListener("pagehide", () => { if (me) signOut(); });

    // ---------------------------------------------------------------- homes from the relic records
    // the n-th relic earner keeps Svarga home n (V001 to V144, then A001 to A144) and, while they last, SmaranWorld's
    // village n too: the first players have the advantage
    const VILLAGES = 144, HOMES = 288;
    let order = [], homesRead = false, welcomed = false;
    const codeOf = (n) => (n < 144 ? "V" : "A") + String(n < 144 ? n + 1 : n - 143).padStart(3, "0");
    const villageOf = (key) => { const i = order.indexOf(key); return i >= 0 && i < VILLAGES ? i + 1 : 0; };
    function refreshHomes() {
      const keepers = {}; let mine = "";
      order.forEach((key, n) => {
        if (n >= HOMES) return;
        const code = codeOf(n);
        keepers[code] = { key, name: nameOf(key) || short(key), mine: !!me && key === me.publicKey };
        if (keepers[code].mine) mine = code;
      });
      api.registry.setKeepers(keepers, mine);
      globalThis.__svargaKeepers = keepers; // for the ?home= arrival card
      queueMicrotask(showVillas); // after start() has set up the villas
      showEdit();
      queueMicrotask(() => { if (!officesReady) return; showOffices(); });
      if (me && homesRead && !welcomed) {
        welcomed = true;
        // a signed-in player starts in Solstice Plaza, where the festivals are, unless a shared link brought them to a home
        if (!globalThis.__svargaArrivedHome && api.visit && api.places && api.places.enter) { try { api.visit(api.places.enter); } catch (e) { /* the city is still loading */ } }
        const home = api.registry.mine();
        if (home) welcomeHome(home);
        else api.notify("Earn a relic in a Smaran game to keep a home for good.");
      }
      if (me && !panel.hidden) renderSignedIn();
    }
    function welcomeHome(home) {
      const note = doc.getElementById("welcomeNote");
      if (!note) return;
      doc.getElementById("welcomeName").textContent = "Welcome home, " + me.name;
      doc.getElementById("welcomeAddress").textContent = home.code + "  \u00B7  " + home.label + "  \u00B7  " + home.d.name;
      doc.getElementById("welcomeMessage").textContent = "This home is yours for good, from your first relic." + (home.h ? " It's yours to rebuild: tap Edit my villa." : "");
      const go = doc.getElementById("goOutlook");
      go.textContent = "Go home";
      go.onclick = () => { note.hidden = true; api.registry.enter(home); };
      let edit = doc.getElementById("welcomeEdit");
      if (home.h) {
        if (!edit) { edit = go.cloneNode(false); edit.id = "welcomeEdit"; go.after(edit); }
        edit.textContent = "\u270E Edit my villa"; edit.hidden = false;
        edit.onclick = () => { note.hidden = true; editHome(home); };
      } else if (edit) edit.hidden = true;
      doc.getElementById("welcomeClose").onclick = () => { note.hidden = true; };
      note.hidden = false;
    }
    if (R && R.createRelicReader) {
      const read = R.createRelicReader({ programId: PLAY, rpcUrl: BASE_URL });
      // a relic still waiting on MagicBlock goes to Solana, so its home shows (no cost to the visitor)
      if (R.saveUnsavedShards) setTimeout(() => R.saveUnsavedShards({ programId: PLAY, erUrl: ER_URL, web3: W }).catch(() => {}), 5000);
      const tick = () => read().then((d) => {
        const sorted = (d.relics || []).slice().sort((a, b) => (Number(a.mintedAt) - Number(b.mintedAt)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
        const seen = new Set(), next = [];
        for (const r of sorted) { const who = r.origin || r.owner; if (who && !seen.has(who)) { seen.add(who); next.push(who); } }
        order = next; homesRead = true;
        if (R.findHolderNames) R.findHolderNames(next.slice(0, HOMES), (key, name) => { names.set(key, name); refreshHomes(); }).catch(() => {});
        refreshHomes();
      }).catch(() => {});
      tick();
      setInterval(tick, 20000);
    }

    // ---------------------------------------------------------------- billboards: SmaranWorld's ads
    const TONES = [173, 315, 40, 199]; // the hues of Svarga's four sign colours: lagoon, orchid, amber, azure
    function toneOf(hex) {
      const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
      let h = 0;
      if (d) h = mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
      h = (h + 360) % 360;
      let best = 0;
      TONES.forEach((t, i) => { const a = Math.min(Math.abs(h - t), 360 - Math.abs(h - t)), c = Math.min(Math.abs(h - TONES[best]), 360 - Math.abs(h - TONES[best])); if (a < c) best = i; });
      return best;
    }
    // a billboard (768 x 320) holds SmaranWorld's board (1024 x 512) at full height, its frame carried to the edges
    function boardOf(ad) {
      const c = doc.createElement("canvas");
      c.width = 768; c.height = 320;
      const g = c.getContext("2d");
      g.fillStyle = "#1e1c19"; g.fillRect(0, 0, 768, 320);
      g.fillStyle = "#2a2722"; g.fillRect(0, 0, 768, 15); g.fillRect(0, 305, 768, 15);
      g.fillStyle = ad.accent; g.fillRect(0, 15, 768, 11);
      g.drawImage(A.drawBoard(ad), 64, 0, 640, 320);
      return c;
    }
    function applyAds(list) {
      const signs = api.ads && api.ads.signs;
      if (!signs || !list || !list.length) return;
      let n = 0;
      for (const s of signs) {
        if (s.kind !== 0 && s.kind !== 3) continue; // billboards and airships; ribbons and neon keep Svarga's own words
        const ad = list[n++ % list.length];
        s.value = s.kind === 0 ? { text: ad.title, tone: toneOf(ad.accent), draw: () => boardOf(ad) } : { text: clean(ad.title, 96), tone: toneOf(ad.accent) };
        api.ads.refresh(s);
      }
    }
    if (A) A.load("smaranworld").then(applyAds).catch(() => {});

    // ---------------------------------------------------------------- other players on MagicBlock's rollup
    let clockOffset = 0, clockSlot = 0, lastSlot = 0, roomOpen = null, clockSet = false, clockTarget = 0;
    const clockSamples = [];
    // Svarga's shared clock glides toward the chain's (at most 2% faster or slower than real time), so nobody sees a jump
    setInterval(() => {
      if (!clockSet) return;
      const d = clockTarget - clockOffset;
      clockOffset += Math.max(-0.002, Math.min(0.002, d));
      globalThis.SVARGA_CLOCK_OFFSET = clockOffset;
    }, 100);
    function acceptClock(acc, slot) {
      if (!acc || !acc.data || acc.data.length < 40 || slot < clockSlot) return;
      const d = acc.data instanceof Uint8Array ? acc.data : new Uint8Array(acc.data);
      const ts = Number(new DataView(d.buffer, d.byteOffset, 40).getBigInt64(32, true));
      if (!Number.isSafeInteger(ts) || ts <= 0) return;
      clockSlot = slot;
      const now = Date.now() / 1000, est = ts + 0.5 - now; // the reading is the whole second; true time is about half a second on
      clockSamples.push([now, est]);
      while (clockSamples.length && now - clockSamples[0][0] > 60) clockSamples.shift();
      clockTarget = Math.max(...clockSamples.map((x) => x[1]));
      if (!clockSet || Math.abs(clockTarget - clockOffset) > 5) { clockOffset = clockTarget; clockSet = true; globalThis.SVARGA_CLOCK_OFFSET = clockOffset; }
    }
    const chainNow = () => Date.now() / 1000 + clockOffset;
    const remotes = new Map();
    const tags = el("div"); tags.id = "smaranTags"; (doc.getElementById("pins") || doc.body.firstChild).after(tags);
    function applyRoom(data, slot) {
      if (slot !== undefined) { if (slot < lastSlot) return; lastSlot = slot; }
      const d = data instanceof Uint8Array ? data : new Uint8Array(data);
      if (d.length < HEADER + SLOTS * SLOT || dec.decode(d.subarray(0, 8)) !== "SMCITY01") return;
      const v = new DataView(d.buffer, d.byteOffset, d.byteLength), now = chainNow(), seen = new Set();
      for (let i = 0; i < SLOTS; i++) {
        const o = HEADER + i * SLOT;
        if (!(d[o + 41] & 1) || now - v.getUint32(o + 92, true) > FRESH) continue;
        const key = new W.PublicKey(d.subarray(o, o + 32)).toBase58();
        if (me && key === me.publicKey) continue;
        const X = v.getUint32(o + 32, true), Y = v.getUint32(o + 36, true);
        const x = (X & 0x7ffff) / 32 - 8192, z = (Y & 0x7ffff) / 32 - 8192, y = (Y >>> 19) / 8 - 128;
        const heading = ((X >>> 19) & 255) / 256 * TAU, avatar = (X >>> 27) & 31;
        seen.add(key);
        let a = remotes.get(key);
        if (a && a.avatar !== avatar) { a.body.remove(); a.tag.remove(); remotes.delete(key); a = null; }
        if (!a) {
          const body = api.makeAvatar(avatar);
          body.root.position.set(x, y, z);
          a = { key, avatar, body, tag: el("span", tags), x, y, z, heading, gx: x, gy: y, gz: z, gh: heading, walk: 0, run: 0, phase: 0, time: 0, say: null };
          remotes.set(key, a);
        }
        a.gx = x; a.gy = y; a.gz = z; a.gh = heading; a.moving = !!(d[o + 41] & 2);
        const nm = dec.decode(d.subarray(o + 43, o + 43 + Math.min(32, d[o + 42])));
        if (nm) { claimed.set(key, nm); verify(nm, key); }
      }
      for (const [k, a] of remotes) if (!seen.has(k)) { a.body.remove(); a.tag.remove(); remotes.delete(k); }
    }
    // chat
    const log = el("div", hud); log.id = "smaranChat"; log.setAttribute("aria-live", "polite");
    let chatCount = -1;
    const lines = [];
    function showLines() {
      const now = chainNow();
      log.replaceChildren(...lines.filter((l) => now - l.ts < 90).slice(-5).map((l) => {
        const p = el("div"), b = el("b", p, (nameOf(l.key) || "Visitor") + ":");
        p.append(b, l.text);
        return p;
      }));
    }
    setInterval(showLines, 3000);
    function parseChat(d) {
      if (d.length < HEADER + CHAT_N * MSG || dec.decode(d.subarray(0, 8)) !== "SMCHAT01") return;
      const v = new DataView(d.buffer, d.byteOffset, d.byteLength), n = v.getUint32(12, true), now = chainNow();
      const first = chatCount < 0 ? Math.max(0, n - 5) : Math.max(chatCount, n - CHAT_N);
      for (let k = first; k < n; k++) {
        const o = HEADER + (k % CHAT_N) * MSG, ts = v.getUint32(o + 32, true);
        const key = new W.PublicKey(d.subarray(o, o + 32)).toBase58();
        const nm = dec.decode(d.subarray(o + 37, o + 37 + Math.min(32, d[o + 36])));
        const text = clean(dec.decode(d.subarray(o + 70, o + 70 + Math.min(80, d[o + 69]))), 80);
        if (nm) { claimed.set(key, nm); verify(nm, key); }
        if (!text || now - ts > 300) continue;
        if (me && key === me.publicKey && lines.some((l) => l.mine && l.text === text)) continue;
        lines.push({ key, ts, text });
        const a = remotes.get(key);
        if (a && chatCount >= 0 && now - ts < 15) a.say = { text, until: Date.now() + 8000 };
      }
      lines.splice(0, Math.max(0, lines.length - 20));
      chatCount = n;
      showLines();
    }
    const bytesOf = (acc) => (acc.data instanceof Uint8Array ? acc.data : new Uint8Array(acc.data));
    try {
      conn.onAccountChange(ROOM, (acc, ctx) => applyRoom(acc.data, ctx.slot), "confirmed");
      conn.onAccountChange(CHAT, (acc) => parseChat(bytesOf(acc)), "confirmed");
    } catch (_e) { /* polling below still works */ }
    const poll = () => conn.getMultipleAccountsInfoAndContext([ROOM, CHAT, CLOCK]).then((r) => {
      if (r.value[2]) acceptClock(r.value[2], r.context.slot);
      roomOpen = !!(r.value[0] && r.value[1]);
      if (r.value[0]) applyRoom(r.value[0].data, r.context.slot);
      if (r.value[1]) parseChat(bytesOf(r.value[1]));
    }).catch(() => {});
    poll();
    setInterval(() => { if (!doc.hidden) poll(); }, 1500);

    // writing: the player's own key, nothing to pay on the rollup
    let hash = null, hashAt = 0, sending = false, last = null, lastAt = 0, lastSaid = 0;
    async function blockhash() {
      if (!hash || Date.now() - hashAt > 20000) { hash = (await conn.getLatestBlockhash("confirmed")).blockhash; hashAt = Date.now(); }
      return hash;
    }
    // the key pair is a copy taken before any await: signing out wipes the player's key right after
    function send(who, account, data, more = [], units = 0) {
      const sk = Uint8Array.from(who.secretKey), kp = W.Keypair.fromSecretKey(sk);
      return blockhash().then((recentBlockhash) => {
        const tx = new W.Transaction({ feePayer: kp.publicKey, recentBlockhash });
        if (units) tx.add(W.ComputeBudgetProgram.setComputeUnitLimit({ units }));
        tx.add(new W.TransactionInstruction({ programId: PROGRAM, data,
          keys: [{ pubkey: kp.publicKey, isSigner: true, isWritable: false }, { pubkey: account, isSigner: false, isWritable: true },
            ...more.map((m) => (m instanceof W.PublicKey ? { pubkey: m, isSigner: false, isWritable: false } : { isSigner: false, ...m }))] }));
        tx.sign(kp);
        return conn.sendRawTransaction(tx.serialize(), { skipPreflight: true });
      }).finally(() => sk.fill(0));
    }
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    function here() {
      const p = api.camera.position;
      return { x: p.x, z: p.z, y: p.y - api.eye, h: (((api.camera.rotation.y + Math.PI) % TAU) + TAU) % TAU };
    }
    function moveData(s, moving) {
      const name = bytes(me.name, 32), d = new Uint8Array(13 + name.length), v = new DataView(d.buffer);
      const hb = Math.round(s.h / TAU * 256) & 255;
      const X = (clamp(Math.round((s.x + 8192) * 32), 0, 0x7ffff) | (hb << 19) | ((api.avatar() & 31) << 27)) >>> 0;
      const Y = (clamp(Math.round((s.z + 8192) * 32), 0, 0x7ffff) | (clamp(Math.round((s.y + 128) * 8), 0, 8191) << 19)) >>> 0;
      d[0] = 2; d[1] = ROOM_IDX;
      v.setUint32(2, X, true); v.setUint32(6, Y, true);
      d[10] = hb >> 5; d[11] = 1 | (moving ? 2 : 0); d[12] = name.length; d.set(name, 13);
      return d;
    }
    // inside a building or on a trip to another place the camera is in that place's own scene, so its position means
    // nothing in the city: the player leaves the room there and comes back on return
    const inCity = () => { const c = api.current?.(); return !c || c === api.world; };
    let away = false;
    setInterval(async () => {
      if (!me || sending || !roomOpen || doc.hidden) return;
      if (!inCity()) {
        if (away) return;
        sending = true;
        try { await send(me, ROOM, Uint8Array.of(3, ROOM_IDX)); away = true; last = null; } catch (_e) { hash = null; } finally { sending = false; }
        return;
      }
      away = false;
      const s = here(), turned = last ? Math.abs(Math.atan2(Math.sin(s.h - last.h), Math.cos(s.h - last.h))) : 9;
      const moved = last ? Math.hypot(s.x - last.x, s.z - last.z, s.y - last.y) : 9;
      if (last && moved < 0.05 && turned < 0.06 && Date.now() - lastAt < 15000) return;
      sending = true;
      const who = me;
      try { await send(who, ROOM, moveData(s, moved > 0.05)); if (who === me) { last = s; lastAt = Date.now(); } } catch (_e) { hash = null; } finally { sending = false; }
    }, 200);
    // talking
    const sayForm = el("form", hud, null, "glass"); sayForm.id = "smaranSay"; sayForm.hidden = true;
    const sayText = el("input", sayForm); sayText.maxLength = 80; sayText.placeholder = "Say something to everyone here"; sayText.setAttribute("aria-label", "Say something to everyone here"); sayText.autocomplete = "off";
    quiet(sayText);
    const sayGo = el("button", sayForm, "Send"); sayGo.type = "submit";
    talk.onclick = () => { sayForm.hidden = !sayForm.hidden; if (!sayForm.hidden) sayText.focus(); };
    sayText.addEventListener("keydown", (e) => { if (e.key === "Escape") { sayForm.hidden = true; sayText.blur(); } });
    sayForm.onsubmit = async (event) => {
      event.preventDefault();
      const text = clean(sayText.value, 80);
      if (!text || !me) return;
      if (roomOpen === false) { api.notify("Talking opens once Svarga's room is open on MagicBlock."); return; }
      if (Date.now() - lastSaid < 1500) { api.notify("One line at a time."); return; }
      lastSaid = Date.now();
      sayText.value = "";
      const name = bytes(me.name, 32), t = bytes(text, 80), d = new Uint8Array(4 + name.length + t.length);
      d[0] = 4; d[1] = ROOM_IDX; d[2] = name.length; d.set(name, 3); d[3 + name.length] = t.length; d.set(t, 4 + name.length);
      lines.push({ key: me.publicKey, ts: chainNow(), text, mine: true });
      showLines();
      try { await send(me, CHAT, d); } catch (_e) { hash = null; api.notify("That line did not go through. Try again."); }
    };

    // ---------------------------------------------------------------- villas: each keeper's layout, for everyone
    // 12 accounts ["svarga-villas", n] of the SmaranWorld program, 12 villas each (V001-V012 in account 0, and so on).
    // A villa's slot is written only by its keeper: the program checks the relic records itself (instruction 9). A
    // piece is 4 bytes: its place in PIECES, x and z in half steps from the plot's corner, floor | turn << 2 | colour << 4.
    // An account saves to Solana from its own reserve (instruction 10), at most every SAVE_GAP seconds: any signed-in
    // page sends that save once it's due, so a keeper's change reaches Solana even if they leave.
    const VILLA_HEAD = 32, VILLA = 768, VILLA_SIZE = VILLA_HEAD + 12 * VILLA, V_PIECES = 44, MODES = ["original", "shell", "empty"], SAVE_GAP = 600;
    const MAGIC = new W.PublicKey("Magic11111111111111111111111111111111111111"), MAGIC_CONTEXT = new W.PublicKey("MagicContext1111111111111111111111111111111");
    const FEE_VAULT = W.PublicKey.findProgramAddressSync([enc.encode("magic-fee-vault"), new W.PublicKey(CFG.validator || "MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57").toBytes()],
      new W.PublicKey("DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh"))[0];
    // Svarga's catalog, in a fixed order: new pieces go at the end, so a saved villa keeps its pieces in a new export
    const PIECES = ["cabin", "loft", "dome", "lodge", "studio", "pergola", "pavilion", "gazebo", "solar", "wall1", "wall2", "wall4",
      "wall6", "frame", "window", "slats", "deck", "stone", "grass", "tile", "sofa", "corner", "chair", "stool", "shelf", "lamp", "screen",
      "coffee", "side", "work", "deskLamp", "piano", "aquarium", "king", "single", "robe", "chest", "mirror", "bath", "wash", "dining",
      "family", "prep", "sink", "hob", "bar", "cool", "plant", "flowers", "bench", "hedge", "palm", "pine", "tree", "cherry", "pool",
      "pond", "spa", "fountain", "parasol", "fire", "rug", "globe", "lantern", "crystal", "orbit", "art",
      "station", "reception", "boardroom", "brief", "filebank", "taskChair"];
    const VILLA_ACCTS = Array.from({ length: 12 }, (_, n) => W.PublicKey.findProgramAddressSync([enc.encode("svarga-villas"), Uint8Array.of(n)], PROGRAM)[0]);
    const PLAY_KEY = new W.PublicKey(PLAY);
    const SHARDS = Array.from({ length: 4 }, (_, i) => W.PublicKey.findProgramAddressSync([enc.encode("play-rel"), Uint8Array.of(i)], PLAY_KEY)[0]);
    const villaCode = (n) => "V" + String(n + 1).padStart(3, "0");
    const plots = () => api.world && api.world.plots;
    let villasOpen = null, villaSaving = false, flushing = false;
    const unsaved = new Map(); // account index -> unix time it may be saved
    const onChain = new Map(), shown = new Map(); // code -> { key, count, layout }; code -> count shown
    function encodeVilla(layout) {
      const mode = MODES.indexOf(layout && layout.mode), items = (layout && layout.items) || [];
      if (mode < 0 || items.length > 180) return null;
      const d = new Uint8Array(4 + items.length * 4);
      d[2] = mode; d[3] = items.length;
      for (let i = 0; i < items.length; i++) {
        const it = items[i], p = PIECES.indexOf(it.id), x = Math.round((it.x + 14) * 2), z = Math.round((it.z + 19) * 2);
        const f = it.f | 0, r = it.r | 0, c = it.c | 0;
        if (p < 0 || x < 0 || x > 56 || z < 0 || z > 64 || f < 0 || f > 3 || r < 0 || r > 3 || c < 0 || c > 7) return null;
        d.set([p, x, z, f | (r << 2) | (c << 4)], 4 + i * 4);
      }
      return d;
    }
    function decodeVilla(t, o) {
      const mode = MODES[t[o + 40]], n = t[o + 41], items = [];
      if (!mode || n > 180) return null;
      for (let i = 0; i < n; i++) {
        const q = o + V_PIECES + i * 4, id = PIECES[t[q]];
        if (!id) return null; // a piece this page doesn't know: leave the villa as it is
        items.push({ id, x: t[q + 1] / 2 - 14, z: t[q + 2] / 2 - 19, f: t[q + 3] & 3, r: (t[q + 3] >> 2) & 3, c: (t[q + 3] >> 4) & 7 });
      }
      return { mode, items };
    }
    function readVillas() {
      return conn.getMultipleAccountsInfo(VILLA_ACCTS).then((list) => {
        villasOpen = list.some(Boolean);
        list.forEach((acc, n) => {
          if (!acc) return;
          const t = bytesOf(acc);
          if (t.length !== VILLA_SIZE || dec.decode(t.slice(0, 8)) !== "SVVILLA1" || t[8] !== n) return;
          const dv = new DataView(t.buffer, t.byteOffset);
          if (t[20] === 1) unsaved.set(n, dv.getUint32(16, true) + SAVE_GAP); else unsaved.delete(n);
          for (let i = 0; i < 12; i++) {
            const o = VILLA_HEAD + i * VILLA, count = dv.getUint32(o + 36, true);
            if (!count) continue;
            const layout = decodeVilla(t, o);
            if (layout) onChain.set(villaCode(n * 12 + i), { key: new W.PublicKey(t.slice(o, o + 32)).toBase58(), count, layout });
          }
        });
        showVillas();
        saveDue();
      }).catch(() => {});
    }
    // save to Solana what is due: one account at a time, by any signed-in player (nothing to pay on the rollup)
    function saveDue() {
      if (!me || flushing || doc.hidden) return;
      const now = chainNow(), n = [...unsaved].find(([, at]) => at <= now)?.[0];
      if (n === undefined) return;
      flushing = true;
      send(me, VILLA_ACCTS[n], Uint8Array.of(10, n), [MAGIC, { pubkey: MAGIC_CONTEXT, isWritable: true }, { pubkey: FEE_VAULT, isWritable: true }])
        .then(() => unsaved.delete(n)).catch(() => { hash = null; unsaved.set(n, now + SAVE_GAP); })
        .finally(() => { flushing = false; });
    }
    // a villa shows its keeper's layout: the program only lets the keeper write it, and the page checks the keeper again
    function showVillas() {
      const P = plots();
      if (!P || !P.apply) return;
      for (const [code, v] of onChain) {
        const n = Number(code.slice(1)) - 1;
        if (order[n] !== v.key || shown.get(code) === v.count) continue;
        const home = api.registry.find(code);
        if (home && home.h && P.apply(home.h, JSON.parse(JSON.stringify(v.layout)))) shown.set(code, v.count);
      }
    }
    const saveButton = doc.getElementById("buildSave");
    if (saveButton) saveButton.addEventListener("click", () => {
      // Svarga's own handler has just saved the layout in this browser; the keeper's copy goes to the rollup too
      if (/^Edit office/.test(doc.getElementById("plotTitle")?.textContent || "")) return; // an office's layout: see offices below
      const home = api.registry.mine(), P = plots();
      if (!me || !home || !home.h || !P || villaSaving) return;
      const data = encodeVilla(P.get(home.h));
      if (!data) { api.notify("Saved in this browser. This layout can't be shared yet."); return; }
      if (villasOpen === false) { api.notify("Saved in this browser. Other players see villas once Svarga's villa accounts are open."); return; }
      const n = Number(home.code.slice(1)) - 1;
      data[0] = 9; data[1] = n;
      villaSaving = true;
      const who = me;
      send(who, VILLA_ACCTS[Math.floor(n / 12)], data, SHARDS, 600000)
        .then(() => { api.notify("Your villa is saved for every player to see."); setTimeout(readVillas, 2000); })
        .catch(() => { hash = null; if (who === me) api.notify("Saved in this browser. Sharing it didn't go through, so press Save again."); })
        .finally(() => { villaSaving = false; });
    });
    readVillas();
    setInterval(() => { if (!doc.hidden) readVillas(); }, 60000);

    // ---------------------------------------------------------------- offices: each kept by one owner, for good
    // The directory (["svarga-offdir", 0]) says who owns which floor; each given office has an account of its own
    // (["svarga-offices", slot]) with what its owner made: name, logo, wall picture, sign colour, website and layout.
    // Only the owner can write it, and the site owner can give a floor, put a wrong name right until the new owner has
    // moved in, and hide harmful pictures. Everything goes through the rollup and saves to Solana as villas do.
    const OFFICES = api.world && api.world.offices && api.world.offices.set ? api.world.offices : null;
    const SITE_OWNER = CFG.siteOwner || "9tyzLT4xd8bhxCzEbPsbjy6onW1Psf5o7H6ge82BC9bq";
    const OFF_SLOTS = 254, OFF_ENTRY = 40, OFF_BODY = 40, OFF_SIZE = 10208, OFF_MAX = OFF_SIZE - OFF_BODY, PART = 900;
    const OFF_MODES = [null, "original", "shell", "empty"], PICS = [null, "image/webp", "image/jpeg", "image/png"];
    const officePda = (seed, n) => W.PublicKey.findProgramAddressSync([enc.encode(seed), Uint8Array.of(n)], PROGRAM)[0];
    const OFF_DIR = officePda("svarga-offdir", 0), offAccts = new Map();
    const offAcct = (n) => { if (!offAccts.has(n)) offAccts.set(n, officePda("svarga-offices", n)); return offAccts.get(n); };
    const two = (n) => String(n).padStart(2, "0"), officeCode = (tower, floor) => "O" + two(tower) + "-" + two(floor);
    const given = new Map(); // code -> { slot, owner, hidden, used }
    const made = new Map(); // slot -> { count, body } as its owner published it
    const officeShown = new Map(); // code -> what it shows now, to change only what changed
    const officeUnsaved = new Map(); // "slot" or "dir" -> when its save is due
    let officesOpen = false, officeBusy = false, officeSaving = false, officeNext = null, officeReading = null;
    function myOffices() { return me ? [...given].filter(([, o]) => o.owner === me.publicKey).map(([code]) => code) : []; }
    function openOffice(code) {
      const at = OFFICES && code && OFFICES.at(code);
      if (at) OFFICES.open(at.b, at.f);
    }
    // a website link: https only, a real host name, no sign-in details in it
    function officeLink(text) {
      let t = String(text || "").trim();
      if (!t) return "";
      if (!/^[a-z][a-z0-9+.-]*:/i.test(t)) t = "https://" + t;
      try {
        const u = new URL(t);
        return u.protocol === "https:" && u.hostname.includes(".") && !u.username && !u.password && enc.encode(u.href).length <= 200 ? u.href : null;
      } catch (_e) { return null; }
    }
    // a stored picture's width and height, read from its first bytes, so a tiny file can't unpack into a huge picture
    function picSize(b, type) {
      const v = new DataView(b.buffer, b.byteOffset, b.byteLength), tag = (o) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);
      try {
        if (type === 3) return b[0] === 0x89 && tag(12) === "IHDR" ? [v.getUint32(16), v.getUint32(20)] : null;
        if (type === 1) {
          if (tag(0) !== "RIFF" || tag(8) !== "WEBP") return null;
          if (tag(12) === "VP8 ") return [v.getUint16(26, true) & 0x3fff, v.getUint16(28, true) & 0x3fff];
          if (tag(12) === "VP8L") { const n = v.getUint32(21, true); return [(n & 0x3fff) + 1, ((n >>> 14) & 0x3fff) + 1]; }
          if (tag(12) === "VP8X") return [(v.getUint32(24, true) & 0xffffff) + 1, (v.getUint32(27, true) >>> 0 & 0xffffff) + 1];
          return null;
        }
        if (type === 2 && b[0] === 0xff && b[1] === 0xd8) {
          for (let o = 2; o + 9 < b.length;) {
            if (b[o] !== 0xff) return null;
            const m = b[o + 1];
            if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [v.getUint16(o + 7), v.getUint16(o + 5)];
            o += 2 + v.getUint16(o + 2);
          }
        }
      } catch (_e) { /* cut short */ }
      return null;
    }
    const b64 = (b) => { let s = ""; for (let i = 0; i < b.length; i += 4096) s += String.fromCharCode(...b.subarray(i, i + 4096)); return btoa(s); };
    const unb64 = (s) => { const t = atob(s), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; };
    // the body: 1, colour, layout (0 the floor's own), pieces, then name, website, logo and picture, each with its length
    function encodeOffice(rec) {
      const items = (rec.layout && rec.layout.items) || [], mode = rec.layout ? OFF_MODES.indexOf(rec.layout.mode) : 0;
      if (mode < 0 || items.length > 180) return null;
      const out = [1, rec.color & 3, mode, items.length];
      for (const it of items) {
        const p = PIECES.indexOf(it.id), x = Math.round((it.x + 32) * 2), z = Math.round((it.z + 32) * 2);
        if (p < 0 || x < 0 || x > 128 || z < 0 || z > 128) return null;
        out.push(p, x, z, (it.f & 3) | ((it.r & 3) << 2) | ((it.c & 7) << 4));
      }
      const name = bytes(rec.name || "", 192), link = enc.encode(rec.link || "");
      out.push(name.length, ...name, link.length, ...link);
      const parts = [Uint8Array.from(out)];
      for (const pic of [rec.logo, rec.photo]) {
        const b = pic ? pic.bytes : new Uint8Array(0);
        parts.push(Uint8Array.of(pic ? pic.type : 0, b.length & 255, b.length >> 8), b);
      }
      const body = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
      let o = 0;
      for (const p of parts) { body.set(p, o); o += p.length; }
      return body.length <= OFF_MAX ? body : null;
    }
    function decodeOffice(b) {
      let o = 4;
      const take = (n) => { if (o + n > b.length) throw new Error("short"); o += n; return b.subarray(o - n, o); };
      try {
        if (b[0] !== 1) return null;
        const mode = OFF_MODES[b[2]], items = [];
        for (let i = 0; i < b[3]; i++) {
          const q = take(4), id = PIECES[q[0]];
          if (!id) return null; // a newer page's piece: leave the floor as it is
          items.push({ id, x: q[1] / 2 - 32, z: q[2] / 2 - 32, f: q[3] & 3, r: (q[3] >> 2) & 3, c: (q[3] >> 4) & 7 });
        }
        const rec = { color: b[1] & 3, layout: mode ? { mode, items } : null };
        rec.name = clean(dec.decode(take(take(1)[0])), 48);
        rec.link = officeLink(dec.decode(take(take(1)[0]))) || "";
        for (const k of ["logo", "photo"]) {
          const h = take(3), pic = take(h[1] | (h[2] << 8)), size = PICS[h[0]] && picSize(pic, h[0]);
          rec[k] = size && size[0] > 0 && size[1] > 0 && size[0] <= 1024 && size[1] <= 1024 ? "data:" + PICS[h[0]] + ";base64," + b64(pic) : "";
        }
        return rec;
      } catch (_e) { return null; }
    }
    // a picture made small enough for its place on Solana; one that already fits stays as it is
    async function fitPicture(url, max) {
      if (!url) return null;
      const m = /^data:(image\/(?:webp|jpeg|png));base64,(.*)$/.exec(url), own = m && unb64(m[2]);
      if (own && own.length <= max) { const s = picSize(own, PICS.indexOf(m[1])); if (s && s[0] <= 1024 && s[1] <= 1024) return { type: PICS.indexOf(m[1]), bytes: own }; }
      const img = new Image(); img.src = url; await img.decode();
      const c = doc.createElement("canvas"), g = c.getContext("2d");
      for (const [side, q] of [[480, 0.8], [420, 0.72], [360, 0.72], [360, 0.55], [300, 0.65], [300, 0.45], [240, 0.6], [240, 0.4], [180, 0.55], [140, 0.5], [100, 0.4], [64, 0.4]]) {
        const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
        c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
        g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, c.width, c.height);
        let out = c.toDataURL("image/webp", q);
        if (!out.startsWith("data:image/webp")) out = c.toDataURL("image/jpeg", q); // Safari writes no WebP
        const b = unb64(out.slice(out.indexOf(",") + 1));
        if (b.length <= max) return { type: out.startsWith("data:image/webp") ? 1 : 2, bytes: b };
      }
      throw new Error("That picture could not be made small enough. Try another one.");
    }
    // sent, and answered by the rollup: says so if it was refused
    async function sure(who, account, data, more, units) {
      const sig = await send(who, account, data, more, units);
      for (let i = 0; i < 40; i++) {
        const st = (await conn.getSignatureStatuses([sig])).value[0];
        if (st && st.err) { const e = st.err.InstructionError; throw Object.assign(new Error("refused"), { code: e && e[1] && e[1].Custom }); }
        if (st) return sig;
        await new Promise((f) => setTimeout(f, 250));
      }
      throw new Error("no answer");
    }
    function readOffices() {
      if (!OFFICES) return Promise.resolve();
      return officeReading || (officeReading = (async () => {
        const acc = await conn.getAccountInfo(OFF_DIR);
        if (!acc) return; // not on this network yet: the panel says coming soon
        const t = bytesOf(acc), dv = new DataView(t.buffer, t.byteOffset);
        if (t.length !== VILLA_HEAD + OFF_SLOTS * OFF_ENTRY || dec.decode(t.slice(0, 8)) !== "SVOFFDR1") return;
        officesOpen = true;
        const help = doc.getElementById("faOffHelp");
        if (help) help.textContent = "Each office has one owner, for good, kept on Solana. The owner adds the name, logo, picture, website and layout.";
        if (t[20] === 1) officeUnsaved.set("dir", dv.getUint32(16, true) + SAVE_GAP); else officeUnsaved.delete("dir");
        const next = new Map();
        for (let n = 0; n < OFF_SLOTS; n++) {
          const o = VILLA_HEAD + n * OFF_ENTRY;
          if (!dv.getUint32(o + 36, true)) continue;
          next.set(officeCode(t[o + 32], t[o + 33]), { slot: n, owner: new W.PublicKey(t.slice(o, o + 32)).toBase58(), hidden: !!(t[o + 34] & 1), used: !!(t[o + 34] & 2) });
        }
        // first only each office's header, then the ones that changed
        const slots = [...next.values()].map((x) => x.slot), stale = [];
        for (let i = 0; i < slots.length; i += 50) {
          const part = slots.slice(i, i + 50), heads = await conn.getMultipleAccountsInfo(part.map(offAcct), { dataSlice: { offset: 0, length: OFF_BODY } });
          part.forEach((n, k) => {
            if (!heads[k]) return;
            const h = bytesOf(heads[k]), hv = new DataView(h.buffer, h.byteOffset), count = hv.getUint32(12, true);
            if (h[20] === 1) officeUnsaved.set(n, hv.getUint32(16, true) + SAVE_GAP); else officeUnsaved.delete(n);
            if (!hv.getUint32(32, true)) { if (!made.has(n)) made.set(n, { count: 0, rec: null }); } // being written: keep what was there
            else if (!made.get(n) || made.get(n).count !== count) stale.push(n);
          });
        }
        for (let i = 0; i < stale.length; i += 10) {
          const part = stale.slice(i, i + 10), full = await conn.getMultipleAccountsInfo(part.map(offAcct));
          part.forEach((n, k) => {
            const b = full[k] && bytesOf(full[k]);
            if (!b || b.length !== OFF_SIZE || dec.decode(b.slice(0, 8)) !== "SVOFFIC1") return;
            const bv = new DataView(b.buffer, b.byteOffset);
            if (bv.getUint32(32, true)) made.set(n, { count: bv.getUint32(12, true), rec: decodeOffice(b.slice(OFF_BODY, OFF_BODY + bv.getUint16(36, true))) });
          });
        }
        const was = new Set(given.keys());
        given.clear();
        for (const [code, o] of next) { given.set(code, o); was.delete(code); }
        for (const code of was) { officeShown.delete(code); OFFICES.set(code, null); }
        const unnamed = [...new Set([...given.values()].map((o) => o.owner))].filter((k) => !names.has(k));
        if (unnamed.length && R && R.findHolderNames) R.findHolderNames(unnamed, (key, name) => { names.set(key, name); showOffices(); }).catch(() => {});
        showOffices();
      })().catch(() => {}).finally(() => { officeReading = null; }));
    }
    function officeRecord(code) { const o = given.get(code), m = o && made.get(o.slot); return (m && m.rec) || null; }
    function showOffices() {
      if (!OFFICES) return;
      let changed = false;
      for (const [code, o] of given) {
        const mine = !!me && o.owner === me.publicKey, rec = o.hidden && !mine ? null : officeRecord(code), who = nameOf(o.owner) || short(o.owner);
        const now = [o.owner, who, o.hidden, mine, (made.get(o.slot) || {}).count].join("|");
        if (officeShown.get(code) === now || (mine && officeBusy)) continue;
        officeShown.set(code, now);
        OFFICES.set(code, rec ? { ...rec, name: rec.name || who } : { name: who, logo: "", photo: "", color: 0, layout: null });
        if (OFFICES.shown() === code) changed = true;
      }
      const list = myOffices();
      officeBtn.hidden = !list.length;
      if (list.length) officeBtn.title = "Your office " + list.join(", ") + ": name, logo, picture, website and layout";
      if (changed && !doc.getElementById("officePanel").hidden) OFFICES.refresh();
    }
    // the parts Smaran adds to the office panel: who keeps it, its website, and what its owner or the site owner can do
    let officeBox = null, linkInput = null;
    if (OFFICES && doc.getElementById("offForm")) {
      officeBox = el("div"); officeBox.id = "faOffice"; doc.getElementById("offHelp").after(officeBox);
      const colours = doc.querySelector("#offForm .offPalette"), label = el("label", null, "Website (opens in a new tab)");
      linkInput = el("input", label); linkInput.type = "text"; linkInput.inputMode = "url"; linkInput.id = "offLink"; linkInput.maxLength = 200; linkInput.placeholder = "https://"; linkInput.autocomplete = "off"; linkInput.autocapitalize = "none"; linkInput.spellcheck = false;
      quiet(linkInput); linkInput.addEventListener("input", () => OFFICES.touch());
      colours.after(label);
      label.style.cssText = "display:grid;gap:6px;margin:12px 0";
      css.textContent += "#faOffice{display:grid;gap:8px;margin:10px 0 16px}#faOffice p{margin:0;font-size:14px;line-height:1.45}#faOffice .row{display:flex;flex-wrap:wrap;gap:8px}#faOffice a,#faOffice button{display:inline-flex;align-items:center;min-height:42px;padding:8px 14px;border-radius:10px;font-weight:650;font-size:14px;text-decoration:none}#faOffice a,#faOffice button.primary{background:var(--aqua);color:#112836}#faOffice input{flex:1;min-width:150px;height:42px;font:16px Space,system-ui,sans-serif;border:1px solid var(--border);border-radius:10px;background:#071123;color:#fff;padding:0 12px;user-select:text}";
    }
    globalThis.SVARGA_OFFICE_SHOWN = (code) => {
      if (!officeBox) return;
      officeBox.replaceChildren();
      const o = given.get(code), rec = officeRecord(code), mine = !!o && !!me && o.owner === me.publicKey, boss = !!me && me.publicKey === SITE_OWNER;
      linkInput.value = (mine && rec && rec.link) || "";
      if (o) {
        el("p", officeBox, mine ? "Your office, for good. Add your name, logo, picture, website and layout, then press Save changes. Everyone sees it."
          : "Kept by " + (nameOf(o.owner) || short(o.owner)) + ", for good.");
        if (o.hidden && (mine || boss)) el("p", officeBox, "The arcade owner has hidden this office's name and pictures from visitors.");
        if (rec && rec.link && (!o.hidden || mine)) {
          const a = el("a", el("div", officeBox, null, "row"), "Open " + new URL(rec.link).hostname + " \u2197");
          a.href = rec.link; a.target = "_blank"; a.rel = "noopener noreferrer nofollow";
        }
      }
      if (!boss || !officesOpen) return;
      const row = el("div", officeBox, null, "row");
      const act = async (button, busy, work, done) => {
        const was = button.textContent; button.disabled = true; button.textContent = busy;
        hash = null; // a new blockhash: the same action done again is a new transaction, not a copy of the last one
        try { await work(); await officeReading; await readOffices(); OFFICES.refresh(); OFFICES.say(done); }
        catch (e) { hash = null; button.disabled = false; button.textContent = was; OFFICES.say(e.code === 27 ? "That office is already given." : e.code === 28 ? "Its owner has moved in, so it is theirs for good." : e.say || "That did not go through. Try again.", true); }
      };
      if (o) {
        const h = el("button", row, o.hidden ? "Show name and pictures" : "Hide name and pictures"); h.type = "button";
        h.onclick = () => act(h, "Saving\u2026", () => sure(me, OFF_DIR, Uint8Array.of(20, o.slot, o.hidden ? 0 : 1)), o.hidden ? "Shown again." : "Hidden from visitors.");
        if (!o.used) { const b = el("button", row, "Take back"); b.type = "button"; b.title = "Only until its owner has saved something there"; b.onclick = () => act(b, "Taking back\u2026", () => sure(me, OFF_DIR, Uint8Array.of(17, o.slot), [{ pubkey: offAcct(o.slot), isWritable: true }]), "Taken back. You can give it again."); }
        return;
      }
      const name = el("input", row), give = el("button", row, "Give this office", "primary");
      name.placeholder = "Their Smaran name"; name.setAttribute("aria-label", "Smaran name of the new owner"); name.autocomplete = "off"; name.autocapitalize = "none"; name.spellcheck = false; name.maxLength = 32; quiet(name);
      give.type = "button";
      let ready = null;
      name.oninput = () => { ready = null; give.textContent = "Give this office"; };
      give.onclick = async () => {
        const typed = name.value.trim();
        if (!typed) { name.focus(); return; }
        if (!ready) { // first tap finds the player, the second gives
          give.disabled = true; give.textContent = "Looking up\u2026";
          let f = null; try { f = await globalThis.Smaran.lookup(typed); } catch (_e) { /* said below */ }
          give.disabled = false;
          if (name.value.trim() !== typed) return;
          if (!f || !f.publicKey) { give.textContent = "Give this office"; OFFICES.say(f ? "No Smaran player has that name. They need to create an account first." : "Could not look up that name. Try again.", true); return; }
          ready = f; give.textContent = "Yes, give " + code + " to " + (f.name || typed);
          OFFICES.say("Check the name, then tap again. It becomes theirs for good once they move in.");
          return;
        }
        const to = ready;
        act(give, "Giving\u2026", async () => {
          const used = new Set([...given.values()].map((x) => x.slot)), open = [];
          for (let n = 0; n < OFF_SLOTS && open.length < 10; n++) if (!used.has(n)) open.push(n);
          const accts = await conn.getMultipleAccountsInfo(open.map(offAcct), { dataSlice: { offset: 0, length: 16 } }), k = accts.findIndex(Boolean);
          if (k < 0) throw Object.assign(new Error("none open"), { say: "No more office accounts are open. The operator opens them with launch/setup.js --offices." });
          const d = new Uint8Array(36), at = /^O(\d+)-(\d+)$/.exec(code);
          d.set([16, open[k], Number(at[1]), Number(at[2])]); d.set(new W.PublicKey(to.publicKey).toBytes(), 4);
          names.set(to.publicKey, to.name || typed);
          await sure(me, OFF_DIR, d, [{ pubkey: offAcct(open[k]), isWritable: true }]);
        }, code + " now belongs to " + (to.name || typed) + ". Ask them to sign in here and tap My office.");
      };
    };
    // an owner pressed Save changes (or saved a layout): fit the pictures, write every part, then publish it whole
    globalThis.SVARGA_OFFICE_SAVED = (code, rec) => {
      const o = given.get(code);
      if (!me || !o || o.owner !== me.publicKey) return;
      const link = officeLink(linkInput && linkInput.value);
      officeNext = { code, slot: o.slot, who: me, rec: { ...rec, link: link || "" }, badLink: link === null };
      if (!officeBusy) saveOffice();
    };
    async function saveOffice() {
      officeBusy = true;
      while (officeNext) {
        const job = officeNext; officeNext = null;
        const tell = (t, bad) => { if (OFFICES.shown() === job.code && !doc.getElementById("officePanel").hidden) OFFICES.say(t, bad); else api.notify(t); };
        try {
          await new Promise((f) => setTimeout(f, 0)); // after Svarga's own message
          if (job.badLink) { tell("That website address does not look right. Use one that starts with https://", true); continue; }
          OFFICES.say("Saving your office\u2026");
          const size = (r) => { const b = encodeOffice(r); return b ? b.length : OFF_MAX; };
          const base = size({ ...job.rec, logo: null, photo: null });
          const logo = await fitPicture(job.rec.logo, job.rec.photo ? 3000 : Math.min(8000, OFF_MAX - base));
          const photo = await fitPicture(job.rec.photo, OFF_MAX - base - (logo ? logo.bytes.length : 0));
          const body = encodeOffice({ ...job.rec, logo, photo });
          if (!body) throw Object.assign(new Error("size"), { say: "This office does not fit. Try a smaller picture or fewer pieces." });
          const acct = offAcct(job.slot), parts = [];
          hash = null; // a new blockhash, so saving the same thing twice is two saves
          for (let at = 0; at < body.length; at += PART) {
            const b = body.subarray(at, at + PART), d = new Uint8Array(4 + b.length);
            d.set([18, job.slot, at & 255, at >> 8]); d.set(b, 4); parts.push(d);
          }
          await blockhash();
          const write = (d) => sure(job.who, acct, d, [OFF_DIR]).catch((e) => { if (e.code !== undefined) throw e; return sure(job.who, acct, d, [OFF_DIR]); });
          await Promise.all(parts.map(write));
          const d = new Uint8Array(36);
          d.set([19, job.slot, body.length & 255, body.length >> 8]); d.set(new Uint8Array(await crypto.subtle.digest("SHA-256", body)), 4);
          await sure(job.who, acct, d, [{ pubkey: OFF_DIR, isWritable: true }]);
          tell("Your office is saved for everyone to see.");
        } catch (e) { hash = null; tell(e.say || "Your office was not saved. Press Save changes again.", true); }
      }
      officeBusy = false;
      setTimeout(readOffices, 500);
    }
    officesReady = true;
    if (OFFICES) {
      readOffices();
      setInterval(() => { if (!doc.hidden) readOffices(); }, 60000);
      // unsaved changes go to Solana from each account's own reserve, by any signed-in page, as for villas
      setInterval(() => {
        if (!me || officeSaving || doc.hidden) return;
        const now = chainNow(), key = [...officeUnsaved].find(([, at]) => at <= now)?.[0];
        if (key === undefined) return;
        officeSaving = true;
        const dir = key === "dir";
        send(me, dir ? OFF_DIR : offAcct(key), Uint8Array.of(21, dir ? 0 : key, dir ? 7 : 8), [MAGIC, { pubkey: MAGIC_CONTEXT, isWritable: true }, { pubkey: FEE_VAULT, isWritable: true }])
          .then(() => officeUnsaved.delete(key)).catch(() => { hash = null; officeUnsaved.set(key, now + SAVE_GAP); })
          .finally(() => { officeSaving = false; });
      }, 20000);
    }

    // ---------------------------------------------------------------- the character each player keeps
    // A signed-in player's chosen character is kept on the chain (the program's kind 5, "svarga-avatars"): account
    // key[0] % 4, one entry per player that only they can write. After sign-in the page wears the saved one, so it
    // follows the player to any device; when they choose another, it is saved (a zero-fee rollup transaction). Any
    // signed-in page saves an account with unsaved changes to Solana from its own reserve, as for villas.
    const AV_ACCTS = Array.from({ length: 4 }, (_, n) => W.PublicKey.findProgramAddressSync([enc.encode("svarga-avatars"), Uint8Array.of(n)], PROGRAM)[0]);
    const AV_HEAD = 32, AV = 48, AV_PER = 212, AV_SIZE = AV_HEAD + AV_PER * AV;
    let avatarFor = "", avatarAcct = -1, savedAvatar = -1, avatarBusy = false, avatarSaving = false;
    const avatarUnsaved = new Map(); // account -> when its save is due
    async function loadAvatar() {
      if (!me) return;
      const key = me.publicKey, kb = new W.PublicKey(key).toBytes(), n = kb[0] % 4;
      avatarFor = ""; avatarAcct = -1; savedAvatar = -1;
      let a = null;
      try { a = await conn.getAccountInfo(AV_ACCTS[n]); } catch (_e) { return; }
      if (!me || me.publicKey !== key) return;
      avatarFor = key;
      const t = a && a.data;
      if (!t || t.length !== AV_SIZE || dec.decode(t.slice(0, 8)) !== "SVAVATR1" || t[8] !== n) return; // not on this network: the browser keeps it
      avatarAcct = n;
      const dv = new DataView(t.buffer, t.byteOffset);
      if (t[20] === 1) avatarUnsaved.set(n, dv.getUint32(16, true) + SAVE_GAP);
      for (let i = 0; i < AV_PER; i++) {
        const o = AV_HEAD + i * AV;
        let same = true;
        for (let b = 0; b < 32 && same; b++) same = t[o + b] === kb[b];
        if (same) { savedAvatar = t[o + 36]; break; }
      }
      if (savedAvatar >= 0 && api.setAvatar && api.avatar() !== savedAvatar) api.setAvatar(savedAvatar);
    }
    setInterval(() => {
      if (!me || avatarFor !== me.publicKey || avatarAcct < 0 || avatarBusy || doc.hidden) return;
      const av = api.avatar();
      if (!(av >= 0 && av < 32) || av === savedAvatar) return;
      avatarBusy = true;
      const n = avatarAcct;
      send(me, AV_ACCTS[n], Uint8Array.of(11, n, av))
        .then(() => { savedAvatar = av; if (!avatarUnsaved.has(n)) avatarUnsaved.set(n, chainNow()); })
        .catch(() => { hash = null; })
        .finally(() => { setTimeout(() => { avatarBusy = false; }, 3000); });
    }, 2000);
    setInterval(() => {
      if (!me || avatarSaving || doc.hidden) return;
      const now = chainNow(), n = [...avatarUnsaved].find(([, at]) => at <= now)?.[0];
      if (n === undefined) return;
      avatarSaving = true;
      send(me, AV_ACCTS[n], Uint8Array.of(12, n), [MAGIC, { pubkey: MAGIC_CONTEXT, isWritable: true }, { pubkey: FEE_VAULT, isWritable: true }])
        .then(() => avatarUnsaved.delete(n)).catch(() => { hash = null; avatarUnsaved.set(n, now + SAVE_GAP); })
        .finally(() => { avatarSaving = false; });
    }, 30000);

    // ---------------------------------------------------------------- every frame: others walk, their names follow them
    let then = performance.now();
    function frame(now) {
      requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - then) / 1000); then = now;
      if (!remotes.size) return;
      tags.hidden = !inCity(); // the others walk in the city scene; their names would float over another place
      if (tags.hidden) return;
      const cam = api.world.renderCamera || api.camera, scale = api.scale, k = 1 - Math.exp(-dt * 6);
      const W2 = innerWidth, H2 = innerHeight;
      for (const a of remotes.values()) {
        const px = a.x, pz = a.z;
        if (Math.hypot(a.gx - a.x, a.gz - a.z, a.gy - a.y) > 30) { a.x = a.gx; a.y = a.gy; a.z = a.gz; } // a jump (tour, map): no slide
        else { a.x += (a.gx - a.x) * k; a.y += (a.gy - a.y) * k; a.z += (a.gz - a.z) * k; }
        a.heading += Math.atan2(Math.sin(a.gh - a.heading), Math.cos(a.gh - a.heading)) * k;
        const step = Math.hypot(a.x - px, a.z - pz), speed = step / (dt || 1) * scale;
        a.walk += ((Math.min(1, speed / 1.01)) - a.walk) * (1 - Math.exp(-dt * 13));
        a.run += ((speed > 1.93 ? Math.min(1, (speed - 1.93) / 1.33) : 0) - a.run) * (1 - Math.exp(-dt * 10));
        a.time += dt;
        a.phase += Math.min(step / a.body.cycle(a.run), dt * 2.28);
        const r = a.body.root;
        r.position.set(a.x, a.y, a.z);
        r.rotation.y = a.heading;
        a.body.pose(a.time, a.phase, a.walk, 0, 0, a.run);
        // the name tag
        const p = r.position.clone();
        p.y += 1.5 / scale;
        const far = p.distanceTo(cam.position) > 70;
        p.project(cam);
        const name = nameOf(a.key) || "Visitor";
        const said = a.say && a.say.until > Date.now() ? a.say.text : "";
        if (far || p.z > 1 || Math.abs(p.x) > 1.1 || Math.abs(p.y) > 1.1) { a.tag.style.display = "none"; continue; }
        a.tag.style.display = "";
        if (a.tag.dataset.t !== name + "|" + said) {
          a.tag.dataset.t = name + "|" + said;
          a.tag.replaceChildren(name);
          if (said) el("b", a.tag, said);
        }
        a.tag.style.transform = `translate(${((p.x + 1) / 2 * W2).toFixed(1)}px,${((1 - p.y) / 2 * H2).toFixed(1)}px) translate(-50%,-100%)`;
      }
    }
    requestAnimationFrame(frame);
    // the villa editor opens only for the signed-in keeper of that villa (as a SmaranWorld village is built only by its keeper)
    Object.defineProperty(globalThis, "SVARGA_OFFICE_EDIT", { value: (code) => !!me && given.get(code)?.owner === me.publicKey });
    Object.defineProperty(globalThis, "SVARGA_CAN_EDIT", { value: (code) => !!me && !!code && api.registry.mine()?.code === code });
    globalThis.SVARGA_SMARAN = Object.freeze({ room: ROOM.toBase58(), chat: CHAT.toBase58(), remotes: () => remotes.size, homes: () => order.length, signedIn: () => !!me,
      villas: () => onChain.size, readVillas, offices: () => given.size, readOffices });
  }

  // ---------------------------------------------------------------- a link to a home, and a first-visit welcome
  // svarga/?home=V004 walks the visitor to that home's door (profile pages and "Share my home" link here)
  function arrive(api) {
    const code = (new URLSearchParams(location.search).get("home") || "").trim().toUpperCase();
    if (/^[VA]\d{3}$/.test(code) && api.registry && api.registry.find) {
      const h = api.registry.find(code);
      if (h) { globalThis.__svargaArrivedHome = true; setTimeout(() => { try { api.registry.enter(h); } catch (e) { /* the home is not ready yet */ } }, 600); arrivalCard(code); return; }
    }
    // ?keeper=KEY (Ludo Freeflow's win screen): that player's home, once the relic records are read
    const keeper = (new URLSearchParams(location.search).get("keeper") || "").trim();
    if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(keeper) && api.registry && api.registry.find) {
      globalThis.__svargaArrivedHome = true;
      const t0 = Date.now();
      const find = () => {
        const ks = globalThis.__svargaKeepers || {}, code = Object.keys(ks).find((c) => ks[c].key === keeper);
        if (code) { const h = api.registry.find(code); if (h) { try { api.registry.enter(h); } catch (e) { /* not ready */ } arrivalCard(code); return; } }
        if (Date.now() - t0 < 20000) setTimeout(find, 700); else { globalThis.__svargaArrivedHome = false; welcome(); }
      };
      setTimeout(find, 800);
      return;
    }
    welcome();
  }
  // whose home a shared link opened: waits up to 15 s for the keepers and their names to be read
  function arrivalCard(code) {
    const doc = document, t0 = Date.now();
    const show = () => {
      const k = (globalThis.__svargaKeepers || {})[code];
      const named = k && k.name && !/…|\.\.\./.test(k.name);
      if (!named && Date.now() - t0 < 15000) { setTimeout(show, 700); return; }
      const box = doc.createElement("div");
      box.className = "glass"; box.setAttribute("role", "status");
      box.style.cssText = "position:fixed;z-index:70;left:12px;right:12px;top:calc(env(safe-area-inset-top) + 64px);max-width:420px;margin:0 auto;padding:12px 16px;border-radius:18px;text-align:center";
      const title = k ? (k.mine ? "Your home" : k.name + "'s home") : "Home " + code;
      const line = k ? (k.mine ? code + ". Yours for good. Share this link with your friends." : code + ". Kept by " + k.name + " for good, earned with a relic.") : code + " has no keeper yet. It goes to a player who wins a relic.";
      box.innerHTML = '<b style="display:block;font-size:18px"></b><span style="display:block;font-size:14px;opacity:.9;margin-top:3px"></span>';
      box.firstChild.textContent = title; box.lastChild.textContent = line;
      doc.body.appendChild(box);
      setTimeout(() => { box.style.transition = "opacity .6s"; box.style.opacity = "0"; setTimeout(() => box.remove(), 700); }, 6000);
    };
    setTimeout(show, 900);
  }
  function welcome() {
    let seen = false;
    try { seen = localStorage.getItem("svarga.fa.welcomed") === "1"; } catch (e) { seen = true; }
    if (seen) return;
    const doc = document, box = doc.createElement("div");
    box.id = "faWelcome"; box.className = "glass"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Welcome to Svarga");
    box.style.cssText = "position:fixed;z-index:70;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom) + 120px);max-width:420px;margin:0 auto;padding:16px 16px 14px;border-radius:20px";
    box.innerHTML = '<b style="display:block;font-size:18px;margin-bottom:6px">Welcome to Svarga</b>' +
      '<span style="display:block;font-size:14px;line-height:1.45;opacity:.92">A city above the clouds. Every player who wins a relic keeps a home here, for good, with their name on it. ' +
      'Walk with the stick, look around by dragging, and find tours in the Menu. Win an online Ludo Freeflow match with all four tokens home to earn yours.</span>' +
      '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button type="button" class="primary" id="faLook">Look around</button><a href="../ludo-freeflow/" class="glass" style="display:inline-flex;align-items:center;padding:8px 14px;border-radius:999px;text-decoration:none;color:inherit;font-weight:700">Play Ludo Freeflow</a></div>';
    (doc.getElementById("hud") || doc.body).append(box);
    const done = () => { box.remove(); try { localStorage.setItem("svarga.fa.welcomed", "1"); } catch (e) { /* private browsing */ } };
    box.querySelector("#faLook").onclick = done;
    box.querySelector("a").onclick = done;
  }

  // ---------------------------------------------------------------- one Menu, and the way back to the arcade
  // On a phone the screen keeps only what a walker needs (the brand, the world map, sign-in, the place card, the stick,
  // walk or fly). Everything else moves, as it is, into one Menu: avatar, camera, people, sound, help, fullscreen,
  // residences, tours, ads, clean view, festivals and the season clock, plus the way back to all the apps.
  function menu() {
    const doc = document;
    const el = (tag, parent, text, cls) => { const x = doc.createElement(tag); if (text) x.textContent = text; if (cls) x.className = cls; if (parent) parent.append(x); return x; };
    const tools = doc.getElementById("tools");
    if (!tools || doc.getElementById("faMenuBtn")) return;
    const css = el("style", doc.head);
    css.textContent = `#faMenuBtn{font-weight:800}#faMenu{position:fixed;z-index:60;top:calc(env(safe-area-inset-top) + 64px);right:12px;width:min(320px,calc(100vw - 24px));max-height:calc(100vh - 120px);overflow:auto;padding:12px;border-radius:18px;display:grid;gap:8px}
#faMenu[hidden]{display:none}#faMenu>*{position:static!important;inset:auto!important;transform:none!important;margin:0!important;width:auto!important;max-width:none!important}
#faMenu .faRow{display:flex;flex-wrap:wrap;gap:8px}#faMenu .faRow>*{position:static!important;inset:auto!important;transform:none!important;margin:0!important}
#faMenu a.faHome{display:block;text-align:center;font-weight:800;text-decoration:none;padding:10px 12px;border-radius:999px;color:inherit}
#faMenu h3{margin:4px 2px 0;font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.75}`;
    const btn = el("button", null, "Menu", "glass");
    btn.id = "faMenuBtn"; btn.type = "button"; btn.setAttribute("aria-haspopup", "true"); btn.setAttribute("aria-expanded", "false");
    const map = doc.getElementById("map");
    if (map) map.before(btn); else tools.append(btn);
    const box = el("div", doc.getElementById("hud") || doc.body, null, "glass");
    box.id = "faMenu"; box.hidden = true; box.setAttribute("role", "menu");
    const home = el("a", box, "\u2190 All Forever Arcade apps", "faHome glass");
    home.href = "../";
    const group = (title, ids) => {
      const found = ids.map((id) => doc.getElementById(id)).filter(Boolean);
      if (!found.length) return;
      el("h3", box, title);
      const row = el("div", box, null, "faRow");
      for (const n of found) row.append(n);
    };
    group("You", ["character", "population"]);
    group("Places and tours", ["keyShow", "rideOpen"]);
    group("This view", ["sound", "help", "full", "cleanUI", "adOpen"]);
    group("Seasons and festivals", ["festBar", "seasonClock"]);
    const close = () => { box.hidden = true; btn.setAttribute("aria-expanded", "false"); };
    btn.onclick = (e) => { e.stopPropagation(); box.hidden = !box.hidden; btn.setAttribute("aria-expanded", String(!box.hidden)); };
    box.addEventListener("click", (e) => { if (e.target.closest("button,a,select")) setTimeout(close, 0); });
    doc.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
    doc.getElementById("scene")?.addEventListener("pointerdown", close);
  }

  if (globalThis.SVARGA_API) { start(globalThis.SVARGA_API); arrive(globalThis.SVARGA_API); }
  else addEventListener("svarga-ready", () => { start(globalThis.SVARGA_API); arrive(globalThis.SVARGA_API); }, { once: true });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", menu, { once: true }); else menu();
})();
