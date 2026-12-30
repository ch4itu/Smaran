// The real Svarga bundle on Smaran, without a real browser: svarga/index.html as built, in jsdom, with stand-ins for
// WebGL 2 and the 2D canvas that draw nothing (so Svarga's whole city is built, but never seen), and the rollup, the
// relic records and sign-in faked. It checks that the patched bundle starts and hands svarga-smaran.js its API, that
// the residences panel is Smaran's (relic keepers, no gifts), that billboards and airships take SmaranWorld's ads,
// that another player in room 1 becomes one of Svarga's own avatars, and that a relic earner who signs in is welcomed
// home and taken there, and that Svarga's villa editor opens for that keeper's villa and no other. svarga-jsdom.js checks the rest of svarga-smaran.js with a stand-in world.
// usage: npm install jsdom (anywhere), then NODE_PATH=<that>/node_modules node svarga/tests/svarga-bundle-jsdom.js
const fs = require('fs'), path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const vc = new VirtualConsole(), errs = [];
vc.on('jsdomError', e => { const s = String((e.detail && e.detail.stack) || e.message || e); if (!/Not implemented/.test(s)) errs.push(s); });
vc.on('error', (...a) => errs.push('console.error ' + a.map(x => String(x && x.stack || x)).join(' ').slice(0, 600)));
let failed = 0;
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) failed++; };
function fakeGL(w) {
  const consts = new Map(); let next = 0x8000;
  const special = { COMPILE_STATUS: 0x8b81, LINK_STATUS: 0x8b82, FRAMEBUFFER_COMPLETE: 0x8cd5, VERSION: 0x1f02, SHADING_LANGUAGE_VERSION: 0x8b8c, VIEWPORT: 0x0ba2, SCISSOR_BOX: 0x0c10, ACTIVE_UNIFORMS: 0x8b86, ACTIVE_ATTRIBUTES: 0x8b89, MAX_SAMPLES: 0x8d57 };
  const target = {
    canvas: null, drawingBufferWidth: 390, drawingBufferHeight: 844,
    getParameter(p) { if (p === 0x1f02) return 'WebGL 2.0'; if (p === 0x8b8c) return 'WebGL GLSL ES 3.00'; if (p === 0x0ba2 || p === 0x0c10) return new w.Int32Array([0, 0, 390, 844]); return 16; },
    getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    getExtension: () => null, getSupportedExtensions: () => [], getContextAttributes: () => ({ alpha: true, antialias: true, depth: true, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'default' }),
    getShaderParameter: () => true, getProgramParameter: (pr, p) => (p === 0x8b86 || p === 0x8b89 ? 0 : true), getProgramInfoLog: () => '', getShaderInfoLog: () => '', getShaderSource: () => '',
    checkFramebufferStatus: () => 0x8cd5, isContextLost: () => false, getUniformLocation: () => ({}), getAttribLocation: () => 0, getUniformBlockIndex: () => 0,
    getActiveUniform: () => null, getActiveAttrib: () => null, fenceSync: () => ({}), clientWaitSync: () => 0x911c, getSyncParameter: () => 0x9119, getError: () => 0,
  };
  return new Proxy(target, { get(t, k) {
    if (k in t) return t[k];
    if (typeof k === 'string' && /^[A-Z0-9_]+$/.test(k)) { if (special[k]) return special[k]; if (!consts.has(k)) consts.set(k, next++); return consts.get(k); }
    if (typeof k === 'string' && /^create/.test(k)) return () => ({});
    return () => undefined;
  } });
}
function fake2d(w, canvas) {
  const t = { canvas, measureText: (s) => ({ width: String(s).length * 9, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }),
    createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), createPattern: () => ({}),
    getImageData: (x, y, ww, hh) => ({ data: new w.Uint8ClampedArray(Math.max(1, ww * hh * 4)), width: ww, height: hh }), createImageData: (ww, hh) => ({ data: new w.Uint8ClampedArray(ww * hh * 4), width: ww, height: hh }),
    getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), isPointInPath: () => false, getLineDash: () => [] };
  const PROPS = new Set(['fillStyle','strokeStyle','font','lineWidth','lineCap','lineJoin','textAlign','textBaseline','globalAlpha','globalCompositeOperation','shadowBlur','shadowColor','shadowOffsetX','shadowOffsetY','imageSmoothingEnabled','imageSmoothingQuality','direction','filter','miterLimit','lineDashOffset','letterSpacing','fontKerning','wordSpacing','textRendering','fontStretch','fontVariantCaps']);
  return new Proxy(t, { get(o, k) { if (k in o) return o[k]; if (typeof k === 'string' && !PROPS.has(k) && /^[a-z]/.test(k)) return () => undefined; return o[k]; }, set(o, k, v) { o[k] = v; return true; } });
}
const dom = new JSDOM(html, {
  runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc, url: 'https://example.invalid/svarga/',
  beforeParse(w) {
    // jsdom has no Path2D (the festival panel draws with it): a stand-in that records nothing, as the 2D stand-in does
    w.Path2D = class { constructor() {} addPath() {} closePath() {} moveTo() {} lineTo() {} bezierCurveTo() {} quadraticCurveTo() {} arc() {} arcTo() {} ellipse() {} rect() {} roundRect() {} };
    w.fetch = () => Promise.reject(new Error('offline test'));
    w.WebSocket = class { constructor() { this.readyState = 0; } send() {} close() {} addEventListener() {} removeEventListener() {} };
    w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
    w.TextEncoder = class { encode(s = '') { return new w.Uint8Array(Buffer.from(String(s), 'utf8')); } };
    w.TextDecoder = class { decode(u) { return u ? Buffer.from(u.buffer ? new Uint8Array(u.buffer, u.byteOffset, u.byteLength) : u).toString('utf8') : ''; } };
    w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
    Object.defineProperty(w.document, 'fonts', { value: { load: () => Promise.resolve([]), ready: Promise.resolve(), check: () => true, add() {} } });
    w.HTMLCanvasElement.prototype.getContext = function (type) { if (type === 'webgl2' || type === 'webgl') { const g = fakeGL(w); g.canvas = this; return g; } if (type === '2d') return this.__2d || (this.__2d = fake2d(w, this)); return null; };
    w.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,';
    w.innerWidth = 390; w.innerHeight = 844;
    w.HTMLMediaElement.prototype.play = () => Promise.resolve(); w.HTMLMediaElement.prototype.pause = () => {};
  },
});
const w = dom.window, d = w.document, W = w.solanaWeb3, sleep = t => new Promise(r => setTimeout(r, t));
const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));

