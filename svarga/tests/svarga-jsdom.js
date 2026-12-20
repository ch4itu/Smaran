// Svarga on Smaran without a real browser. jsdom has no WebGL, so Svarga's own city never starts here: the page's
// bundle is swapped for a stand-in world (the real residences panel from residences.js, 144 villas and 12 towers,
// a camera and avatars that only hold numbers) and the rollup, the relic records and sign-in are faked. What runs for
// real: svarga-smaran.js as built into svarga/index.html, Solana web3.js and Smaran from the same page, and ads.js.
// Checks: the sign-in panel, homes from relic earners (one each, in order, villas first), the welcome home, the
// billboards, other players read from room 1, and what the player writes to room 1 and chat 1.
// usage: npm install jsdom (anywhere), then NODE_PATH=<that>/node_modules node svarga/tests/svarga-jsdom.js
const fs = require('fs'), path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const ROOT = path.join(__dirname, '..');
let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const residences = fs.readFileSync(path.join(ROOT, 'residences.js'), 'utf8');

// the stand-in world, in place of Svarga's bundle (the one script that starts with window.pristineWorld)
const start = html.indexOf('<script>window.pristineWorld=null;'), end = html.indexOf('</script>', start) + 9;
if (start < 0) throw new Error('Svarga bundle not found');
const world = `<script>
(() => {
  globalThis.TEST_SETUP();
  ${residences.replace(/<\/script/gi, '')}
  const ei = (id) => document.getElementById(id), qp = (n) => String(n).padStart(3, "0"), Ei = () => "";
  class V3 { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } clone() { return new V3(this.x, this.y, this.z); }
    distanceTo(o) { return Math.hypot(this.x - o.x, this.y - o.y, this.z - o.z); } project() { this.x = 0; this.y = 0; this.z = 0.5; return this; } }
  const An = Array.from({ length: 12 }, (_, i) => ({ index: i, name: "Hood " + (i + 1), color: "#335577", water: "Bay", lane: "Lane", kind: i === 3 ? "coast" : "", square: { id: "sq" + i } }));
  const Vn = Array.from({ length: 144 }, (_, i) => ({ code: "V" + qp(i + 1), d: An[Math.floor(i / 12)], address: (i + 1) + " Shore Road", name: "Villa \\u00B7 Garden plan", storeys: 2, suite: "Suite" }));
  const Ur = An.map((d, t) => ({ d, name: "Tower " + (t + 1), floors: Array.from({ length: 14 }, (_, f) => ({ i: f, code: "A" + qp(t * 12 + f), name: "Plan " + f, beds: 3, area: 180, outlook: f % 2 === 0 })) }));
  const ve = { position: new V3(10, 1.1667, -20), rotation: { y: 0.5 } }, Le = 1.1667;
  const Qn = () => null, hi = () => ({});
  globalThis.TEST = { visits: [], notes: [], avatars: [], refreshed: [] };
  const show = (id) => { ei(id).hidden = false; ei("veil").hidden = false; };
  const registry = l2({ show, visit: (...a) => TEST.visits.push(a), notify: (t) => TEST.notes.push(t), near: () => null, allowed: () => true });
  const signs = [{ kind: 0, value: { text: "Sail Solara", tone: 0 } }, { kind: 1, value: { text: "Ribbon", tone: 1 } }, { kind: 2, value: { text: "NEON", tone: 2 } }, { kind: 3, value: { text: "SKY", tone: 3 } }, { kind: 0, value: { text: "Two", tone: 0 } }];
  TEST.signs = signs;
  const makeAvatar = (i) => { const a = { i, root: { position: new V3(), rotation: { y: 0 } }, poses: 0, pose() { a.poses++; }, cycle: () => 1, remove() { a.removed = true; } }; TEST.avatars.push(a); return a; };
  globalThis.SVARGA_API = Object.freeze({ world: {}, camera: ve, eye: Le, scale: 1.5, avatars: ["a", "b", "c"], avatar: () => 2, makeAvatar, registry,
    ads: { signs, refresh: (s) => TEST.refreshed.push(s) }, visit: (...a) => TEST.visits.push(a), notify: (t) => TEST.notes.push(t), show, close: () => { for (const p of document.querySelectorAll("#veil > section")) p.hidden = true; ei("veil").hidden = true; }, panel: () => "" });
  dispatchEvent(new Event("svarga-ready"));
})();
</script>`;
html = html.slice(0, start) + world + html.slice(end);

