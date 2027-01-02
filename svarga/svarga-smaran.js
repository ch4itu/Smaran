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
      if (creating) { const note = el("p", form, "", "kNote"); el("b", note, "Save your password now."); note.append(" Write it down, or let your browser keep it. Nobody can reset it, not even us. This account is only for signing in: never send money, tokens or NFTs to it. Your name is public and stays for good: don't use your real name."); }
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
          if (seatAfter) { const what = seatAfter; seatAfter = null; sit(what); }
          else if (carroms) carroms.signedIn();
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
      seatAfter = null; if (carroms) carroms.drop();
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
      // the next person here starts their own passport; one not saved yet stays, under its owner's key, until they return
      if (desk && passFor) { passFor = ""; if (JSON.stringify(packed(desk.get())) === passKept) desk.set({ stamps: [], done: 0, pets: [], pet: -1, won: 0 }, ""); }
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
    let order = [], homesRead = false, welcomed = false, homeless = "";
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
      // a player without a home wins one (at the Ludo table, say): show it to them as soon as it is theirs
      if (me && homesRead) { const home = api.registry.mine(); if (!home) homeless = me.publicKey; else if (homeless === me.publicKey) { homeless = ""; welcomeHome(home); } }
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
    // Others are drawn a moment in the past, between two places they really sent, so they walk at their own steady pace
    // instead of rushing to each new place and waiting there. The moment is just longer than the gap between their steps.
    const LAG_MIN = 130, LAG_MAX = 450;
    function trackAdd(a, t, x, y, z, h) {
      const T = a.track, e = T[T.length - 1];
      if (e && e.x === x && e.y === y && e.z === z && e.h === h) return;
      if (e) {
        const gap = t - e.t;
        if (gap > LAG_MAX) T.push({ ...e, t: t - 100 }); // they stood still: the walk starts now
        else {
          a.gaps.push(gap); if (a.gaps.length > 12) a.gaps.shift();
          // steps leave evenly but arrive a little early or late: lean on the usual gap
          const usual = e.t + a.gaps.reduce((m, g) => m + g, 0) / a.gaps.length;
          t = Math.max(e.t + 1, usual + (t - usual) * 0.35);
        }
      }
      T.push({ t, x, y, z, h });
      if (T.length > 40) T.shift();
    }
    function trackAt(a, now, dt) {
      const T = a.track, want = Math.max(LAG_MIN, Math.min(LAG_MAX, Math.max(0, ...a.gaps) * 1.15));
      a.lag += Math.max(-dt * 60, Math.min(dt * 250, want - a.lag)); // the moment itself changes slowly, so nobody jumps
      const t = now - a.lag;
      while (T.length > 2 && T[1].t <= t) T.shift();
      const p = T[0], q = T[1];
      if (!q || t <= p.t) return p;
      const f = Math.min(1, (t - p.t) / (q.t - p.t || 1));
      return { x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f, z: p.z + (q.z - p.z) * f, h: p.h + Math.atan2(Math.sin(q.h - p.h), Math.cos(q.h - p.h)) * f };
    }
    const tags = el("div"); tags.id = "smaranTags"; (doc.getElementById("pins") || doc.body.firstChild).after(tags);
    // a name never hides behind the button to sit at a table (a phone has little room): it moves up, above it
    let sitAt = [], sitRead = 0;
    function overSit(x, y) {
      if (performance.now() - sitRead > 400) { sitRead = performance.now(); sitAt = [...doc.querySelectorAll(".tableSit")].filter((b) => !b.hidden && b.offsetWidth).map((b) => b.getBoundingClientRect()); }
      for (const q of sitAt) if (x > q.left - 60 && x < q.right + 60 && y > q.top - 4 && y < q.bottom + 60) return q.top - 6;
      return y;
    }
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
          a = { key, avatar, body, tag: el("span", tags), x, y, z, heading, track: [], gaps: [], lag: 200, walk: 0, run: 0, phase: 0, time: 0, say: null };
          remotes.set(key, a);
        }
        trackAdd(a, performance.now(), x, y, z, heading);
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
    // fetched again ahead of time, so a walk never stops to wait for it
    let hashing = null;
    async function blockhash() {
      const age = Date.now() - hashAt;
      if (!hash || age > 10000) hashing ||= conn.getLatestBlockhash("confirmed").then((r) => { hash = r.blockhash; hashAt = Date.now(); }).finally(() => { hashing = null; });
      if (!hash || age > 20000) await hashing; else hashing?.catch(() => {});
      return hash;
    }
    // the key pair is a copy taken before any await: signing out wipes the player's key right after
    function send(who, account, data, more = [], units = 0, programId = PROGRAM) {
      const sk = Uint8Array.from(who.secretKey), kp = W.Keypair.fromSecretKey(sk);
      return blockhash().then((recentBlockhash) => {
        const tx = new W.Transaction({ feePayer: kp.publicKey, recentBlockhash });
        if (units) tx.add(W.ComputeBudgetProgram.setComputeUnitLimit({ units }));
        tx.add(new W.TransactionInstruction({ programId, data,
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
    const inCity = () => { if (globalThis.NARAKA?.inside) return false; /* below the garden */ const c = api.current?.(); return !c || c === api.world; };
    // a step goes out every tenth of a second without waiting for the one before to be answered. A browser keeps at most
    // 6 requests to one server going and queues the rest, so on a slow line the steps are spaced to keep about 4 on the way.
    let away = false, onWay = 0, trip = 300;
    setInterval(async () => {
      if (!me || sending || !roomOpen || doc.hidden) return;
      if (!inCity()) {
        if (away || onWay) return;
        sending = true;
        try { await send(me, ROOM, Uint8Array.of(3, ROOM_IDX)); away = true; last = null; } catch (_e) { hash = null; } finally { sending = false; }
        return;
      }
      away = false;
      const s = here(), turned = last ? Math.abs(Math.atan2(Math.sin(s.h - last.h), Math.cos(s.h - last.h))) : 9;
      const moved = last ? Math.hypot(s.x - last.x, s.z - last.z, s.y - last.y) : 9;
      if (last && moved < 0.05 && turned < 0.06 && Date.now() - lastAt < 15000) return;
      if (onWay >= 5 || Date.now() - lastAt < Math.max(95, trip / 4)) return;
      const who = me;
      const at = Date.now();
      onWay++; last = s; lastAt = at;
      try { await send(who, ROOM, moveData(s, moved > 0.05)); trip += (Math.min(2000, Date.now() - at) - trip) * 0.2; } catch (_e) { hash = null; if (last === s) last = null; } finally { onWay--; }
    }, 50);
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
    async function sure(who, account, data, more, units, programId) {
      const sig = await send(who, account, data, more, units, programId);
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
      let kept = null;
      if (t[20] === 1) avatarUnsaved.set(n, dv.getUint32(16, true) + SAVE_GAP);
      for (let i = 0; i < AV_PER; i++) {
        const o = AV_HEAD + i * AV;
        let same = true;
        for (let b = 0; b < 32 && same; b++) same = t[o + b] === kb[b];
        if (same) { savedAvatar = t[o + 36]; if (t[o + 45] === 1) kept = { stamps: dv.getUint32(o + 37, true), done: dv.getUint16(o + 41, true), pets: t[o + 43], pet: t[o + 44] }; break; }
      }
      openPassport(key, kept);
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

    // ---------------------------------------------------------------- words between residents
    // A signed-in player can carry one word a day between two residents (the program's CarryWord). The chain keeps one bit
    // for that couple and day; residents/life.js works out what comes of it, the next day, the same for everyone. Until
    // the account is open on this network, nothing here shows and the residents live as before.
    const WORD_HEAD = 32, WORD_FIRST = 20816, WORD_SPAN = 650, WORD_SIZE = 10208, CARRIER = 36, COUPLES = 84;
    const wordKey = (i) => W.PublicKey.findProgramAddressSync([enc.encode("svarga-words"), Uint8Array.of(i)], PROGRAM)[0];
    const wordDay = () => Math.floor(chainNow() / 86400) - WORD_FIRST, carriers = {};
    let wordsOpen = false, wordsNext = 0, wordsSaving = false, wordBusy = false, wordsSaveAt = 0;
    async function readWords() {
      const day = wordDay(), last = Math.floor(day / WORD_SPAN); if (day < 0 || last > 15) return;
      wordsNext = Date.now() + 60000;
      const got = await conn.getMultipleAccountsInfo(Array.from({ length: last + 1 }, (_, i) => wordKey(i)));
      wordsNext = Date.now() + 300000;
      got.forEach((a, i) => {
        const t = a && a.data && new Uint8Array(a.data); if (!t || t.length !== WORD_SIZE || dec.decode(t.slice(0, 8)) !== "SVWORDS1" || t[8] !== i) return;
        if (i === last) { wordsOpen = true; const v = new DataView(t.buffer, t.byteOffset); wordsSaveAt = t[20] === 1 ? Math.max(1, v.getUint32(16, true) + SAVE_GAP) : 0;
          const who = []; for (let c = 0; c < COUPLES; c++) { const o = WORD_HEAD + c * CARRIER; const on = v.getUint16(o + 32, true); if (on && day - on < 8) who.push([c, new W.PublicKey(t.slice(o, o + 32)).toBase58(), on]); } // whose words were the last ones; on: the day they count
          for (const c of Object.keys(carriers)) delete carriers[c]; const say = () => { for (const [c, k, on] of who) if (nameOf(k)) carriers[c] = { name: nameOf(k), day: on }; }; say();
          const unnamed = [...new Set(who.map((x) => x[1]))].filter((k) => !nameOf(k)); if (unnamed.length && R && R.findHolderNames) R.findHolderNames(unnamed, (key, name) => { names.set(key, name); say(); }).catch(() => {}); }
        dispatchEvent(new CustomEvent("svarga-words", { detail: { idx: i, bytes: t } }));
      });
    }
    /** Says how it went: "kept", "today" (this player's word is used), "taken" (that couple has had one today), "sign in" or "no". */
    async function carryWord(couple) {
      if (!wordsOpen || wordBusy) return "no";
      if (!me) return "sign in";
      const who = me, day = wordDay(), idx = Math.floor(day / WORD_SPAN); if (avatarFor !== who.publicKey || avatarAcct < 0) return "no";
      wordBusy = true;
      try {
        if (savedAvatar < 0) { const av = api.avatar(); await sure(who, AV_ACCTS[avatarAcct], Uint8Array.of(11, avatarAcct, av >= 0 && av < 32 ? av : 0)); savedAvatar = av; } // the player's entry comes first
        await sure(who, wordKey(idx), Uint8Array.of(23, idx, couple), [{ pubkey: AV_ACCTS[avatarAcct], isWritable: true }]);
        if (!avatarUnsaved.has(avatarAcct)) avatarUnsaved.set(avatarAcct, chainNow()); if (!wordsSaveAt) wordsSaveAt = 1;
        return "kept";
      } catch (e) { hash = null; return e && e.code === 25 ? "today" : e && e.code === 27 ? "taken" : "no"; } finally { wordBusy = false; }
    }
    setInterval(() => {
      if (doc.hidden) return;
      if (Date.now() >= wordsNext) readWords().catch(() => { wordsNext = Date.now() + 60000; });
      if (!me || !wordsSaveAt || wordsSaving || chainNow() < wordsSaveAt) return;
      const idx = Math.floor(wordDay() / WORD_SPAN); wordsSaving = true;
      send(me, wordKey(idx), Uint8Array.of(24, idx), [MAGIC, { pubkey: MAGIC_CONTEXT, isWritable: true }, { pubkey: FEE_VAULT, isWritable: true }])
        .then(() => { wordsSaveAt = 0; }).catch(() => { hash = null; wordsSaveAt = chainNow() + SAVE_GAP; }).finally(() => { wordsSaving = false; });
    }, 5000);

    // ---------------------------------------------------------------- the city passport
    // Districts visited, parcels delivered and flying companions, kept beside the character above (SetPassport). On
    // sign-in what the chain has and what this browser has are put together, so nothing earned before signing in, or on
    // another device, is lost. What another player left in this browser is never taken. Points are one balance for the
    // city and the games: online wins are read from the leaderboards of Ludo Freeflow and Carroms, by this page and by the
    // program. The program counts places and deliveries one at a time, by its own clock, so they go there step by step.
    const desk = globalThis.SVARGA_PASSPORT;
    const WIN_POINTS = 30, ludoWins = new Map(), carromWins = new Map(), PLACE_GAP = 11500, PARCEL_GAP = 21500;
    const CARROM_ID = CFG.carromProgram || (CFG.network && CFG.network !== "devnet" ? null : "Fr5Yk7anvb8uk44YuKYqUg21c9yNhTKtsWKepNiqwHX");
    const carromHere = !!CARROM_ID;
    let carromRead = false, ludoPages = [], carromPages = [], passAt = 0;
    const winsRead = () => ludoRead && (carromRead || !carromHere), winsOf = (key) => (ludoWins.get(key) || 0) + (carromWins.get(key) || 0);
    let passFor = "", passKept = "", passBusy = false, passNext = 0;
    const packed = (p) => ({ stamps: p.stamps.reduce((a, i) => (i >= 0 && i < 32 ? a | (1 << i) : a), 0) >>> 0, done: Math.min(65535, p.done), pets: p.pets.reduce((a, i) => a | (1 << i), 0), pet: p.pet + 1 });
    const bitsOf = (v) => Array.from({ length: 32 }, (_, i) => i).filter((i) => (v >>> i) & 1);
    function openPassport(key, kept) {
      if (!desk) return;
      const here = desk.get(), mine = here.who === key, use = mine || !here.who ? packed(here) : { stamps: 0, done: 0, pets: 0, pet: 0 };
      const k = kept || { stamps: 0, done: 0, pets: 0, pet: 0 };
      const both = { stamps: (use.stamps | k.stamps) >>> 0, done: Math.max(use.done, k.done), pets: use.pets | k.pets, pet: mine || !kept ? use.pet : k.pet };
      const spent = (pets) => desk.cost.reduce((a, c, i) => a + ((pets >> i) & 1 ? c : 0), 0);
      const won = winsRead() ? winsOf(key) : mine ? here.won : 0;
      if (spent(both.pets) > 25 + 5 * bitsOf(both.stamps).length + 20 * both.done + WIN_POINTS * won) both.pets = k.pets; // two first gifts can't both be spent
      if (both.pet && !((both.pets >> (both.pet - 1)) & 1)) both.pet = 0;
      desk.set({ stamps: bitsOf(both.stamps), done: both.done, pets: bitsOf(both.pets), pet: both.pet - 1, won }, key);
      passFor = key; passKept = kept ? JSON.stringify(kept) : ""; passNext = 0;
    }
    /** The player's online wins, as the leaderboards have them now: a new win adds its points at once, and says so. */
    let winsWere = null;
    function countWins() {
      if (!desk || !me || passFor !== me.publicKey || !winsRead()) return;
      const p = desk.get(), won = winsOf(passFor), c = carromWins.get(passFor) || 0, was = winsWere && winsWere.key === passFor ? winsWere.c : null;
      winsWere = { key: passFor, c };
      if (won === p.won) return;
      desk.set({ stamps: p.stamps, done: p.done, pets: p.pets, pet: p.pet, won }, passFor);
      const n = won - p.won, game = was === null ? "Online" : c - was === n ? "Carroms" : c === was ? "Ludo" : "Online";
      if (n > 0) api.notify((n === 1 ? game + " win" : n + " " + (game === "Online" ? "online" : game) + " wins") + " \u00b7 +" + WIN_POINTS * n + " points");
    }
    /** What to ask the program for next: one new place, else one delivery, else the companions; and how long to wait for it. */
    function passStep(k, p) {
      const places = (p.stamps & ~k.stamps) >>> 0, kept = (o) => ({ stamps: k.stamps, done: k.done, pets: k.pets, pet: p.pet && (k.pets >> (p.pet - 1)) & 1 ? p.pet : k.pet, ...o });
      if (places) return [kept({ stamps: (k.stamps | (places & -places)) >>> 0 }), PLACE_GAP];
      if (p.done > k.done) return [kept({ done: k.done + 1 }), PARCEL_GAP];
      return [p, 0];
    }
    setInterval(() => {
      if (!desk || !me || passFor !== me.publicKey || avatarFor !== me.publicKey || avatarAcct < 0 || passBusy || doc.hidden || Date.now() < passNext) return;
      const p = packed(desk.get());
      if (JSON.stringify(p) === passKept || (!passKept && !p.stamps && !p.done && !p.pets)) return;
      const [step, gap] = passStep(passKept ? JSON.parse(passKept) : { stamps: 0, done: 0, pets: 0, pet: 0 }, p);
      if (Date.now() - passAt < gap) return;
      const n = avatarAcct, ix = new Uint8Array(11), v = new DataView(ix.buffer), av = api.avatar();
      ix[0] = 22; ix[1] = n; ix[2] = av >= 0 && av < 32 ? av : 0; v.setUint32(3, step.stamps, true); v.setUint16(7, step.done, true); ix[9] = step.pets; ix[10] = step.pet;
      passBusy = true;
      sure(me, AV_ACCTS[n], ix, [...ludoPages, ...carromPages], 600000) // waited for: a step taken too early is refused, and asked for again
        .then(() => { passKept = JSON.stringify(step); passAt = Date.now(); if (!avatarUnsaved.has(n)) avatarUnsaved.set(n, chainNow()); })
        .catch(() => { hash = null; passNext = Date.now() + (gap ? 25000 : 60000); }) // it stays in this browser and is tried again
        .finally(() => { passBusy = false; });
    }, 2500);

    // ---------------------------------------------------------------- the Ludo table in Solstice Plaza
    // Ludo Freeflow, played in the city itself: people sit on the stools as their own avatars, tap to roll, and the
    // table, a machine, moves the tokens. The rules, bots, online tables and relics are the game page's own
    // (ludo-freeflow/, kept unseen in a small frame as the engine: LUDO_TABLE there); this part draws the table, the
    // people and the cameras. Everyone in the plaza sees the match that is on, read from MagicBlock's rollup.
    const LUDO = new W.PublicKey(CFG.ludoProgram || "2i2REZWzDeAqKuJBEypH9fBtVZB6jmZbBRX7YH4fiETp");
    const ludoKey = (i) => W.PublicKey.findProgramAddressSync([enc.encode("lf-table"), Uint8Array.of(i)], LUDO)[0];
    const LUDO_KEYS = [0, 1, 2, 3, 4, 5, 6, 7, 255, 254, 253].map(ludoKey), SPOT = { x: 2.9, z: 11.5 }, TURN = -0.22;
    const TEAMS = ["Coral", "Azure", "Lagoon", "Amber"], TINT = ["#ff6b7d", "#5aa9ff", "#4fe0b0", "#ffc861"];
    let tables = [], winners = [], ludoRead = false, table3 = null, seatAfter = null, waitingSeen = null, game = null, autoRoll = false;
    const seatName = (key) => (key ? nameOf(key) || "A player" : "");
    function parseTable(d, idx) {
      if (!d || d.length !== 512 || dec.decode(d.slice(0, 8)) !== "LUDOFF01" || (d[9] !== 1 && d[9] !== 2)) return null;
      const v = new DataView(d.buffer, d.byteOffset, d.byteLength);
      if (Date.now() / 1000 - Number(v.getBigInt64(24, true)) >= 902) return null; // left behind: the game gives this table away
      const seats = [0, 1, 2, 3].map((n) => {
        const o = 40 + n * 104, on = (d[o + 90] & 3) === 1, key = on ? new W.PublicKey(d.slice(o, o + 32)).toBase58() : "";
        if (on) verify(dec.decode(d.slice(o + 65, o + 65 + Math.min(15, d[o + 64]))), key);
        return { on, key, pieces: [...d.slice(o + 80, o + 84)].map((x) => (x === 255 ? -1 : x)), last: d[o + 88], wait: d[o + 84], rolling: !!d[o + 85] };
      });
      const keys = seats.filter((x) => x.on).map((x) => x.key);
      return keys.length ? { idx, playing: d[9] === 2, code: idx + "-" + v.getUint32(12, true), seats, keys } : null;
    }
    /** The winners on one page of a game's leaderboard; `wins` learns each one's count. */
    function boardRows(b, wins) {
      const v = new DataView(b.buffer, b.byteOffset, b.byteLength), rows = [];
      for (let i = 0, n = v.getUint16(8, true); i < n && 72 + i * 56 <= b.length; i++) {
        const o = 16 + i * 56, won = v.getUint16(o + 48, true);
        if (!won) continue;
        const key = new W.PublicKey(b.slice(o, o + 32)).toBase58();
        wins.set(key, won);
        rows.push({ key, said: dec.decode(b.slice(o + 33, o + 33 + Math.min(15, b[o + 32]))), wins: won, games: v.getUint16(o + 50, true) });
      }
      return rows;
    }
    async function readLudo() {
      const r = await conn.getMultipleAccountsInfo(LUDO_KEYS);
      tables = r.slice(0, 8).map((a, i) => parseTable(a && a.data, i)).filter(Boolean);
      const rows = [], pages = [];
      for (let p = 8; p < r.length; p++) {
        const b = r[p] && r[p].data;
        if (!b || dec.decode(b.slice(0, 8)) !== "LFBOARD1") continue;
        pages.push(LUDO_KEYS[p]);
        rows.push(...boardRows(b, ludoWins));
      }
      if (pages.length) {
        ludoPages = pages;
        winners = rows.sort((x, y) => y.wins - x.wins || x.games - y.games).slice(0, 5);
        for (const w of winners) verify(w.said, w.key);
      }
      ludoRead = true;
      countWins();
      // someone new is waiting for an opponent: tell the city once
      const open = tables.filter((t) => !t.playing && t.keys.length < 4 && !(me && t.keys.includes(me.publicKey)));
      if (waitingSeen && !game) { const t = open.find((x) => !waitingSeen.has(x.code)); if (t && api.panel?.() !== "ludoPanel") api.notify(seatName(t.keys[0]) + " is waiting for a game at the Ludo table in Solstice Plaza."); }
      waitingSeen = new Set(open.map((t) => t.code));
      if (table3) table3.paint();
      if (!ludoPanel.hidden && !veil.hidden) renderLudo();
    }
    // the match people in the plaza see: one being played, else one waiting for players
    const shownTable = () => tables.find((t) => t.playing) || tables[0] || null;

    el("style", doc.head).textContent = `
#ludoPanel,#carromPanel{max-width:460px}
.tableBody{padding:6px var(--pad) var(--pad);display:grid;gap:10px}
.tableBody p{margin:0}
.tableBody button{min-height:46px;border-radius:12px;border:1px solid var(--border);background:#b7cdf413;color:#edf6ff;font-size:15px;padding:8px 14px}
.tableBody button.primary{background:var(--aqua);color:#112836;font-weight:700}
.tableBody .lRow{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-top:1px solid var(--border);font-size:15px}
.tableBody .lRow span{min-width:0;overflow-wrap:anywhere}
.tableBody h3{margin:6px 0 0;font-size:15px}
.tableSit b,.tableSit small{display:block;font:inherit}.tableSit small{font-size:12.5px;font-weight:600;opacity:.85;margin-top:1px}.tableSit [hidden],.tableSit[hidden]{display:none}
.tableSit{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;padding:8px 22px!important;position:absolute;left:50%;bottom:calc(var(--bottom) + 215px);transform:translateX(-50%);min-height:48px;padding:0 20px;border-radius:999px;font-size:16px;font-weight:700;background:var(--aqua);color:#112836;pointer-events:auto;white-space:nowrap}
@media(min-width:700px){.tableSit{bottom:calc(var(--bottom) + 84px)}}
.clean .tableSit{opacity:0;visibility:hidden}
.atLudo #svResidents{visibility:hidden}.atLudo #svResidents *{pointer-events:none!important}.atLudo #hud>*:not(#smaranTags),.atLudo #cross,.atLudo #hint{visibility:hidden!important;pointer-events:none!important}
#ludoGame{position:fixed;inset:0;z-index:40;touch-action:none;user-select:none;-webkit-user-select:none;color:#f2f6ff;font:500 15px/1.35 Space,system-ui,sans-serif}
#ludoGame button{font:inherit;font-weight:700;color:#edf6ff;min-height:46px;padding:0 16px;border-radius:999px;border:1px solid var(--border);background:#081330d9}
#ludoGame button.go{background:var(--aqua);color:#112836;border-color:transparent}
#ludoGame .gTop{position:absolute;left:0;right:0;top:0;padding:calc(10px + env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 0 max(12px,env(safe-area-inset-left));display:grid;gap:8px}
#ludoGame .gRow{display:flex;justify-content:space-between;gap:8px}
#ludoGame .gSeats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;max-width:620px;width:100%;margin:0 auto}
#ludoGame .gSeats span{border:1px solid var(--border);border-top:3px solid var(--c);border-radius:10px;background:#081330d9;padding:5px 8px;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#ludoGame .gSeats span.off{opacity:.45}
#ludoGame .gSeats b{display:block;font-size:15px}
#ludoGame .gLow{position:absolute;left:0;right:0;bottom:0;padding:0 16px calc(18px + env(safe-area-inset-bottom));display:grid;justify-items:center;gap:10px;pointer-events:none}
#ludoGame .gLow>*{pointer-events:auto}
#ludoGame .gSay{margin:0;text-align:center;background:#081330d9;border:1px solid var(--border);border-radius:12px;padding:7px 14px;max-width:min(92vw,440px)}
#ludoGame #ludoTap{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;width:118px;height:118px;border-radius:50%;padding:0;font-size:22px;letter-spacing:.04em;background:radial-gradient(circle at 50% 35%,#ffe2a0,#d9a441 62%,#9a6b22);color:#2a1c08;border:4px solid #f3cf83;box-shadow:0 9px 0 #6f4b16,0 16px 26px #0008;touch-action:none}
#ludoGame #ludoTap b{display:block;font-size:34px;line-height:1}
#ludoGame #ludoTap small{display:block;font-size:12px;letter-spacing:.05em;margin-top:4px}
#ludoGame #ludoTap.down{transform:translateY(7px);box-shadow:0 2px 0 #6f4b16,0 6px 12px #0008}
#ludoGame #ludoTap:disabled{filter:saturate(.35) brightness(.8)}
#ludoGame .gPads{display:grid;grid-template-columns:88px auto 88px;align-items:center;gap:14px}
#ludoGame .gPads button:last-child{padding:0;width:88px}
#ludoGame [hidden]{display:none!important}
#ludoEngine{position:fixed;left:0;bottom:0;width:2px;height:2px;border:0;opacity:.01;pointer-events:none}`;
    const ludoPanel = el("section", veil, null, "panel");
    ludoPanel.id = "ludoPanel"; ludoPanel.hidden = true;
    ludoPanel.setAttribute("role", "dialog"); ludoPanel.setAttribute("aria-modal", "true"); ludoPanel.setAttribute("aria-labelledby", "ludoTitle");
    const lh = el("div", ludoPanel, null, "panelhead");
    el("h2", lh, "The Ludo table").id = "ludoTitle";
    const lx = el("button", lh, "\u00D7", "close");
    lx.type = "button"; lx.setAttribute("aria-label", "Close"); lx.onclick = () => api.close();
    const ludoBody = el("div", ludoPanel); ludoBody.id = "ludoBody"; ludoBody.className = "tableBody";
    let ludoShown = "";
    function renderLudo() {
      const crew = globalThis.SVARGA_RESIDENTS?.company?.() || []; // the AI residents who would come and play now
      const now = JSON.stringify([ludoRead, !!me, tables.map((t) => [t.code, t.playing, t.keys.map(seatName)]), winners.map((w) => [seatName(w.key), w.wins]), crew]);
      if (now === ludoShown && ludoBody.firstChild) return; // nothing changed: a button being tapped stays where it is
      ludoShown = now;
      ludoBody.replaceChildren();
      const button = (parent, text, go, cls) => { const b = el("button", parent, text, cls); b.type = "button"; b.onclick = go; return b; };
      el("p", ludoBody, "Tap to roll. The table moves your tokens. Win online with all four home and you keep a relic, a village and a home here." + (crew.length === 3 ? " The three who would join you now are AI residents of Svarga." : ""), "kNote");
      button(ludoBody, crew.length === 3 ? `Play with ${crew[0]}, ${crew[1]} and ${crew[2]}` : "Sit with bots", () => sit({ bots: true }), "primary");
      button(ludoBody, me ? "Sit and wait for friends" : "Sign in to play with others", () => online({ create: true }));
      if (!ludoRead) el("p", ludoBody, "Looking at the table\u2026", "kNote");
      if (tables.length) {
        el("h3", ludoBody, "Playing now");
        for (const t of tables) {
          const row = el("div", ludoBody, null, "lRow"), mine = !!me && t.keys.includes(me.publicKey);
          el("span", row, t.keys.map(seatName).join(", ") + (t.playing ? " \u00B7 playing" : " \u00B7 waiting, " + t.keys.length + " of 4"));
          if (mine) button(row, "Continue", () => online({ resume: t.idx }));
          else if (!t.playing && t.keys.length < 4) button(row, "Sit down", () => online({ join: t.code }));
        }
      }
      if (winners.length) {
        el("h3", ludoBody, "Most wins");
        winners.forEach((w, i) => { const row = el("div", ludoBody, null, "lRow"); el("span", row, (i + 1) + ". " + seatName(w.key)); el("span", row, w.wins + (w.wins === 1 ? " win" : " wins")); });
      }
    }
    function openLudo() { if (game) return; renderLudo(); api.show("ludoPanel"); readLudo().catch(() => {}); }
    // playing with others needs the player: sign in first, then straight to the seat they chose
    function online(what) {
      if (me) { sit(what); return; }
      seatAfter = what; api.close(); renderSignedOut("Sign in or create an account, and your seat is next."); api.show("smaranPanel");
    }

    // ---------------------------------------------------------------- sitting down, the cameras and getting up
    const VIEWS = ["Behind me", "My eyes", "From above"];
    function sit(what) {
      if (game) return;
      api.close();
      const crew = what.bots && table3 ? globalThis.SVARGA_RESIDENTS?.ludo?.(what.with) || null : null; if (crew) what = { bots: true, company: { names: crew.names, tastes: crew.tastes } };
      if (!table3) { api.notify("The table is not ready yet. Try again in a moment."); return; }
      if (!inCity()) { api.visit(api.places.enter); }
      const root = el("div", doc.body); root.id = "ludoGame";
      const top = el("div", root, null, "gTop"), row = el("div", top, null, "gRow");
      const leave = el("button", row, "Get up"), view = el("button", row, "View: " + VIEWS[0]);
      const seats = el("div", top, null, "gSeats"), chips = TEAMS.map((t, i) => { const c = el("span", seats); c.style.setProperty("--c", TINT[i]); const n = el("span", c); n.style.cssText = "display:block;border:0;padding:0;background:none"; return { c, n, b: el("b", c) }; });
      const low = el("div", root, null, "gLow"), say = el("p", low, "Taking your seat\u2026", "gSay"); say.setAttribute("role", "status");
      const act = el("button", low, "Invite friends", "go"), pads = el("div", low, null, "gPads"); el("i", pads);
      const tap = el("button", pads), face = el("b", tap, "TAP"), word = el("small", tap, "tap or hold"), auto = el("button", pads); tap.id = "ludoTap";
      const showAuto = () => { auto.textContent = autoRoll ? "Auto on" : "Auto"; auto.className = autoRoll ? "go" : ""; auto.setAttribute("aria-pressed", String(autoRoll)); if (g.engine) g.engine.auto(autoRoll); };
      auto.onclick = () => { autoRoll = !autoRoll; showAuto(); };
      for (const b of [leave, view, act, tap, auto]) b.type = "button";
      act.hidden = true; tap.disabled = true;
      const frame = el("iframe", doc.body); frame.id = "ludoEngine"; frame.title = "Ludo rules"; frame.tabIndex = -1; frame.setAttribute("aria-hidden", "true");
      const c = api.camera, g = { root, frame, engine: null, st: null, view: 0, az: 0, el: 0.66, zoom: 1, yaw: 0, pitch: 0, seat: 0, cam: null, at: null, tapAt: 0, note: "", noteUntil: 0,
        park: { x: c.position.x, y: c.position.y, z: c.position.z, q: c.quaternion.clone() } };
      g.crew = crew; game = g; showAuto();
      doc.body.classList.add("atLudo");
      // looking around: drag to turn, pinch or wheel to come closer
      const fingers = new Map(); let gap = 0;
      root.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) return; fingers.set(e.pointerId, [e.clientX, e.clientY]); try { root.setPointerCapture(e.pointerId); } catch (_e) { /* the finger is gone */ } });
      root.addEventListener("pointermove", (e) => {
        const f = fingers.get(e.pointerId); if (!f) return;
        const dx = e.clientX - f[0], dy = e.clientY - f[1]; f[0] = e.clientX; f[1] = e.clientY;
        if (fingers.size > 1) { const [p, q] = [...fingers.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (gap) g.zoom = clampTo(g.zoom * gap / d, 0.55, 1.6); gap = d; return; }
        if (g.view === 1) { g.yaw = clampTo(g.yaw - dx * 0.005, -1.5, 1.5); g.pitch = clampTo(g.pitch - dy * 0.004, -0.5, 0.9); }
        else { g.az -= dx * 0.008; if (g.view === 0) g.el = clampTo(g.el + dy * 0.005, 0.2, 1.35); }
      });
      const up = (e) => { fingers.delete(e.pointerId); gap = 0; };
      root.addEventListener("pointerup", up); root.addEventListener("pointercancel", up);
      root.addEventListener("wheel", (e) => { e.preventDefault(); g.zoom = clampTo(g.zoom * (1 + e.deltaY * 0.001), 0.55, 1.6); }, { passive: false });
      view.onclick = () => { g.view = (g.view + 1) % 3; g.az = g.yaw = g.pitch = 0; g.zoom = 1; view.textContent = "View: " + VIEWS[g.view]; };
      // rolling: every tap asks for one roll, and holding the button keeps asking
      let held = 0;
      const press = () => { if (tap.disabled || !g.engine) return; g.engine.tap(); g.tapAt = performance.now(); tell(); tap.classList.add("down"); setTimeout(() => tap.classList.remove("down"), 90); if (navigator.vibrate) { try { navigator.vibrate(8); } catch (_e) { /* not on every phone */ } } };
      const release = () => { clearInterval(held); held = 0; };
      tap.onpointerdown = (e) => { e.preventDefault(); press(); release(); held = setInterval(press, 200); };
      tap.onpointerup = tap.onpointercancel = tap.onpointerleave = release;
      tap.oncontextmenu = (e) => e.preventDefault();
      const keys = (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        e.stopImmediatePropagation();
        if (e.type !== "keydown") return;
        if (e.code === "Space" || (e.code === "Enter" && !(doc.activeElement && doc.activeElement.closest("#ludoGame")))) { e.preventDefault(); press(); }
        else if (e.code === "KeyC" && !e.repeat) view.click();
      };
      addEventListener("keydown", keys, true); addEventListener("keyup", keys, true);
      const close = () => {
        if (game !== g) return;
        release(); clearInterval(g.timer); if (crew) crew.leave();
        removeEventListener("keydown", keys, true); removeEventListener("keyup", keys, true);
        game = null; doc.body.classList.remove("atLudo");
        root.remove(); frame.remove();
        c.position.set(g.park.x, g.park.y, g.park.z); c.quaternion.copy(g.park.q);
        readLudo().catch(() => {});
      };
      let sure = 0;
      leave.onclick = async () => {
        const live = g.st && g.st.online && g.st.phase === "playing" && g.st.seat !== null;
        if (live && Date.now() > sure) { sure = Date.now() + 5000; leave.textContent = "Forfeit? Tap again"; setTimeout(() => { if (Date.now() >= sure) leave.textContent = "Get up"; }, 5100); return; }
        leave.disabled = true;
        if (g.engine) { try { await Promise.race([g.engine.leave(), new Promise((r) => setTimeout(r, 4000))]); } catch (_e) { /* leaving anyway */ } }
        close();
      };
      act.onclick = async () => {
        const st = g.st; if (!st || !g.engine) return;
        if (st.phase === "lobby") {
          const url = g.engine.link(), text = "Sit with me at the Ludo table. You only need a username and a password.";
          if (navigator.share) { try { await navigator.share({ title: "Ludo in Svarga", text, url }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
          try { await navigator.clipboard.writeText(url); g.note = "Link copied. Send it to your friends."; } catch (_e) { g.note = url; }
          g.noteUntil = Date.now() + 5000;
        } else if (st.claim) {
          act.disabled = true;
          try { const name = await g.engine.claim((t) => { g.note = t; g.noteUntil = Date.now() + 60000; }); g.note = (name || "Your relic") + " is yours for good. Get up and see your home."; g.noteUntil = Date.now() + 600000; }
          catch (e) { g.note = e.message || "That did not work. Try again."; g.noteUntil = Date.now() + 8000; }
          act.disabled = false;
        } else if (st.phase === "finished") {
          act.disabled = true; g.note = "";
          if (st.online) await g.engine.leave();
          const ok = await g.engine.start(null, st.online ? { create: true } : { ...what, bots: true }); if (crew && !st.online) crew.again();
          act.disabled = false;
          if (!ok) { g.note = g.engine.state().msg || "No table right now. Try again in a minute."; g.noteUntil = Date.now() + 8000; }
        }
      };
      const tell = () => {
        if (!g.engine) return;
        let st; try { st = g.engine.state(); } catch (_e) { return; }
        g.st = st; g.seat = st.seat === null || st.seat < 0 ? 0 : st.seat;
        st.seats.forEach((x, i) => {
          const mine = st.seat === i, name = !x.on ? "Empty" : mine ? "You" : st.online ? seatName(x.key) || x.name : crew ? crew.names[i - 1] : TEAMS[i];
          if (x.key) verify(x.name === "YOU" ? me && me.name : x.name, x.key);
          chips[i].c.className = x.on ? "" : "off"; chips[i].n.textContent = name; chips[i].b.textContent = x.on ? x.pieces.filter((v) => v === 56).length + "/4 home" : "\u00A0";
        });
        if (crew && !st.online && (st.phase === "playing" || st.phase === "finished")) crew.see(st.seats, st.winner, performance.now());
        const m = st.seats[g.seat], n = st.seats.filter((x) => x.on).length, w = st.winner;
        let line = "";
        if (st.phase === "lobby") line = n < 2 ? "Your seat is ready. The match starts 30 seconds after one more player sits down." : st.seconds > 0 ? "Starts in " + st.seconds + " seconds" : "Starting\u2026";
        else if (st.phase === "finished") line = w === st.seat ? (st.claim ? "You win! Your relic is waiting." : "You win!") : w !== null && w >= 0 ? (st.online ? seatName(st.seats[w].key) : crew ? crew.names[w - 1] : TEAMS[w]) + " wins this one." : "The match is over.";
        else if (st.phase === "opening") line = "Opening the table\u2026";
        else if (!m.last) line = "Tap or hold to roll, or switch on Auto. Nobody waits for a turn.";
        else line = "You rolled " + m.last + (m.pieces.every((v) => v < 0) ? ". A 6 brings a token out." : m.last === 6 ? "!" : ""); // steady words: only the number changes
        const shows = st.phase === "playing" && m.last ? String(m.last) : "TAP"; if (face.textContent !== shows) { face.textContent = shows; word.textContent = m.last ? "TAP" : "tap or hold"; } // the last roll, on the button itself
        if (g.note && Date.now() < g.noteUntil) line = g.note;
        if (say.textContent !== line) say.textContent = line;
        pads.hidden = st.phase !== "playing"; tap.disabled = st.phase !== "playing" || st.seat === null;
        const label = st.phase === "lobby" ? "Invite friends" : st.phase === "finished" ? (st.claim ? "Claim my relic" : "Play again") : "";
        act.hidden = !label; if (label && act.textContent !== label) act.textContent = label;
      };
      g.timer = setInterval(tell, 100);
      const who = me;
      frame.onload = async () => {
        frame.onload = null;
        try {
          const T = frame.contentWindow.LUDO_TABLE;
          // forgetting this copy (when the frame closes) leaves the player signed in to Svarga
          const player = who && { name: who.name, publicKey: who.publicKey, get secretKey() { return who.secretKey; }, forget() {} };
          const ok = await T.start(player, what);
          if (game !== g) return;
          g.engine = T; T.auto(autoRoll);
          if (!ok) { api.notify(T.state().msg || "That seat is taken. Try another table."); close(); return; }
          tell();
        } catch (e) { if (game === g) { api.notify("The table could not open. Check your connection and try again."); close(); } }
      };
      frame.src = "../ludo-freeflow/?in=svarga";
    }
    const clampTo = (v, a, b) => Math.max(a, Math.min(b, v));

    // ---------------------------------------------------------------- the table: a machine in the city's own style
    const sitBtn = el("button", hud); el("b", sitBtn, "Sit at the Ludo table"); const sitGoal = el("small", sitBtn, "Win online and a home here is yours");
    sitBtn.id = "ludoSit"; sitBtn.className = "tableSit"; sitBtn.type = "button"; sitBtn.hidden = true; sitBtn.onclick = openLudo;
    function buildTable() {
      const world = api.world, scene = world && world.scene;
      if (!scene || !scene.traverse || !world.dark || !world.draw) return null;
      const got = {};
      scene.traverse((o) => {
        if (!o.isMesh || o.isInstancedMesh) return;
        const g = o.geometry, m = o.material;
        if (g && !got[g.type]) got[g.type] = g.constructor;
        if (m && !Array.isArray(m) && !got[m.type]) got[m.type] = m.constructor;
        if (!got.Mesh && g && g.type === "BoxGeometry") got.Mesh = o.constructor;
      });
      const { Mesh, BoxGeometry: Box, CylinderGeometry: Cyl, PlaneGeometry: Plane, SphereGeometry: Ball, TorusGeometry: Ring, MeshLambertMaterial: Lambert, MeshBasicMaterial: Basic } = got;
      const Texture = Object.getPrototypeOf(world.dark.constructor);
      if (!Mesh || !Box || !Cyl || !Plane || !Ball || !Ring || !Lambert || !Basic || typeof Texture !== "function") return null;
      const Group = Object.getPrototypeOf(Mesh), paints = {};
      const NAVY = 0x1b2a4c, DEEP = 0x101a33, GOLD = 0xd9a441, BRASS = 0xa97a2e, AQUA = 0x74f9e1;
      const mat = (c) => paints[c] || (paints[c] = new Lambert({ color: c, emissive: c, emissiveIntensity: 0.16 }));
      const lit = (c) => paints["l" + c] || (paints["l" + c] = new Basic({ color: c }));
      const root = new Group(); root.position.set(SPOT.x, 0.02, SPOT.z); root.rotation.y = TURN;
      const add = (geo, m, x, y, z, to) => { const o = new Mesh(geo, m); o.position.set(x, y, z); (to || root).add(o); return o; };
      const ring = (r, t, m, y, to) => { const o = add(new Ring(r, t, 8, 56), m, 0, y, 0, to); o.rotation.x = Math.PI / 2; return o; };
      const picture = (w, h, px, py) => { const c = doc.createElement("canvas"); c.width = px; c.height = py; const t = new Texture(c); t.colorSpace = "srgb"; return { g: c.getContext("2d"), t, o: new Mesh(new Plane(w, h), new Basic({ map: t })) }; };
      const HEX = TINT.map((t) => parseInt(t.slice(1), 16));
      // the floor plate, the column with its three cogs, the drum and the drive ring
      add(new Cyl(1.72, 1.76, 0.05, 48), mat(DEEP), 0, 0.02, 0); ring(1.68, 0.018, lit(AQUA), 0.05); ring(1.0, 0.012, mat(GOLD), 0.05);
      add(new Cyl(0.46, 0.62, 0.1, 32), mat(BRASS), 0, 0.09, 0); add(new Cyl(0.2, 0.26, 0.36, 24), mat(NAVY), 0, 0.3, 0); ring(0.225, 0.02, lit(AQUA), 0.3);
      const cog = (r, h, n, m, x, y, z, to) => { const w = new Group(); w.position.set(x, y, z); (to || root).add(w); add(new Cyl(r, r, h, 24), m, 0, 0, 0, w); const tooth = new Box(r * 0.2, h, r * 0.24); for (let i = 0; i < n; i++) { const a = i / n * TAU, o = add(tooth, m, Math.sin(a) * r * 1.06, 0, Math.cos(a) * r * 1.06, w); o.rotation.y = a; } return w; };
      const cogs = [0, 1, 2].map((i) => { const a = i / 3 * TAU + 0.5; return cog(0.17, 0.045, 10, mat(i % 2 ? BRASS : GOLD), Math.sin(a) * 0.42, 0.4, Math.cos(a) * 0.42); });
      add(new Cyl(0.98, 0.62, 0.1, 48), mat(NAVY), 0, 0.47, 0); add(new Cyl(1.04, 1.04, 0.07, 56), mat(DEEP), 0, 0.555, 0);
      const drive = cog(0.955, 0.035, 36, mat(BRASS), 0, 0.5, 0); drive.scale.set(1.06, 1, 1.06);
      ring(1.04, 0.022, mat(GOLD), 0.59);
      // the board: a glass Ludo board, 15 squares a side
      const B = 1.24, top = picture(B, B, 750, 750);
      if (!top.g) return null;
      const PATH = [[6,13],[6,12],[6,11],[6,10],[6,9],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8],[0,7],[0,6],[1,6],[2,6],[3,6],[4,6],[5,6],[6,5],[6,4],[6,3],[6,2],[6,1],[6,0],[7,0],[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[9,6],[10,6],[11,6],[12,6],[13,6],[14,6],[14,7],[14,8],[13,8],[12,8],[11,8],[10,8],[9,8],[8,9],[8,10],[8,11],[8,12],[8,13],[8,14],[7,14],[6,14]];
      const BASE = [[0, 9], [0, 0], [9, 0], [9, 9]], LANES = [[7, 13, 0, -1], [1, 7, 1, 0], [7, 1, 0, 1], [13, 7, -1, 0]];
      const lane = (p, i) => [LANES[p][0] + LANES[p][2] * i, LANES[p][1] + LANES[p][3] * i];
      {
        const g = top.g, S = 50, cell = (x, y, c) => { g.fillStyle = c; g.fillRect(x * S + 1.5, y * S + 1.5, S - 3, S - 3); };
        g.fillStyle = "#0d1730"; g.fillRect(0, 0, 750, 750);
        BASE.forEach(([x, y], p) => {
          g.fillStyle = TINT[p]; g.globalAlpha = 0.9; g.fillRect(x * S + 4, y * S + 4, 292, 292); g.globalAlpha = 1;
          g.fillStyle = "#13203f"; g.fillRect(x * S + 42, y * S + 42, 216, 216);
          for (const [a, b] of [[1.65, 1.65], [4.35, 1.65], [1.65, 4.35], [4.35, 4.35]]) { g.strokeStyle = TINT[p]; g.lineWidth = 5; g.beginPath(); g.arc((x + a) * S, (y + b) * S, 24, 0, 7); g.stroke(); }
        });
        PATH.forEach(([x, y]) => cell(x, y, "#2a3b66"));
        for (let p = 0; p < 4; p++) { cell(...PATH[p * 13], TINT[p]); for (let i = 0; i < 5; i++) cell(...lane(p, i), TINT[p]); }
        g.textAlign = "center"; g.textBaseline = "middle"; g.font = "700 28px system-ui";
        for (const r of [0, 8, 13, 21, 26, 34, 39, 47]) { g.fillStyle = r % 13 ? "#ffd98a" : "#13203f"; g.fillText("\u2605", (PATH[r][0] + 0.5) * S, (PATH[r][1] + 0.54) * S); }
        [[300, 450, 450, 450, 0], [300, 300, 300, 450, 1], [300, 300, 450, 300, 2], [450, 300, 450, 450, 3]].forEach(([a, b, c, e, k]) => { g.fillStyle = TINT[k]; g.beginPath(); g.moveTo(a, b); g.lineTo(c, e); g.lineTo(375, 375); g.fill(); });
        g.fillStyle = "#13203f"; g.beginPath(); g.arc(375, 375, 30, 0, 7); g.fill(); g.strokeStyle = "#d9a441"; g.lineWidth = 5; g.stroke();
        g.strokeStyle = "#d9a441"; g.lineWidth = 6; g.strokeRect(3, 3, 744, 744);
        top.t.needsUpdate = true;
        top.o.material.color.setScalar(0.92); top.o.rotation.x = -Math.PI / 2; top.o.position.y = 0.615; root.add(top.o);
        add(new Box(B + 0.05, 0.035, B + 0.05), mat(GOLD), 0, 0.594, 0);
      }
      const Y = 0.618, place = (x, y) => [((x + 0.5) / 15 - 0.5) * B, ((y + 0.5) / 15 - 0.5) * B];
      const spot = (p, i, v) => {
        if (v < 0) return place(BASE[p][0] + 1.15 + (i % 2) * 2.7, BASE[p][1] + 1.15 + (i >> 1) * 2.7);
        if (v >= 56) { const o = (i - 1.5) * 0.5, d = LANES[p]; return place(7 - d[2] * 1.05 + (d[2] ? 0 : o), 7 - d[3] * 1.05 + (d[3] ? 0 : o)); }
        return place(...(v < 51 ? PATH[(p * 13 + v) % 52] : lane(p, v - 51)));
      };
      // tokens: brass feet, so they look driven by the table and not by a hand
      const foot = new Cyl(0.034, 0.038, 0.016, 20), stem = new Cyl(0.014, 0.03, 0.06, 16), knob = new Ball(0.024, 16, 12);
      const tokens = TINT.map((_, p) => [0, 1, 2, 3].map((i) => { const o = new Group(); root.add(o); add(foot, mat(GOLD), 0, 0.008, 0, o); add(stem, mat(HEX[p]), 0, 0.044, 0, o); add(knob, mat(HEX[p]), 0, 0.085, 0, o); const [x, z] = spot(p, i, -1); o.position.set(x, Y, z); return { o, v: -1, goal: -1, t: 0, from: [x, z], to: [x, z] }; }));
      // at each side: a stool, a die in its cradle on the left, and on the right a brass button, under the hand that presses it
      const SIDE = [[0, 1], [-1, 0], [0, -1], [1, 0]], faces = [1, 6, 2, 5, 3, 4]; // the die's px, nx, py, ny, pz, nz are set below
      const pips = (n) => { const c = doc.createElement("canvas"); c.width = c.height = 96; const g = c.getContext("2d"); g.fillStyle = "#fff4da"; g.fillRect(0, 0, 96, 96); g.fillStyle = "#1b2a4c"; const at = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] }[n]; for (const [x, y] of at) { g.beginPath(); g.arc(24 + x * 24, 24 + y * 24, 10, 0, 7); g.fill(); } const t = new Texture(c); t.colorSpace = "srgb"; t.needsUpdate = true; return new Basic({ map: t }); };
      const dieFace = {}; for (const n of faces) dieFace[n] = pips(n);
      const dieMat = [2, 5, 1, 6, 3, 4].map((n) => dieFace[n]), dieBox = new Box(0.1, 0.1, 0.1);
      const LAND = { 1: [0, 0], 6: [Math.PI, 0], 3: [-Math.PI / 2, 0], 4: [Math.PI / 2, 0], 2: [0, Math.PI / 2], 5: [0, -Math.PI / 2] };
      const places = SIDE.map(([x, z], p) => {
        const s = new Group(); s.position.set(x * 1.3, 0, z * 1.3); s.rotation.y = Math.atan2(-x, -z); root.add(s); // +z looks at the table
        add(new Cyl(0.2, 0.24, 0.05, 28), mat(BRASS), 0, 0.07, 0, s); add(new Cyl(0.05, 0.07, 0.26, 14), mat(NAVY), 0, 0.2, 0, s);
        add(new Cyl(0.24, 0.2, 0.07, 28), mat(HEX[p]), 0, 0.345, 0, s); { const r = add(new Ring(0.235, 0.014, 8, 36), mat(GOLD), 0, 0.37, 0, s); r.rotation.x = Math.PI / 2; }
        const pad = new Group(); pad.position.set(x * 0.835 + z * 0.13, 0.6, z * 0.835 - x * 0.13); root.add(pad);
        add(new Cyl(0.085, 0.095, 0.03, 28), mat(GOLD), 0, 0.005, 0, pad);
        const cap = add(new Cyl(0.062, 0.068, 0.04, 24), lit(HEX[p]), 0, 0.035, 0, pad);
        const cradle = new Group(); cradle.position.set(x * 0.835 - z * 0.14, 0.6, z * 0.835 + x * 0.14); root.add(cradle);
        add(new Cyl(0.1, 0.11, 0.025, 28), mat(GOLD), 0, 0.005, 0, cradle);
        const die = new Mesh(dieBox, dieMat); die.position.y = 0.075; cradle.add(die);
        return { x, z, s, cap, die, spin: 0, value: 0, press: 0, body: null, who: "", tag: el("span", tags) };
      });
      for (const q of places) q.tag.style.display = "none";
      // the sign behind the table: who is playing, and who has won most
      const board = new Group(); board.position.set(0, 0, -2.05); root.add(board);
      for (const x of [-1.12, 1.12]) add(new Cyl(0.035, 0.045, 2, 12), mat(BRASS), x, 1, 0, board);
      add(new Box(2.5, 1.62, 0.07), mat(GOLD), 0, 1.75, 0, board);
      const sign = picture(2.42, 1.54, 768, 489); sign.o.position.set(0, 1.75, 0.04); board.add(sign.o);
      let was = "";
      function paint() {
        const t = shownTable(), line = !t ? "Sit down and play" : t.playing ? "A match is on" : seatName(t.keys[0]) + " is waiting for you";
        const now = line + JSON.stringify(winners.map((w) => [seatName(w.key), w.wins]));
        if (now === was) return;
        was = now;
        const g = sign.g, F = "Space,system-ui,sans-serif";
        g.fillStyle = "#0d1730"; g.fillRect(0, 0, 768, 489);
        g.textAlign = "left"; g.textBaseline = "alphabetic";
        g.fillStyle = "#ffd98a"; g.font = "700 62px " + F; g.fillText("LUDO TABLE", 38, 86, 692);
        g.fillStyle = "#74f9e1"; g.font = "600 35px " + F; g.fillText(line, 38, 136, 692);
        TINT.forEach((c, i) => { g.fillStyle = c; g.fillRect(38 + i * 173, 160, 165, 5); });
        g.fillStyle = "#eef4ff"; g.font = "600 36px " + F;
        if (!winners.length) { g.fillText("No winners yet.", 38, 236, 692); g.fillText("Your name could be the first.", 38, 288, 692); }
        winners.forEach((w, i) => { const y = 218 + i * 55; g.textAlign = "left"; g.fillStyle = i ? "#b9c8ea" : "#ffd98a"; g.fillText(i + 1 + "  " + seatName(w.key), 38, y, 480); g.textAlign = "right"; g.fillStyle = "#b9c8ea"; g.fillText(w.wins + (w.wins === 1 ? " win" : " wins"), 730, y); });
        sign.t.needsUpdate = true;
      }
      paint();
      scene.add(root); root.updateMatrixWorld(true);

      // what is drawn: the match this player sits in, else the one the plaza is watching
      let motion = 0;
      const cam = api.camera.clone(), V = () => api.camera.position.clone(), eyeAt = V(), lookAt = V(), wantEye = V(), wantLook = V(); let fresh = true;
      function view() {
        if (game && game.st) return { mine: game.seat, online: game.st.online, seats: game.st.seats };
        if (game) return { mine: 0, online: false, seats: SIDE.map((_, p) => ({ on: p === 0, key: me ? me.publicKey : "", pieces: [-1, -1, -1, -1], last: 0 })) };
        const t = shownTable();
        return { mine: -1, online: true, seats: t ? t.seats : SIDE.map(() => ({ on: false, key: "", pieces: [-1, -1, -1, -1], last: 0 })) };
      }
      const looks = (key) => { const r = remotes.get(key); if (r) return r.avatar; let h = 0; for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % Math.max(1, api.avatars.length); };
      globalThis.__ludoLag = () => { let n = 0; for (const row of tokens) for (const k of row) if (k.goal > k.v) n += k.goal - k.v; return n; };
      function update(dt, now) {
        const near = Math.hypot(api.camera.position.x - SPOT.x, api.camera.position.z - SPOT.z) < 80;
        root.visible = near; if (!near && !game) { for (const q of places) { q.tag.style.display = "none"; if (q.body) q.body.root.visible = false; } return; }
        board.visible = !game;
        const w = view(), n = Math.max(1, api.avatars.length);
        w.seats.forEach((x, p) => {
          const q = places[p], mine = p === w.mine;
          // the person on the stool, as their own avatar
          const who = !x.on ? "" : mine ? "me" + api.avatar() : w.online && x.key ? x.key + looks(x.key) : "bot" + p + (game && game.crew ? game.crew.names[p - 1] : "");
          if (q.who !== who) {
            if (q.body) { q.body.remove(); q.body = null; }
            q.who = who;
            if (who) {
              q.body = api.makeAvatar(mine ? api.avatar() : w.online && x.key ? looks(x.key) : game && game.crew ? game.crew.looks[p - 1] : (api.avatar() + 2 + p * 3) % n);
              const c = Math.cos(TURN), s = Math.sin(TURN), sx = q.x * 1.3, sz = q.z * 1.3;
              q.body.root.position.set(SPOT.x + sx * c + sz * s, 0.02, SPOT.z - sx * s + sz * c);
              q.body.root.rotation.y = q.s.rotation.y + TURN;
            }
          }
          // the die turns while it is thrown, and lands on what was rolled
          const thrown = x.rolling || (x.last && x.last !== q.value) || (x.wait && !q.waited);
          if (thrown && q.spin <= 0.05) { q.spin = 0.18; q.press = 1; }
          if (x.rolling) q.spin = Math.max(q.spin, 0.3);
          q.waited = !!x.wait; q.value = x.last || q.value;
          if (mine && game && now - game.tapAt < 90) { q.press = 1; if (!x.wait && q.spin <= 0.05) q.spin = 0.16; } // the die answers the finger at once
          q.spin = Math.max(0, q.spin - dt); q.press = Math.max(0, q.press - dt * 7);
          if (q.spin > 0) { q.die.rotation.x += dt * 26; q.die.rotation.z += dt * 21; q.die.position.y = 0.075 + Math.sin(Math.min(1, q.spin / 0.18) * Math.PI) * 0.09; motion = 0.4; }
          else { const l = LAND[q.value || 1]; q.die.rotation.set(l[0], 0, l[1]); q.die.position.y = 0.075; }
          q.cap.position.y = 0.035 - q.press * 0.018;
          // sitting: hips and knees bent, one hand by the button
          if (q.body) {
            const b = q.body, P = b.parts;
            b.pose(now / 1000 + p * 1.7);
            b.root.visible = !(mine && game && game.view === 1);
            b.root.position.y = SITS;
            if (b.shade) b.shade.visible = false;
            if (P && P.l_hip) {
              for (const h of ["l_", "r_"]) { const k = h === "l_" ? 1 : -1; P[h + "hip"].rotation.set(-1.42, k * 0.12, 0); P[h + "knee"].rotation.set(1.42, 0, 0); P[h + "shoulder"].rotation.set(-0.62, k * -0.2, k * -1.3); P[h + "elbow"].rotation.set(0, k * -0.95, 0); }
              P.l_shoulder.rotation.set(-0.3, -0.1, -1.36); P.l_elbow.rotation.set(0, -0.7, 0); // the left hand rests
              P.r_shoulder.rotation.x = -0.8 + 0.2 * Math.sin(q.press * Math.PI); P.neck.rotation.x = 0.2;
            }
          }
          // tokens go square by square, carried by the table
          x.pieces.forEach((v, i) => {
            const k = tokens[p][i];
            k.goal = v; k.o.visible = x.on || !w.seats.some((y) => y.on);
            // however quick the rolls or slow the phone, a token reaches its square in about a fifth of a second
            for (let left = dt; left > 0 && (k.t > 0 || k.v !== k.goal);) {
              if (k.t <= 0) {
                const next = k.goal < 0 || k.v < 0 || k.goal < k.v ? k.goal : k.v + 1, far = k.goal > k.v && k.v >= 0 ? k.goal - k.v : 1;
                k.home = next < 0; k.each = k.home ? 0.26 : clampTo(0.2 / far, 0.02, 0.06);
                k.v = next; k.from = [k.o.position.x, k.o.position.z]; k.to = spot(p, i, next); k.t = 1;
              }
              const use = Math.min(left, k.t * k.each); k.t -= use / k.each; left -= use; if (k.t < 1e-4) k.t = 0;
              const e = 1 - k.t; motion = 0.4;
              k.o.position.set(k.from[0] + (k.to[0] - k.from[0]) * e, Y + (k.home ? Math.sin(e * Math.PI) * 0.16 : 0), k.from[1] + (k.to[1] - k.from[1]) * e);
            }
          });
        });
        // two or more tokens on one square stand side by side
        const squares = new Map();
        tokens.forEach((row) => row.forEach((k) => { if (!k.o.visible || k.t > 0 || k.v < 0 || k.v > 55) return; const id = k.to[0].toFixed(3) + k.to[1].toFixed(3); (squares.get(id) || squares.set(id, []).get(id)).push(k); }));
        for (const row of squares.values()) row.forEach((k, i) => { const a = i / row.length * TAU, r = row.length > 1 ? 0.024 : 0; k.o.position.set(k.to[0] + Math.sin(a) * r, Y, k.to[1] + Math.cos(a) * r); });
        motion = Math.max(0, motion - dt);
        const turn = dt * (0.12 + (motion > 0 ? 1.5 : 0));
        drive.rotation.y += turn * 0.5; cogs.forEach((c, i) => { c.rotation.y -= turn * 2.4 * (i % 2 ? -1 : 1); });
      }
      const SITS = -0.2;
      // names over the seats, and a walking copy of someone who is seated stays out of sight
      function name(using) {
        const w = view();
        places.forEach((q, p) => {
          const x = w.seats[p], key = w.online ? x.key : "";
          if (!x.on || (p === w.mine) || !root.visible || tags.hidden) { q.tag.style.display = "none"; return; }
          const at = q.body.root.position.clone(); at.y = 1.32; const far = at.distanceTo(using.position) > 40; at.project(using);
          if (far || at.z > 1 || Math.abs(at.x) > 1.1 || Math.abs(at.y) > 1.1) { q.tag.style.display = "none"; return; }
          q.tag.style.display = ""; const crew = !key && game && game.crew, says = crew ? crew.says(p, performance.now()) : "", t = key ? seatName(key) : crew ? crew.names[p - 1] : TEAMS[p]; if (q.tagged !== t + says) { q.tagged = t + says; q.tag.replaceChildren(t); if (says) el("b", q.tag, says); q.half = q.tag.offsetWidth / 2 + 6; }
          const x0 = (at.x + 1) / 2 * innerWidth, half = Math.min(q.half, innerWidth / 2); // while playing, a name or a word is never cut by the edge
          q.tag.style.transform = `translate(${(game ? clampTo(x0, half, innerWidth - half) : x0).toFixed(1)}px,${((1 - at.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-100%)`;
        });
      }
      const seatedKeys = () => new Set(view().seats.filter((x) => x.on && x.key).map((x) => x.key));
      // the three cameras; the city is drawn through them while this player sits
      function camera(dt) {
        const g = game, main = api.camera, p = g.seat, a0 = Math.atan2(SIDE[p][0], SIDE[p][1]) + TURN, tan = Math.tan((main.fov || 60) * Math.PI / 360);
        const wide = Math.min(1, main.aspect), fit = (half) => half / (tan * wide);
        if (g.view === 1) {
          const sx = SPOT.x + Math.sin(a0) * 1.24, sz = SPOT.z + Math.cos(a0) * 1.24, yaw = a0 + Math.PI + g.yaw, pitch = clampTo(-0.52 + g.pitch, -1.3, 0.5);
          wantEye.set(sx, 1.12, sz); wantLook.set(sx + Math.sin(yaw) * Math.cos(pitch), 1.12 + Math.sin(pitch), sz + Math.cos(yaw) * Math.cos(pitch));
        } else {
          const e = g.view === 2 ? 1.545 : g.el, d = (g.view === 2 ? Math.max(1.9, fit(0.86)) : Math.max(3, fit(1.46))) * g.zoom, a = a0 + g.az;
          wantLook.set(SPOT.x, 0.6, SPOT.z); wantEye.set(SPOT.x + Math.sin(a) * Math.cos(e) * d, 0.6 + Math.sin(e) * d, SPOT.z + Math.cos(a) * Math.cos(e) * d);
        }
        const k = fresh ? 1 : 1 - Math.exp(-dt * 9); fresh = false;
        eyeAt.lerp(wantEye, k); lookAt.lerp(wantLook, k);
        cam.fov = main.fov; cam.aspect = main.aspect; cam.near = 0.05; cam.updateProjectionMatrix();
        cam.position.copy(eyeAt); cam.up.set(0, 1, 0); cam.lookAt(lookAt); cam.updateMatrixWorld();
        // the player's place in the city, as others are told it, is this seat
        main.position.set(SPOT.x + Math.sin(a0) * 1.9, api.eye, SPOT.z + Math.cos(a0) * 1.9);
        return cam;
      }
      const drawCity = world.draw;
      let last = performance.now();
      world.draw = (using, t) => {
        const now = performance.now(), dt = Math.min(0.25, (now - last) / 1000); last = now;
        let through = using;
        try { update(dt, now); if (game) through = camera(dt); else fresh = true; name(through); } catch (e) { if (!world.ludoErr) { world.ludoErr = true; console.warn("Ludo table", e); } }
        const self = world.player && world.player.root, shown = self && self.visible;
        if (game && self) self.visible = false;
        drawCity(through, t);
        if (game && self) self.visible = shown;
      };
      return { paint, seatedKeys, cam };
    }
    try { table3 = buildTable(); } catch (e) { console.warn("Ludo table", e); }
    // ---------------------------------------------------------------- the Carroms table in Solstice Plaza
    // A carrom board on a wooden table. People at its online tables sit on the stools as their own avatars, and the coins
    // lie as they lie in the match, read from MagicBlock's rollup. Sitting down opens the game itself (carrom/) over the
    // city, signed in as here. Only where the network has the Carrom program.
    const carroms = CARROM_ID ? (() => {
      const PROGRAM = new W.PublicKey(CARROM_ID), TABLES = 12, AT = { x: -3.6, z: 10.4 }, FACE = 0.3, CM = 65536;
      const KEYS = [...Array(TABLES).keys(), 255, 254, 253].map((i) => W.PublicKey.findProgramAddressSync([enc.encode("cr-table"), Uint8Array.of(i)], PROGRAM)[0]);
      let list = [], best = [], read = false, model = null, over = null, after = null, going = null;
      function parse(d, idx) {
        const four = idx >= 8;
        if (!d || d.length !== (four ? 2304 : 2048) || dec.decode(d.slice(0, 8)) !== "CARROM04" || (d[9] !== 1 && d[9] !== 2)) return null;
        const v = new DataView(d.buffer, d.byteOffset, d.byteLength), now = Date.now() / 1000, idle = now - Number(v.getBigInt64(24, true)), playing = d[9] === 2;
        const seats = (four ? [0, 1, 2, 3] : [0, 1]).map((n) => {
          const o = n < 2 ? 40 + 104 * n : 2048 + 104 * (n - 2), on = (d[o + 80] & 3) === 1, key = on ? new W.PublicKey(d.slice(o, o + 32)).toBase58() : "";
          if (on) verify(dec.decode(d.slice(o + 65, o + 65 + Math.min(15, d[o + 64]))), key);
          return { on, key, seen: v.getUint32(n < 2 ? 472 + 4 * n : 2252 + 4 * n, true) };
        });
        // left behind: the program gives this table away
        if (playing ? idle >= 604 || Math.min(idle, now - Math.max(...seats.map((s) => s.seen))) >= 94 : idle >= 124) return null;
        const keys = seats.filter((s) => s.on).map((s) => s.key);
        if (!keys.length) return null;
        // coins as they lie on the wood: at a table for four they are kept as the player on turn sees them
        const turn = d[36], alive = v.getUint32(512 + 1440, true), a = four ? turn * Math.PI / 2 : 0, c = Math.cos(a), s = Math.sin(a), coins = [], put = (x, y) => [(x * c - y * s) / CM, (x * s + y * c) / CM];
        for (let i = 1; i < 20; i++) coins.push(alive >> i & 1 ? put(Number(v.getBigInt64(512 + 72 * i, true)), Number(v.getBigInt64(520 + 72 * i, true))) : null);
        const aimed = v.getUint32(456, true) === v.getUint32(32, true) ? v.getInt32(460, true) : 0;
        return { idx, four, playing, seats, keys, coins, turn, striker: playing ? put(aimed, !four && turn === 1 ? 25.4 * CM : -25.4 * CM) : null, code: idx + "-" + v.getUint32(12, true) };
      }
      async function look() {
        const r = await conn.getMultipleAccountsInfo(KEYS);
        list = r.slice(0, TABLES).map((a, i) => parse(a && a.data, i)).filter(Boolean);
        const rows = [], pages = [];
        for (let p = TABLES; p < r.length; p++) {
          const b = r[p] && r[p].data;
          if (!b || dec.decode(b.slice(0, 8)) !== "CRBOARD1") continue;
          pages.push(KEYS[p]);
          rows.push(...boardRows(b, carromWins));
        }
        if (pages.length) { carromPages = pages; best = rows.sort((x, y) => y.wins - x.wins || x.games - y.games).slice(0, 5); for (const w of best) verify(w.said, w.key); }
        carromRead = true; countWins();
        read = true;
        if (model) model.paint();
        if (!panel.hidden && !veil.hidden) render();
      }
      const shown = () => list.find((t) => t.playing) || list[0] || null; // the match the plaza sees

      const style = doc.createElement("style");
      style.textContent = "#carromFrame{position:fixed;inset:0;width:100%;height:100%;border:0;z-index:60;background:#1c110b}#carromWait{position:fixed;inset:0;z-index:61;display:grid;place-content:center;justify-items:center;gap:14px;text-align:center;background:#1c110b;color:#f8ecd6;font:600 17px/1.4 Space,system-ui,sans-serif;padding:20px}#carromWait button{font:inherit;min-height:46px;padding:0 20px;border-radius:999px;border:1px solid #f8ecd666;background:none;color:inherit}";
      doc.head.append(style);
      const panel = el("section", veil, null, "panel tablePanel"); panel.id = "carromPanel"; panel.hidden = true;
      panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "true"); panel.setAttribute("aria-labelledby", "carromTitle");
      const head = el("div", panel, null, "panelhead"); el("h2", head, "The Carroms table").id = "carromTitle";
      const x = el("button", head, "\u00D7", "close"); x.type = "button"; x.setAttribute("aria-label", "Close"); x.onclick = () => api.close();
      const body = el("div", panel, null, "tableBody"); let was = "";
      function render() {
        const foes = globalThis.SVARGA_RESIDENTS?.rivals?.() || []; // an AI resident of each strength
        const now = JSON.stringify([read, !!me, list.map((t) => [t.code, t.playing, t.keys.map(seatName)]), best.map((w) => [seatName(w.key), w.wins]), foes.map((f) => f.name)]);
        if (now === was && body.firstChild) return;
        was = now; body.replaceChildren();
        const button = (parent, text, go, cls) => { const b = el("button", parent, text, cls); b.type = "button"; b.onclick = go; return b; };
        el("p", body, "Flick, pocket, cover the queen. Win boards to open new boards, coins and strikers.", "kNote");
        if (foes.length) { el("h3", body, "Play an AI resident of Svarga"); for (const f of foes) button(body, f.name + " " + f.skill, () => sit({ ai: true, rival: f }), f === foes[0] ? "primary" : ""); }
        else button(body, "Play the computer", () => sit({ ai: true }), "primary");
        button(body, me ? "Two players" : "Sign in to play with others", () => online({}));
        if (me) button(body, "Four players, two teams", () => online({ four: true }));
        if (!read) el("p", body, "Looking at the tables\u2026", "kNote");
        if (list.length) {
          el("h3", body, "Playing now");
          for (const t of list) {
            const row = el("div", body, null, "lRow"), mine = !!me && t.keys.includes(me.publicKey);
            el("span", row, t.keys.map(seatName).join(", ") + (t.playing ? " \u00B7 playing" : t.four ? " \u00B7 waiting, " + t.keys.length + " of 4" : " \u00B7 waiting"));
            if (mine) button(row, "Continue", () => online({}));
            else if (t.playing) button(row, "Watch", () => sit({ watch: t.idx }));
            else button(row, "Sit down", () => online({ join: t.idx }));
          }
        }
        if (best.length) { el("h3", body, "Most wins"); best.forEach((w, i) => { const row = el("div", body, null, "lRow"); el("span", row, (i + 1) + ". " + seatName(w.key)); el("span", row, w.wins + (w.wins === 1 ? " win" : " wins")); }); }
      }
      function open() { if (over || game) return; render(); api.show("carromPanel"); look().catch(() => {}); }
      function online(what) {
        if (me) { sit(what); return; }
        after = what; api.close(); renderSignedOut("Sign in or create an account, and your seat is next."); api.show("smaranPanel");
      }
      // the game over the city; the city rests meanwhile
      function sit(what) {
        if (over || game) return;
        api.close();
        const frame = el("iframe", doc.body), wait = el("div", doc.body), who = me; frame.id = "carromFrame"; frame.title = "Carroms"; frame.allow = "fullscreen; web-share; clipboard-write"; wait.id = "carromWait";
        el("span", wait, what.ai ? "Setting the coins\u2026" : "Taking your seat\u2026").setAttribute("role", "status");
        const stop = el("button", wait, "Back to the city"); stop.type = "button";
        // the game's page stays, unseen, until the table has been told that the player left
        const close = (note, leaving) => { if (over !== frame) return; over = null; frame.style.display = "none"; wait.remove(); if (note) api.notify(note); const mine = Promise.race([Promise.resolve(leaving).catch(() => {}), new Promise((r) => setTimeout(r, 8000))]).then(() => { frame.remove(); if (going === mine) going = null; look().catch(() => {}); }); going = mine; };
        over = frame; stop.onclick = () => close();
        frame.onload = async () => {
          frame.onload = null;
          try {
            const T = frame.contentWindow.CARROMS_TABLE;
            T.closed = close;
            // forgetting this copy leaves the player signed in to Svarga
            const player = who && { name: who.name, publicKey: who.publicKey, forget() {}, async signTransaction(tx) { const sk = Uint8Array.from(who.secretKey); try { tx.partialSign(frame.contentWindow.solanaWeb3.Keypair.fromSecretKey(sk)); } finally { sk.fill(0); } return tx; } };
            if (going) await going;
            if (over !== frame) return;
            const bad = await T.start(player, what);
            if (over !== frame) return;
            if (bad) close(bad); else { wait.remove(); frame.focus(); }
          } catch (e) { close("The table could not open. Check your connection and try again."); }
        };
        frame.src = "../carrom/?in=svarga";
      }

      const sitButton = el("button", hud); el("b", sitButton, "Sit at the Carroms table"); el("small", sitButton, "Alone, with a friend, or four in teams");
      sitButton.className = "tableSit"; sitButton.type = "button"; sitButton.hidden = true; sitButton.onclick = open;

      function build() {
        const world = api.world, scene = world && world.scene;
        if (!scene || !scene.traverse || !world.dark || !world.draw) return null;
        const got = {};
        scene.traverse((o) => { if (!o.isMesh || o.isInstancedMesh) return; const g = o.geometry, m = o.material; if (g && !got[g.type]) got[g.type] = g.constructor; if (m && !Array.isArray(m) && !got[m.type]) got[m.type] = m.constructor; if (!got.Mesh && g && g.type === "BoxGeometry") got.Mesh = o.constructor; });
        const { Mesh, BoxGeometry: Box, CylinderGeometry: Cyl, PlaneGeometry: Plane, TorusGeometry: Ring, MeshLambertMaterial: Lambert, MeshBasicMaterial: Basic } = got, Texture = Object.getPrototypeOf(world.dark.constructor);
        if (!Mesh || !Box || !Cyl || !Plane || !Ring || !Lambert || !Basic || typeof Texture !== "function") return null;
        const Group = Object.getPrototypeOf(Mesh), WOOD = 0x5a2f1a, DARK = 0x2f180d, GOLD = 0xd9a441, paints = {};
        const mat = (c) => paints[c] || (paints[c] = new Lambert({ color: c, emissive: c, emissiveIntensity: 0.2 }));
        const root = new Group(); root.position.set(AT.x, 0.02, AT.z); root.rotation.y = FACE;
        const add = (geo, m, px, py, pz, to) => { const o = new Mesh(geo, m); o.position.set(px, py, pz); (to || root).add(o); return o; };
        const picture = (w, h, px, py) => { const c = doc.createElement("canvas"); c.width = px; c.height = py; const t = new Texture(c); t.colorSpace = "srgb"; return { g: c.getContext("2d"), t, o: new Mesh(new Plane(w, h), new Basic({ map: t })) }; };
        // a rug, a turned leg on a cross foot, and the board in its frame
        add(new Cyl(1.72, 1.76, 0.03, 48), mat(0x6d2a22), 0, 0.01, 0); { const r = add(new Ring(1.6, 0.02, 8, 56), mat(GOLD), 0, 0.03, 0); r.rotation.x = Math.PI / 2; }
        for (const a of [0, Math.PI / 2]) add(new Box(1.1, 0.07, 0.13), mat(DARK), 0, 0.06, 0).rotation.y = a + Math.PI / 4;
        add(new Cyl(0.12, 0.17, 0.4, 20), mat(WOOD), 0, 0.28, 0); add(new Cyl(0.2, 0.12, 0.08, 20), mat(GOLD), 0, 0.5, 0);
        const SIDE = 1.2, IN = SIDE / 74, FRAME = 0.075, TOP = 0.6; // IN: world units for a centimetre of the board
        add(new Box(SIDE + 0.02, 0.05, SIDE + 0.02), mat(DARK), 0, TOP - 0.035, 0);
        for (const [sx, sz, w, d] of [[0, 1, SIDE + 2 * FRAME, FRAME], [0, -1, SIDE + 2 * FRAME, FRAME], [1, 0, FRAME, SIDE], [-1, 0, FRAME, SIDE]]) add(new Box(w, 0.085, d), mat(WOOD), sx * (SIDE + FRAME) / 2, TOP - 0.012, sz * (SIDE + FRAME) / 2);
        const wood = picture(SIDE, SIDE, 740, 740); if (!wood.g) return null;
        {
          const g = wood.g, C = (v) => 370 + v * 10, ring = (px, py, r, w, c) => { g.beginPath(); g.arc(C(px), C(py), r * 10, 0, 7); g.lineWidth = w; g.strokeStyle = c; g.stroke(); }, dot = (px, py, r, c) => { g.beginPath(); g.arc(C(px), C(py), r * 10, 0, 7); g.fillStyle = c; g.fill(); }, line = (a, b, c, d, w) => { g.beginPath(); g.moveTo(C(a), C(b)); g.lineTo(C(c), C(d)); g.lineWidth = w; g.strokeStyle = "#2a150a"; g.stroke(); };
          g.fillStyle = "#d8a760"; g.fillRect(0, 0, 740, 740);
          for (let i = 0; i < 150; i++) { g.fillStyle = i % 2 ? "#b9803b1c" : "#f3cf921c"; g.fillRect((i * 97) % 740, 0, 1 + (i * 7) % 5, 740); }
          for (let k = 0; k < 4; k++) { g.save(); g.translate(370, 370); g.rotate(k * Math.PI / 2); g.translate(-370, -370); line(-22, 27, 22, 27, 4); line(-22, 23.8, 22, 23.8, 2); for (const e of [-1, 1]) { dot(e * 22, 25.4, 1.6, "#b5462f"); ring(e * 22, 25.4, 1.6, 2, "#2a150a"); } line(10, 10, 28, 28, 2.5); g.restore(); }
          ring(0, 0, 8.4, 4, "#2a150a"); ring(0, 0, 7.7, 1.5, "#2a150a"); for (let k = 0; k < 8; k++) { g.save(); g.translate(370, 370); g.rotate(k * Math.PI / 4); g.fillStyle = k % 2 ? "#b5462f" : "#3a2113"; g.beginPath(); g.ellipse(0, -38, 13, 26, 0, 0, 7); g.fill(); g.restore(); } dot(0, 0, 1.5, "#b5462f");
          for (const a of [-1, 1]) for (const b of [-1, 1]) { dot(a * 34.55, b * 34.55, 2.6, "#120904"); ring(a * 34.55, b * 34.55, 2.6, 3, "#c89a4a"); }
          wood.t.needsUpdate = true; wood.o.material.color.setScalar(0.95); wood.o.rotation.x = -Math.PI / 2; wood.o.position.y = TOP; root.add(wood.o);
        }
        // the coins and the striker, a little thicker than real so that they can be seen from the plaza
        const disc = new Cyl(1.75 * IN, 1.75 * IN, 0.016, 24), rim = new Cyl(1.1 * IN, 1.1 * IN, 0.018, 20), WHITE = new Set([2, 5, 7, 8, 9, 10, 11, 12, 13]), D = 3.51, H = 3.04;
        const RACK = [[0, 0], [D, 0], [-D, 0], [D / 2, H], [-D / 2, H], [D / 2, -H], [-D / 2, -H], [2 * D, 0], [-2 * D, 0], [D, 2 * H], [-D, 2 * H], [D, -2 * H], [-D, -2 * H], [0, 2 * H], [0, -2 * H], [1.5 * D, H], [-1.5 * D, H], [1.5 * D, -H], [-1.5 * D, -H]];
        const coins = RACK.map((p, k) => { const i = k + 1, o = new Group(), c = i === 1 ? 0xc3262e : WHITE.has(i) ? 0xf0e2c2 : 0x2b1d16; add(disc, mat(c), 0, 0, 0, o); add(rim, mat(i === 1 ? 0xf6d9a0 : WHITE.has(i) ? 0xd2bd92 : 0x4b372b), 0, 0, 0, o); o.position.set(p[0] * IN, TOP + 0.009, -p[1] * IN); root.add(o); return o; });
        const striker = new Group(); add(new Cyl(2.27 * IN, 2.27 * IN, 0.02, 28), mat(0xfbf4e2), 0, 0, 0, striker); add(new Cyl(1.2 * IN, 1.2 * IN, 0.022, 24), mat(0xb5462f), 0, 0, 0, striker); striker.position.set(0, TOP + 0.011, 25.4 * IN); root.add(striker);
        // chair 0 sits at +z and the turn goes round to the right, as in the game
        const CHAIR = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([px, pz]) => {
          const s = new Group(); s.position.set(px * 1.24, 0, pz * 1.24); s.rotation.y = Math.atan2(-px, -pz); root.add(s);
          add(new Cyl(0.2, 0.23, 0.05, 24), mat(DARK), 0, 0.06, 0, s); add(new Cyl(0.05, 0.07, 0.26, 14), mat(WOOD), 0, 0.2, 0, s); add(new Cyl(0.24, 0.2, 0.07, 28), mat(0x9c3a2c), 0, 0.345, 0, s);
          return { x: px, z: pz, s, body: null, who: "", tag: el("span", tags) };
        });
        for (const q of CHAIR) q.tag.style.display = "none";
        // the sign
        const board = new Group(); board.position.set(0, 0, -2.05); root.add(board);
        for (const px of [-1.12, 1.12]) add(new Cyl(0.04, 0.05, 2, 12), mat(WOOD), px, 1, 0, board);
        add(new Box(2.5, 1.62, 0.07), mat(WOOD), 0, 1.75, 0, board);
        const sign = picture(2.36, 1.48, 768, 482); sign.o.position.set(0, 1.75, 0.04); board.add(sign.o); let wrote = "";
        function paint() {
          const t = shown(), line = !t ? "Sit down and play" : t.playing ? (t.four ? "Four are playing" : "A match is on") : seatName(t.keys[0]) + " is waiting for you", now = line + JSON.stringify(best.map((w) => [seatName(w.key), w.wins]));
          if (now === wrote) return; wrote = now;
          const g = sign.g, F = "Space,system-ui,sans-serif"; g.fillStyle = "#2a160c"; g.fillRect(0, 0, 768, 482); g.strokeStyle = "#d9a441"; g.lineWidth = 5; g.strokeRect(14, 14, 740, 454);
          g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillStyle = "#ffd98a"; g.font = "700 62px " + F; g.fillText("CARROMS", 42, 92, 684); g.fillStyle = "#f3b59a"; g.font = "600 35px " + F; g.fillText(line, 42, 142, 684);
          g.fillStyle = "#fff4da"; g.font = "600 36px " + F; if (!best.length) { g.fillText("No winners yet.", 42, 232, 684); g.fillText("Your name could be the first.", 42, 284, 684); }
          best.forEach((w, i) => { const y = 214 + i * 53; g.textAlign = "left"; g.fillStyle = i ? "#e6cfa8" : "#ffd98a"; g.fillText(i + 1 + "  " + seatName(w.key), 42, y, 480); g.textAlign = "right"; g.fillText(w.wins + (w.wins === 1 ? " win" : " wins"), 726, y); });
          sign.t.needsUpdate = true;
        }
        paint(); scene.add(root); root.updateMatrixWorld(true);
        const looks = (key) => { const r = remotes.get(key); if (r) return r.avatar; let h = 0; for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % Math.max(1, api.avatars.length); };
        const chairOf = (t, n) => (t.four ? n : n * 2), sitting = () => { const t = shown(), r = [null, null, null, null]; if (t) t.seats.forEach((s, n) => { if (s.on) r[chairOf(t, n)] = s.key; }); return r; };
        function update(dt, now, using) {
          const far = Math.hypot(api.camera.position.x - AT.x, api.camera.position.z - AT.z) > 80; root.visible = !far;
          const t = shown(), who = far ? [] : sitting(), k = 1 - Math.exp(-dt * 7);
          if (!far) {
            coins.forEach((o, i) => { const p = t && t.playing ? t.coins[i] : RACK[i]; o.visible = !!p; if (p) { o.position.x += (p[0] * IN - o.position.x) * k; o.position.z += (-p[1] * IN - o.position.z) * k; } });
            const p = (t && t.striker) || [0, -25.4]; striker.position.x += (p[0] * IN - striker.position.x) * k; striker.position.z += (-p[1] * IN - striker.position.z) * k;
          }
          CHAIR.forEach((q, n) => {
            const key = who[n] || "", id = key && key + (me && key === me.publicKey ? api.avatar() : looks(key));
            if (q.who !== id) {
              if (q.body) { q.body.remove(); q.body = null; } q.who = id;
              if (key) { q.body = api.makeAvatar(me && key === me.publicKey ? api.avatar() : looks(key)); const c = Math.cos(FACE), s = Math.sin(FACE), sx = q.x * 1.24, sz = q.z * 1.24; q.body.root.position.set(AT.x + sx * c + sz * s, 0, AT.z - sx * s + sz * c); q.body.root.rotation.y = q.s.rotation.y + FACE; }
            }
            if (!q.body) { q.tag.style.display = "none"; return; }
            const b = q.body, P = b.parts, plays = t && t.playing && chairOf(t, t.turn) === n; b.pose(now / 1000 + n * 1.7); b.root.position.y = -0.2; if (b.shade) b.shade.visible = false;
            if (P && P.l_hip) { for (const h of ["l_", "r_"]) { const w = h === "l_" ? 1 : -1; P[h + "hip"].rotation.set(-1.42, w * 0.12, 0); P[h + "knee"].rotation.set(1.42, 0, 0); P[h + "shoulder"].rotation.set(-0.3, w * -0.1, w * -1.36); P[h + "elbow"].rotation.set(0, w * -0.7, 0); } if (plays) { P.r_shoulder.rotation.set(-0.85, 0.2, 1.3); P.r_elbow.rotation.set(0, 0.95, 0); } P.neck.rotation.x = 0.22; }
            const at = b.root.position.clone(); at.y = 1.32; const away = at.distanceTo(using.position) > 40; at.project(using);
            if (tags.hidden || game || over || away || at.z > 1 || Math.abs(at.x) > 1.1 || Math.abs(at.y) > 1.1) { q.tag.style.display = "none"; return; }
            q.tag.style.display = ""; const text = seatName(key); if (q.tag.textContent !== text) q.tag.textContent = text;
            q.tag.style.transform = `translate(${((at.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - at.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-100%)`;
          });
        }
        const drawCity = world.draw; let last = performance.now(), failed = false;
        world.draw = (using, t) => { if (over) { last = performance.now(); return; } const now = performance.now(), dt = Math.min(0.25, (now - last) / 1000); last = now; try { update(dt, now, using); } catch (e) { if (!failed) { failed = true; console.warn("Carroms table", e); } } drawCity(using, t); };
        return { paint, keys: () => new Set(sitting().filter(Boolean)) };
      }
      try { model = build(); } catch (e) { console.warn("Carroms table", e); }
      // the button near the table, and nobody walks through it. Says how far the table is, so only the nearer one asks
      function near(c) {
        if (!model) return Infinity;
        const dx = c.x - AT.x, dz = c.z - AT.z, far = Math.hypot(dx, dz), low = Math.abs(c.y - api.eye) < 0.8;
        if (!game && low && far < 1.75 && inCity()) { const k = 1.75 / (far || 1); c.x = AT.x + (far ? dx * k : 1.75); c.z = AT.z + dz * k; }
        return low ? far : Infinity;
      }
      look().catch(() => {}); let tick = 0;
      setInterval(() => { if (doc.hidden || over || !inCity()) return; const c = api.camera && api.camera.position; if (c && model && Math.hypot(c.x - AT.x, c.z - AT.z) < 30 && list.some((t) => t.playing) || ++tick % 8 === 0) look().catch(() => {}); }, 1500);
      return { near, button: sitButton, open, play: (id) => sit({ ai: true, rival: (globalThis.SVARGA_RESIDENTS?.rivals?.(id) || []).find((f) => f.id === id) }), keys: () => (model ? model.keys() : new Set()), signedIn() { const w = after; after = null; if (w) sit(w); return !!w; }, drop() { after = null; }, busy: () => !!over, state: () => ({ list, best, model: !!model }) };
    })() : null;

    // near the table the button shows; and nobody walks through it
    function nearTable() {
      const c = api.camera && api.camera.position;
      const other = c && carroms ? carroms.near(c) : Infinity, ludoFar = c ? Math.hypot(c.x - SPOT.x, c.z - SPOT.z) : Infinity;
      if (carroms) carroms.button.hidden = !(other < 12 && (other < ludoFar || !table3) && inCity() && veil.hidden && !game && !carroms.busy());
      if (!c || !table3) return;
      const dx = c.x - SPOT.x, dz = c.z - SPOT.z, far = Math.hypot(dx, dz), low = Math.abs(c.y - api.eye) < 0.8;
      sitGoal.hidden = !!(me && api.registry.mine()); // someone with a home has already won it
      sitBtn.hidden = !(low && far < 12 && far <= other && !(carroms && carroms.busy()) && inCity() && veil.hidden && !game);
      if (!game && low && far < 1.75 && inCity()) { const k = 1.75 / (far || 1); c.x = SPOT.x + (far ? dx * k : 1.75); c.z = SPOT.z + dz * k; }
    }
    readLudo().catch(() => {});
    let ludoTick = 0;
    setInterval(() => {
      if (doc.hidden || !inCity()) return;
      const c = api.camera && api.camera.position, close = table3 && c && Math.hypot(c.x - SPOT.x, c.z - SPOT.z) < 30;
      // a match being watched from the plaza is read every second and a half, the rest every twelve
      if (!game && close && tables.some((t) => t.playing) ? true : ++ludoTick % 8 === 0) readLudo().catch(() => {});
    }, 1500);

    // ---------------------------------------------------------------- every frame: others walk, their names follow them
    let then = performance.now();
    function frame(now) {
      requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - then) / 1000); then = now;
      nearTable();
      if (!remotes.size) return;
      tags.hidden = !inCity(); // the others walk in the city scene; their names would float over another place
      if (tags.hidden) return;
      const seated = new Set([...(table3 ? table3.seatedKeys() : []), ...(carroms ? carroms.keys() : [])]), cam = (game && table3 && table3.cam) || api.world.renderCamera || api.camera, scale = api.scale, k = 1 - Math.exp(-dt * 25);
      const W2 = innerWidth, H2 = innerHeight;
      for (const a of remotes.values()) {
        const px = a.x, pz = a.z, end = a.track[a.track.length - 1];
        if (Math.hypot(end.x - a.x, end.z - a.z, end.y - a.y) > 30) { a.x = end.x; a.y = end.y; a.z = end.z; a.track = [end]; } // a jump (tour, map): no slide
        const g = trackAt(a, now, dt);
        a.x += (g.x - a.x) * k; a.y += (g.y - a.y) * k; a.z += (g.z - a.z) * k;
        a.heading += Math.atan2(Math.sin(g.h - a.heading), Math.cos(g.h - a.heading)) * k;
        const step = Math.hypot(a.x - px, a.z - pz), speed = step / (dt || 1) * scale;
        a.walk += ((Math.min(1, speed / 1.01)) - a.walk) * (1 - Math.exp(-dt * 13));
        a.run += ((speed > 1.93 ? Math.min(1, (speed - 1.93) / 1.33) : 0) - a.run) * (1 - Math.exp(-dt * 10));
        a.time += dt;
        a.phase += Math.min(step / a.body.cycle(a.run), dt * 2.28);
        const r = a.body.root;
        r.visible = !(seated && seated.has(a.key));
        if (!r.visible) { a.tag.style.display = "none"; continue; }
        r.position.set(a.x, a.y, a.z);
        r.rotation.y = a.heading;
        a.body.pose(a.time, a.phase, a.walk, 0, 0, a.run);
        // the name tag
        const p = r.position.clone();
        p.y += 2 / scale; // just over the head: Svarga's people are 1.87 m tall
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
        a.tag.style.transform = `translate(${((p.x + 1) / 2 * W2).toFixed(1)}px,${overSit((p.x + 1) / 2 * W2, (1 - p.y) / 2 * H2).toFixed(1)}px) translate(-50%,-100%)`;
      }
    }
    requestAnimationFrame(frame);
    // the villa editor opens only for the signed-in keeper of that villa (as a SmaranWorld village is built only by its keeper)
    Object.defineProperty(globalThis, "SVARGA_OFFICE_EDIT", { value: (code) => !!me && given.get(code)?.owner === me.publicKey });
    Object.defineProperty(globalThis, "SVARGA_CAN_EDIT", { value: (code) => !!me && !!code && api.registry.mine()?.code === code });
    globalThis.SVARGA_SMARAN = Object.freeze({
      // for the garden quarter and what lies below it (svarga/nandana): only where the network has their program
      quarter: { W, conn, send, sure, verify, nameOf, now: chainNow, me: () => me, signIn: () => open.click(), validator: CFG.publicRollup || "MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57",
        program: CFG.nandanaProgram || (CFG.network && CFG.network !== "devnet" ? null : "FAs9E1QcPzTtdRKVNMfT6dFEc4EcHjwndn7ptBGpvbEA") },
      room: ROOM.toBase58(), chat: CHAT.toBase58(), remotes: () => remotes.size, homes: () => order.length,
      // what the residents may know of the players: only what the chain already shows everyone, and only names the registry confirms
      people: () => {
        const p = desk ? desk.get() : null, home = me && api.registry.mine();
        return { me: { name: me ? me.name : "", home: home ? home.label : "", places: p ? p.stamps.length : 0, parcels: p ? p.done : 0, companions: p ? p.pets.length : 0, wins: me ? winsOf(me.publicKey) : 0 },
          here: [...remotes.keys()].map((k) => names.get(k)).filter(Boolean), best: winners.map((x) => ({ name: nameOf(x.key), wins: x.wins, me: !!me && x.key === me.publicKey })).filter((x) => x.name), carriers: { ...carriers } };
      },
      carryWord, wordsOpen: () => wordsOpen, readWords: () => readWords().catch(() => {}), signedIn: () => !!me,
      villas: () => onChain.size, openLudo, openCarroms: () => carroms && carroms.open(),
      playWith: (what, id) => { if (what === "ludo") sit({ bots: true, with: id }); else if (carroms) carroms.play(id); }, carroms: () => carroms && carroms.state(), readVillas, offices: () => given.size, readOffices });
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
    const ludo = el("button", null, "Sit at the Ludo table", "glass");
    ludo.id = "faLudo"; ludo.type = "button"; ludo.onclick = () => globalThis.SVARGA_SMARAN?.openLudo?.();
    el("div", box, null, "faRow").append(ludo);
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