// fakes, put in before the city finishes building (it starts after this script's first await)
const me = W.Keypair.generate(), first = W.Keypair.generate(), other = W.Keypair.generate(), sent = [];
const relic = (k, t, id) => ({ origin: k.publicKey.toBase58(), owner: k.publicKey.toBase58(), mintedAt: t, id });
// the first relic earner keeps V001 (and village 1 in SmaranWorld), me, the second, V002 (and village 2)
w.smaranRelics = { ...w.smaranRelics, createRelicReader: () => async () => ({ relics: [relic(me, 201, 'b'), relic(first, 200, 'a')] }) };
const player = Object.freeze({ name: 'meera', publicKey: me.publicKey.toBase58(), get secretKey() { return me.secretKey; }, forget() {} });
w.Smaran = { ...w.Smaran, lookup: async (name) => ({ name, exists: true, publicKey: name === 'ravi' ? other.publicKey.toBase58() : null }), signIn: async () => player };
const now = Math.floor(Date.now() / 1000), room = new w.Uint8Array(4112), dv = new DataView(room.buffer);
room.set(new TextEncoder().encode('SMCITY01'), 0);
room.set(other.publicKey.toBytes(), 16);
dv.setUint32(16 + 32, (Math.round((0 + 8192) * 32) | (64 << 19) | (3 << 27)) >>> 0, true);
dv.setUint32(16 + 36, (Math.round((10 + 8192) * 32) | (Math.round((0 + 128) * 8) << 19)) >>> 0, true);
room[16 + 41] = 1; room[16 + 42] = 4; room.set(new TextEncoder().encode('ravi'), 16 + 43); dv.setUint32(16 + 92, now, true);
const chat = new w.Uint8Array(4112); chat.set(new TextEncoder().encode('SMCHAT01'), 0);
const clock = new w.Uint8Array(40); new DataView(clock.buffer).setBigInt64(32, BigInt(now), true);
// V001's keeper (first) has an open plan with two pieces on the rollup
const va = new w.Uint8Array(32 + 12 * 768), vv = new DataView(va.buffer);
va.set(new TextEncoder().encode('SVVILLA1'), 0);
vv.setUint32(16, now, true); // saved to Solana just now, nothing unsaved
va.set(first.publicKey.toBytes(), 32); vv.setUint32(32 + 32, now, true); vv.setUint32(32 + 36, 1, true);
va[32 + 40] = 1; va[32 + 41] = 2; va.set([47, 36, 34, 0, 47, 20, 34, 0], 32 + 44); // two plants
const P = W.Connection.prototype;
// the words players carry between residents: every couple had one yesterday, carried by ravi
const cityId = new W.PublicKey(JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'launch', 'devnet.json'))).CITY), wordsKey = W.PublicKey.findProgramAddressSync([Buffer.from('svarga-words'), Buffer.from([0])], cityId)[0].toBase58(), yesterday = (today) => { for (let c = 0; c < 84; c++) { words[32 + 84 * 36 + (today - 1) * 11 + (c >> 3)] |= 1 << (c & 7); words.set(other.publicKey.toBytes(), 32 + c * 36); new DataView(words.buffer).setUint16(32 + c * 36 + 32, today, true); } };
const words = new w.Uint8Array(10208); words.set(new TextEncoder().encode('SVWORDS1'), 0);
const avatars = new w.Uint8Array(10208); avatars.set(new TextEncoder().encode('SVAVATR1'), 0); avatars[8] = me.publicKey.toBytes()[0] % 4; let refuse = null;
P.getAccountInfo = async (k) => (k.toBase58() === W.PublicKey.findProgramAddressSync([Buffer.from('svarga-avatars'), Buffer.from([avatars[8]])], cityId)[0].toBase58() ? { data: avatars } : null);
P.getSignatureStatuses = async () => ({ value: [refuse ? { err: { InstructionError: [0, { Custom: refuse }] } } : { confirmationStatus: 'confirmed', err: null }] });
P.getMultipleAccountsInfo = async (list) => list.map((k, i) => k.toBase58() === wordsKey ? { data: words } : (i === 0 && list.length === 12 ? { data: va } : null));
P.getMultipleAccountsInfoAndContext = async () => ({ context: { slot: 1 }, value: [{ data: room }, { data: chat }, { data: clock }] });
P.getLatestBlockhash = async () => ({ blockhash: W.Keypair.generate().publicKey.toBase58(), lastValidBlockHeight: 1 });
P.sendRawTransaction = async (raw) => { sent.push(raw); return 'sig'; };