const vc = new VirtualConsole(), errs = [];
vc.on('jsdomError', e => { const s = String((e.detail && e.detail.stack) || e.message || e); if (!/Not implemented/.test(s)) errs.push(s); });
vc.on('error', e => errs.push(String(e && e.stack || e)));
let failed = 0;
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) failed++; };
const sleep = t => new Promise(r => setTimeout(r, t));

// fakes that must exist before the page's scripts run: the relic records and the rollup
const sent = [];
let me, other, villager, signAs = null;
function setup(w) {
  const W = w.solanaWeb3;
  // 147 relic earners: the first 144 keep SmaranWorld's villages, the next three keep Svarga homes. The 146th (me)
  // earns a second relic, which moves nothing; the last three are minted out of order on purpose
  const keys = Array.from({ length: 147 }, () => W.Keypair.generate());
  me = keys[145]; other = W.Keypair.generate(); villager = keys[4];
  const relic = (k, t, id) => ({ origin: k.publicKey.toBase58(), owner: k.publicKey.toBase58(), mintedAt: t, id });
  const relics = [...keys.slice(0, 144).map((k, i) => relic(k, i + 1, 'v' + String(i).padStart(3, '0'))),
    relic(keys[146], 330, 'c'), relic(keys[144], 310, 'a'), relic(keys[145], 320, 'b'), relic(keys[145], 340, 'd')];

  // the rollup: room 1 holds another player, chat 1 holds a line, plus the clock
  const now = Math.floor(Date.now() / 1000);
  const room = new Uint8Array(4112); room.set(new TextEncoder().encode('SMCITY01'), 0); room[8] = 1;
  const pack = (x, y, z, h, av) => {
    const hb = Math.round(h / (Math.PI * 2) * 256) & 255;
    return [(Math.round((x + 8192) * 32) | (hb << 19) | (av << 27)) >>> 0, (Math.round((z + 8192) * 32) | (Math.round((y + 128) * 8) << 19)) >>> 0];
  };
  const dv = new DataView(room.buffer), o = 16;
  room.set(other.publicKey.toBytes(), o);
  const [X, Y] = pack(14.25, 0.5, -16.5, 1.0, 7);
  dv.setUint32(o + 32, X, true); dv.setUint32(o + 36, Y, true); room[o + 40] = 1; room[o + 41] = 3;
  const nm = new TextEncoder().encode('ravi'); room[o + 42] = nm.length; room.set(nm, o + 43); dv.setUint32(o + 92, now, true);
  const chat = new Uint8Array(4112); chat.set(new TextEncoder().encode('SMCHAT01'), 0); chat[8] = 1;
  const cv = new DataView(chat.buffer); cv.setUint32(12, 1, true);
  chat.set(other.publicKey.toBytes(), 16); cv.setUint32(16 + 32, now, true); chat[16 + 36] = nm.length; chat.set(nm, 16 + 37);
  const line = new TextEncoder().encode('hello plaza'); chat[16 + 69] = line.length; chat.set(line, 16 + 70);
  const clock = new Uint8Array(40); new DataView(clock.buffer).setBigInt64(32, BigInt(now), true);
  const P = W.Connection.prototype;
  P.getMultipleAccountsInfoAndContext = async (list) => ({ context: { slot: 100 }, value: [{ data: room }, { data: chat }, { data: clock }] });
  P.getLatestBlockhash = async () => ({ blockhash: W.Keypair.generate().publicKey.toBase58(), lastValidBlockHeight: 1 });
  P.sendRawTransaction = async (raw) => { sent.push(W.Transaction.from(raw)); return 'sig'; };
  // Smaran is frozen: a copy with sign-in and name lookups faked
  const player = (k, name) => Object.freeze({ name, publicKey: k.publicKey.toBase58(), get secretKey() { return k.secretKey; }, forget() {} });
  w.Smaran = { ...w.Smaran, lookup: async (name) => ({ name, exists: true, publicKey: name === 'ravi' ? other.publicKey.toBase58() : null }), signIn: async () => (signAs ? player(signAs, 'vasu') : player(me, 'meera')) };
  w.smaranRelics = { ...w.smaranRelics, createRelicReader: () => async () => ({ relics }) }; // its exports are getters
}
const dom = new JSDOM(html, {
  runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc, url: 'https://example.invalid/svarga/',
  beforeParse(w) {
    w.fetch = () => Promise.reject(new Error('offline test'));
    // jsdom has no TextEncoder or TextDecoder: these give the page's own Uint8Array
    w.TextEncoder = class { encode(s = '') { return new w.Uint8Array(Buffer.from(String(s), 'utf8')); } };
    w.TextDecoder = class { decode(u) { return u ? Buffer.from(u.buffer ? new Uint8Array(u.buffer, u.byteOffset, u.byteLength) : u).toString('utf8') : ''; } };
    w.WebSocket = class { constructor() { this.readyState = 0; } send() {} close() {} addEventListener() {} removeEventListener() {} };
    w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
    w.HTMLCanvasElement.prototype.getContext = () => null;
    w.TEST_SETUP = () => setup(w);
  },
});
const w = dom.window, d = w.document;
const W = w.solanaWeb3;
const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));