(async () => {
  for (let i = 0; i < 120 && !w.SVARGA_API; i++) await sleep(500);
  const A = w.SVARGA_API;
  ok(!!A, 'the patched bundle builds the city and hands over its API');
  if (!A) { console.log(errs.join('\n')); process.exit(1); }
  ok(w.pristineWorld === null, 'the page keeps no copy of itself');
  ok(A.registry.homes().length === 288, '288 homes');
  ok(A.current() === A.world, 'the player starts in the city');
  ok(d.getElementById('adOpen').hidden, 'the ad studio button is gone');
  await sleep(2500);
  // ads
  const boards = A.ads.signs.filter(s => s.kind === 0), ships = A.ads.signs.filter(s => s.kind === 3), neon = A.ads.signs.filter(s => s.kind === 2);
  const titles = w.SmaranAds.BUILT_IN.map(a => a.title);
  ok(boards.length > 10 && boards.every(s => titles.includes(s.value.text) && typeof s.value.draw === 'function'), boards.length + ' billboards show SmaranWorld ads, drawn as its boards');
  ok(ships.length > 0 && ships.every(s => titles.includes(s.value.text)), ships.length + ' airships carry ad titles');
  ok(neon.every(s => !titles.includes(s.value.text)), 'neon signs keep Svarga\'s own words');
  let drew = 0;
  try { for (const s of boards) { const c = s.value.draw(); if (c.width === 768 && c.height === 320) drew++; } } catch (e) { errs.push(String(e.stack || e)); }
  ok(drew === boards.length, 'each board draws at Svarga\'s billboard size');
  // another player from room 1, as one of Svarga's avatars
  ok(w.SVARGA_SMARAN.remotes() === 1, 'the player in room 1 is in the city');
  { const p = w.SVARGA_SMARAN.people(); ok(Array.isArray(p.here) && p.here.length <= 1 && p.here.every(n => typeof n === 'string') && p.me.places >= 0 && p.me.parcels >= 0 && Array.isArray(p.best), 'the residents can ask who is here: ' + JSON.stringify(p)); }
  const root = A.world.scene.children.find(o => Math.abs(o.position.x) < 0.1 && Math.abs(o.position.z - 10) < 0.1 && o !== A.world.player?.root);
  ok(!!root, 'as an avatar standing where room 1 says');
  // residences
  click(d.getElementById('keyShow'));
  await sleep(100);
  const keys = d.getElementById('keysPanel');
  ok(!keys.hidden && /kept\s+\/\s+288/.test(d.getElementById('keysCount').textContent), 'residences open: ' + d.getElementById('keysCount').textContent.trim());
  ok(!/gift/i.test(d.getElementById('homesBody').textContent) && d.getElementById('keysBook').hidden, 'no gifts in the residences panel');
  click(d.getElementById('keysAll'));
  click(d.querySelector('.kZones button'));
  await sleep(50);
  ok(/V001,V002/.test([...d.querySelectorAll('.kGrid button')].filter(b => b.querySelector('i')).map(b => b.dataset.unit).join()), 'V001 and V002 are kept');
  A.close();
  // one clock: residents and airships stand where the time of day puts them, the same in every browser
  const realNow = w.Date.now.bind(w.Date);
  const at = async (ms) => { w.Date.now = () => ms; await sleep(250); };
  const snap = () => ({ ship: A.ads.signs.find(s => s.kind === 3).ship.position.clone(),
    people: (A.world.citizens || []).filter(c => c.root.visible).map(c => c.root.position.clone()) });
  const T0 = Date.UTC(2026, 11, 20, 9, 30, 0);
  await at(T0); const first = snap();
  await at(T0 + 7000); const later = snap();
  await at(T0); const again = snap();
  w.Date.now = realNow;
  ok(first.ship.distanceTo(again.ship) < 1e-6 && first.ship.distanceTo(later.ship) > 0.5, 'an airship is where the shared clock puts it (moved ' + first.ship.distanceTo(later.ship).toFixed(1) + ' in 7 s, back at the same time)');
  ok(first.people.length > 0 && first.people.length === again.people.length && first.people.every((p, i) => p.distanceTo(again.people[i]) < 1e-6)
    && first.people.some((p, i) => later.people[i] && p.distanceTo(later.people[i]) > 0.5), first.people.length + ' residents in view are where the shared clock puts them');
  ok(typeof w.SVARGA_CLOCK_OFFSET === 'number', 'the clock follows the rollup\'s time');
  // V001 as its keeper built it, from the rollup
  for (let i = 0; i < 20 && !w.SVARGA_SMARAN.villas(); i++) await sleep(250);
  const v1 = A.world.plots.get(A.registry.find('V001').h);
  ok(v1.mode === 'shell' && v1.items.map(x => x.id + ' ' + x.x).join() === 'plant 4,plant -4' && A.world.plots.active.has(A.registry.find('V001').h), 'V001 shows its keeper\'s layout from the rollup');
  // the villa editor: nobody signed in, so it stays closed
  const villa = (code) => A.registry.find(code).h, plotPanel = d.getElementById('plotPanel');
  A.world.plots.open(villa('V002'));
  ok(plotPanel.hidden, 'signed out, the villa editor stays closed');
  ok(d.getElementById('buildFile').hidden, 'no Save HTML in the editor');
  // sign in: the second relic earner is welcomed home
  click(d.getElementById('smaranOpen'));
  const panel = d.getElementById('smaranPanel');
  ok(!panel.hidden, 'the sign-in panel opens over the city');
  panel.querySelector('input[name=name]').value = 'meera';
  panel.querySelector('input[type=password]').value = 'correct horse battery staple';
  panel.querySelector('form').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  await sleep(500);
  const note = d.getElementById('welcomeNote');
  ok(!note.hidden && /Welcome home, meera/.test(note.textContent) && /V002/.test(note.textContent), 'welcome home: ' + d.getElementById('welcomeAddress').textContent);
  ok(!!d.getElementById('welcomeEdit') && !d.getElementById('welcomeEdit').hidden, 'the welcome card offers Edit my villa');
  ok(!d.getElementById('smaranEdit').hidden, 'and the top bar shows My villa for the keeper');
  const before = A.camera.position.clone();
  click(d.getElementById('goOutlook'));
  await sleep(300);
  ok(A.camera.position.distanceTo(before) > 5 && /V002/.test(d.getElementById('line').textContent + d.title), 'Go home takes the player to V002: ' + d.getElementById('line').textContent);
  // the keeper's villa editor
  click(d.getElementById('keyShow'));
  await sleep(100);
  const edit = [...d.querySelectorAll('#homesBody .kActions button')].find(b => /Edit my villa/.test(b.textContent));
  ok(!!edit, 'Residences offers Edit villa on V002');
  if (edit) click(edit);
  await sleep(100);
  ok(!plotPanel.hidden && /V002/.test(d.getElementById('plotTitle').textContent), 'it opens Svarga\'s villa editor: ' + d.getElementById('plotTitle').textContent);
  click(d.getElementById('buildSave'));
  await sleep(100);
  ok(Object.keys(w.localStorage).some(k => k.startsWith('svarga.plots.1.') && /V002/.test(w.localStorage.getItem(k))), 'Save & visit keeps the V002 layout in this browser');
  await sleep(300);
  ok(sent.some(r => W.Transaction.from(r).instructions.some(i => i.data[0] === 9 && i.data[1] === 1)), 'and writes it to the rollup for every player');
  A.close();
  click(d.getElementById('smaranEdit'));
  await sleep(100);
  ok(!plotPanel.hidden && /V002/.test(d.getElementById('plotTitle').textContent), 'My villa in the top bar opens the same editor');
  A.close();
  A.world.plots.open(villa('V001'));
  ok(plotPanel.hidden, 'V001, kept by another player, stays closed to me');
  // Cacao Moonworks: the chocolate world is part of the city, so the player stays in room 1 there
  ok(!!A.places.cacao, 'Cacao Moonworks is on the map');
  const sentBefore = sent.length;
  A.visit(A.places.cacao);
  await sleep(900);
  ok(A.current() === A.world && A.camera.position.x > 900, 'the player reaches Cacao Moonworks (x ' + A.camera.position.x.toFixed(0) + ')');
  const lastMove = sent.slice(sentBefore).map(r => W.Transaction.from(r).instructions[0]).filter(i => i.data[0] === 2).pop();
  ok(lastMove && ((new DataView(lastMove.data.buffer, lastMove.data.byteOffset).getUint32(2, true) & 0x7ffff) / 32 - 8192) > 900, 'and their position there goes to room 1');
  // the newer parts of Svarga still start with Smaran around them: festivals and the garden guide
  A.close();
  A.world.fest && A.world.fest.open();
  await sleep(100);
  ok(!d.getElementById('festPanel').hidden && d.getElementById('festList').childElementCount > 0, 'the festival panel opens with ' + d.getElementById('festList').childElementCount + ' entries');
  A.close();
  click(d.getElementById('peaceGuide'));
  await sleep(100);
  // newer exports turned the garden Guide into a Journal (jPanel); older ones open peacePanel
  const guide = d.getElementById('jPanel') || d.getElementById('peacePanel');
  ok(!guide.hidden, 'the garden ' + (guide.id === 'jPanel' ? 'journal' : 'guide') + ' opens');
  A.close();
  await sleep(600);
  ok(sent.length > 0, 'the player\'s position goes to the rollup');
  // the residents (residents/): their lives, the panel, and going to one
  const R = w.SVARGA_RESIDENTS; ok(R && R.life.count === 24 && w.document.getElementById('faResidents'), 'the 24 residents are here, with their button in the Menu');
  if (R) {
    w.SVARGA_API.visit(w.SVARGA_API.places.enter); // back to the city, wherever the checks above ended
    R.open(); ok(w.document.querySelectorAll('#residentPanel .rBody > .rRow').length === 24, 'the panel lists all of them');
    const out = R.life.crew.map(r => R.life.state(r.id, Date.now() / 1000 + (w.SVARGA_CLOCK_OFFSET || 0))).find(s => s.place); // the shared clock
    R.open(out.id); ok(w.document.getElementById('residentTitle').textContent === out.name && /AI resident/.test(w.document.querySelector('#residentPanel .rBody').textContent), 'a resident opens, and says they are an AI resident');
    R.visit(out.id); const c = w.SVARGA_API.camera.position; ok(Math.hypot(c.x - out.place.x, c.z - out.place.z) < 6, 'going to a resident puts the player beside them');
    const bad = Object.keys(R.life.crew).flatMap(id => { const o = []; for (let t = 0; t < 7200; t += 20) { const s = R.life.state(+id, R.life.START + 86400 * 3 + t); if (s.place && Object.values(w.SVARGA_API.places).some(p => p && p.d && p.d.blocks && !p.d.checked && Math.hypot(p.d.x - s.place.x, p.d.z - s.place.z) < 140 && p.d.blocks.some(b => b.h > 0.135 && b.y < 1.27 && s.place.x > b.l && s.place.x < b.r && s.place.z > b.b && s.place.z < b.t))) o.push(s.name + ' ' + s.where); } return o; });
    { const t = Date.now() / 1000 + (w.SVARGA_CLOCK_OFFSET || 0), start = Math.floor(t / 86400) * 86400, today = start / 86400 - 20816; yesterday(today); await w.SVARGA_SMARAN.readWords(); const s = R.life.state(1, start + 7100); ok(s.word && s.word.on === today && s.mate.because === 'word', 'the words players carried yesterday count in the residents\' lives');
      ok(w.SVARGA_SMARAN.people().carriers[s.word.couple]?.name === 'ravi', 'with the name of the player who carried them');
      const n = sent.length, r = await w.SVARGA_SMARAN.carryWord(5), ix = sent.slice(n).flatMap(x => W.Transaction.from(x).instructions).filter(i => i.data[0] === 23); ok(r === 'kept' && ix.length === 1 && ix[0].data[2] === 5 && ix[0].keys.length === 3 && ix[0].keys[1].pubkey.toBase58() === wordsKey, 'a word goes to the program: ' + r);
      refuse = 25; const again = await w.SVARGA_SMARAN.carryWord(6); refuse = 27; const taken = await w.SVARGA_SMARAN.carryWord(6); refuse = null; ok(again === 'today' && taken === 'taken', 'and the page says when it was refused: ' + again + ', ' + taken); }
    ok(!bad.length, 'nobody walks through a wall all day ' + bad.slice(0, 3));
  }
  ok(errs.length === 0, 'no page errors' + (errs.length ? ':\n' + errs.join('\n') : ''));
  console.log(failed ? failed + ' FAILED' : 'all passed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