(async () => {
  ok(W && w.Smaran && w.smaranRelics && w.SmaranAds, 'web3, Smaran, relics and ads are in the page');
  ok(typeof w.smaranRelics.findHolderNames === 'function', 'relics.js shares findHolderNames');
  await sleep(1800);
  ok(w.TEST.avatars.length === 1 && w.TEST.avatars[0].i === 7, 'the other player in room 1 gets avatar 7');
  const a = w.TEST.avatars[0];
  await sleep(1200);
  ok(Math.abs(a.root.position.x - 14.25) < 0.05 && Math.abs(a.root.position.z + 16.5) < 0.05 && Math.abs(a.root.position.y - 0.5) < 0.2, 'and stands where room 1 says (' + [a.root.position.x, a.root.position.y, a.root.position.z].map(v => v.toFixed(2)).join(', ') + ')');
  ok(a.poses > 5, 'and is posed every frame');
  const tag = d.querySelector('#smaranTags span');
  ok(tag && /ravi/.test(tag.textContent), 'the name tag shows the checked name: ' + (tag && tag.textContent));
  ok(/hello plaza/.test(d.getElementById('smaranChat').textContent), 'chat 1 lines show');

  // billboards and airships carry SmaranWorld's ads; ribbons and neon keep Svarga's words
  const S = w.TEST.signs;
  ok(S[0].value.text === 'SMARAN' && typeof S[0].value.draw === 'function' && S[4].value.text === 'BUILT ON SOLANA' && typeof S[4].value.draw === 'function', 'billboards show the ads in turn, drawn as SmaranWorld boards');
  ok(S[3].value.text === 'LUDO FREEFLOW' && !S[3].value.draw, 'the airship between them shows the next ad title in Svarga style');
  ok(S[1].value.text === 'Ribbon' && S[2].value.text === 'NEON', 'ribbons and neon keep their own words');
  ok(w.TEST.refreshed.length === 3, 'three signs redrawn');
  ok(!/\bfree\b/i.test(JSON.stringify(w.SmaranAds.BUILT_IN)) && !/\bfree\b/i.test((() => { const b = d.body.cloneNode(true); b.querySelectorAll('script,style').forEach(x => x.remove()); return b.textContent; })()), 'no "free" in the ads or the page text');

  // sign-in panel
  const open = d.getElementById('smaranOpen');
  ok(open && open.parentElement.id === 'auralNav', 'a Sign in button sits with Residences and Tours');
  click(open);
  const panel = d.getElementById('smaranPanel');
  ok(!panel.hidden && panel.querySelector('input[name=name]') && panel.querySelector('input[type=password]'), 'it opens the sign-in panel');
  // the relic records are read every 20 s; read them now through the panel's own path: wait for the next read
  panel.querySelector('input[name=name]').value = 'meera';
  panel.querySelector('input[type=password]').value = 'correct horse battery staple';
  panel.querySelector('form').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  await sleep(300);
  ok(open.textContent === 'meera' && panel.hidden, 'signed in: the button shows the name and the panel closes');
  click(d.getElementById('keyShow'));
  ok(/3 kept/.test(d.getElementById('keysCount').textContent), 'residences: ' + d.getElementById('keysCount').textContent.trim());
  ok(d.getElementById('keysMine').textContent === 'My home \u00B7 V002', 'the 146th relic earner keeps V002 (the first 144 keep villages): ' + d.getElementById('keysMine').textContent);
  ok(d.getElementById('keysBook').hidden, 'no gift ledger');
  const welcome = d.getElementById('welcomeNote');
  ok(!welcome.hidden && /Welcome home, meera/.test(welcome.textContent) && /V002/.test(welcome.textContent), 'welcome home note');
  const grid = [...d.querySelectorAll('.kGrid button')];
  ok(grid.filter(b => b.querySelector('i')).map(b => b.dataset.unit).join() === 'V001,V002,V003', 'V001 to V003 marked kept, nothing else');
  ok(/Your home, for good/.test(d.querySelector('.keyRight').textContent), 'my home says it is mine');
  click(grid[5]);
  ok(/goes to the 150th player/.test(d.querySelector('.keyRight').textContent), 'V006 waits for the 150th relic earner');
  click([...d.querySelectorAll('.kKind button')][1]);
  ok(/A006/.test(d.querySelector('.kDetail').textContent) && /goes to the 294th player/.test(d.querySelector('.keyRight').textContent), 'A006 waits for the 294th (apartments come after the 144 villas)');
  click(d.getElementById('goOutlook'));
  ok(w.TEST.visits.some(v => v[1] === 1), 'Go home enters the villa');

  // what the player writes
  await sleep(600);
  const moves = sent.filter(t => t.instructions[0].data[0] === 2);
  ok(moves.length >= 1, 'position written to the rollup');
  if (moves.length) {
    const m = moves[moves.length - 1].instructions[0], md = new DataView(m.data.buffer, m.data.byteOffset, m.data.byteLength);
    const mx = md.getUint32(2, true), my = md.getUint32(6, true);
    ok(m.data[1] === 1, 'to room 1');
    ok(m.keys[0].pubkey.toBase58() === me.publicKey.toBase58() && m.keys[0].isSigner, 'signed with the player\'s own key');
    ok(Math.abs((mx & 0x7ffff) / 32 - 8192 - 10) < 0.05 && Math.abs((my & 0x7ffff) / 32 - 8192 + 20) < 0.05 && Math.abs((my >>> 19) / 8 - 128) < 0.2, 'packed x, z and feet height round-trip');
    ok(((mx >>> 27) & 31) === 2 && m.data[10] <= 7, 'avatar 2 and a facing the program accepts');
  }
  click(d.getElementById('smaranTalk'));
  const say = d.querySelector('#smaranSay input');
  say.value = 'namaste';
  d.getElementById('smaranSay').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  await sleep(300);
  const said = sent.find(t => t.instructions[0].data[0] === 4);
  ok(said && said.instructions[0].data[1] === 1 && new TextDecoder().decode(said.instructions[0].data).includes('namaste'), 'a chat line goes to chat 1');
  click(open);
  click([...d.querySelectorAll('#smaranBody button')].find(b => b.textContent === 'Sign out'));
  await sleep(300);
  ok(sent.some(t => t.instructions[0].data[0] === 3 && t.instructions[0].data[1] === 1), 'signing out leaves room 1');
  ok(open.textContent === 'Sign in', 'and the button says Sign in again');

  // a village keeper keeps no home here: one home each, in SmaranWorld or Svarga
  signAs = villager;
  w.TEST.notes.length = 0;
  click(open);
  panel.querySelector('input[name=name]').value = 'vasu';
  panel.querySelector('input[type=password]').value = 'correct horse battery staple';
  panel.querySelector('form').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  await sleep(300);
  ok(d.getElementById('keysMine').hidden, 'the 5th relic earner has no Svarga home');
  ok(w.TEST.notes.some(t => /village 5 in SmaranWorld/.test(t)), 'and is told their home is village 5 in SmaranWorld');
  click(open);
  const link = d.querySelector('#smaranBody a');
  ok(/village 5 in SmaranWorld/.test(d.getElementById('smaranBody').textContent) && link && link.getAttribute('href') === '../smaranworld/?keeper=' + villager.publicKey.toBase58(), 'the account panel links to that village');

  ok(errs.length === 0, 'no page errors' + (errs.length ? ':\n' + errs.join('\n') : ''));
  console.log(failed ? failed + ' FAILED' : 'all passed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
