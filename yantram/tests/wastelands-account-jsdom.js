// Wastelands progress on the pilot's account, without a real browser or chain: loads index.html in jsdom with the
// network turned off, swaps the chain client's Wastelands part (YantramChain.wastes) for one kept in memory with the
// program's rules for points and costs, then signs in. Checks that the browser save is brought to the account once,
// that an unlock in the Hangar is spent on the account, that a Wastelands win is reported there, and that the menus
// say where the save is. The program itself is tested by cargo test in programs/armory.
// usage: npm install jsdom (anywhere), then NODE_PATH=<that>/node_modules node yantram/tests/wastelands-account-jsdom.js
const fs = require('fs'), path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const file = path.join(__dirname, '..', 'index.html');
const vc = new VirtualConsole(), errs = [];
vc.on('jsdomError', e => { const s = String((e.detail && e.detail.stack) || e.message || e); if (!/Not implemented/.test(s)) errs.push(s); });
const PILOT = 'Pilot1111111111111111111111111111111111111';
const dom = new JSDOM(fs.readFileSync(file, 'utf8'), {
  runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc, url: 'https://example.invalid/yantram/',
  beforeParse(w) {
    w.fetch = () => Promise.reject(new Error('offline test'));
    w.WebSocket = class { constructor() { throw new Error('offline test'); } };
    w.XMLHttpRequest = class { open() {} send() { throw new Error('offline test'); } setRequestHeader() {} };
    w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
    w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
    w.HTMLCanvasElement.prototype.getContext = () => null;
    w.HTMLMediaElement.prototype.play = () => Promise.resolve();
    w.HTMLMediaElement.prototype.pause = () => {};
    // this browser's save for the pilot: 4 points left and one main gun (1 point) unlocked, so 5 earned
    w.localStorage.setItem('yt-wastes-v2', JSON.stringify({ [PILOT]: { points: 4, items: ['cryo_lance'], wastes: true } }));
  },
});
const w = dom.window, d = w.document, sleep = t => new Promise(r => setTimeout(r, t));
const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
const btn = re => [...d.querySelectorAll('#ytHome button')].find(b => re.test(b.textContent.trim()));
let failed = 0;
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) failed++; };
(async () => {
  await sleep(6000);
  const real = w.YantramChain;
  ok(real && real.wastes && real.wastes.CATALOG.length === 66, 'the chain client lists the 66 catalog items');
  // the account, in memory, with the program's rules: 1 point a win, costs by slot, one import of at most 30
  const COST = { mech: 5, primary: 1, heavy: 2, special: 3, squad: 4 };
  const slotOf = id => real.wastes.slotOf(id);
  const rec = { wins: 0, spent: 0, imported: false, items: [], gear: { mech: null, primary: null, heavy: null, special: null, squad: [null, null, null] }, map: null, started: 0 };
  const calls = [];
  const snap = () => (fake.last = { pilot: PILOT, wins: rec.wins, spent: rec.spent, points: rec.wins - rec.spent, imported: rec.imported, items: [...rec.items], gear: JSON.parse(JSON.stringify(rec.gear)), map: rec.map, started: rec.started });
  const fake = {
    CATALOG: real.wastes.CATALOG, last: null,
    read: async () => snap(),
    start: async () => { calls.push('start'); rec.started = 1; return snap(); },
    win: async () => { calls.push('win'); if (!rec.started) throw new Error('no start'); rec.started = 0; rec.wins++; return snap(); },
    unlock: async id => { calls.push('unlock ' + id); const c = COST[slotOf(id)]; if (rec.wins - rec.spent < c) throw new Error('Not enough Wastelands win points yet.'); rec.spent += c; rec.items.push(id); return snap(); },
    saveGear: async (g, map) => { calls.push('gear'); rec.gear = g; rec.map = map < 0 ? null : map; return snap(); },
    bringIn: async n => { calls.push('import ' + n); if (rec.imported || rec.wins) throw new Error('once'); rec.imported = true; rec.wins = n; return snap(); },
  };
  const player = { publicKey: PILOT, name: 'Asha' };
  w.YantramChain = { ...real, player, signIn: async () => true, signOut() {}, wastes: fake };

  click(btn(/^Sign in$/));
  await sleep(1500);
  ok(rec.imported && rec.wins === 5, 'the browser save comes to the account once: 5 wins (4 points and a 1-point unlock)');
  ok(rec.items.includes('cryo_lance') && rec.wins - rec.spent === 4, 'its unlock is made again on the account, 4 points left');
  const book = () => JSON.parse(w.localStorage.getItem('yt-wastes-v2'))[PILOT];
  ok(book().points === 4 && book().items.includes('cryo_lance'), 'this browser keeps a copy of the account');

  click(btn(/^PLAY/));
  await sleep(500);
  click(d.querySelector('[data-act="region"][data-v="wastes"]'));
  await sleep(300);
  const mode = d.querySelector('#ytHome .region')?.textContent || '';
  ok(/Saved to your account, on every device/.test(mode) && /4 Wastelands win points/.test(mode), 'Play shows the points and where they are saved');
  ok(/WASTELANDS LOADOUT/.test(d.querySelector('#ytHome').textContent), 'the loadout says which mode it is for');

  // jsdom has no WebGL: the Hangar's turntable is a stand-in, the rest of the Hangar is the real one
  const armory = w.YT_ARMORY;
  w.YT_ARMORY = new Proxy(armory, { get: (t, k) => k === 'hangar' ? () => ({ set() {}, resize() {}, close() {} }) : Reflect.get(t, k) });
  click(d.querySelector('[data-act="hangar"]'));
  await sleep(800);
  const side = () => d.getElementById('ytHangSide');
  ok(side() && /4 Wastelands win points/.test(side().querySelector('.hsum').textContent), 'the Hangar shows the Wastelands points and costs');
  click(side().querySelector('[data-act="hslot"][data-v="primary"]'));
  await sleep(300);
  const chip = side().querySelector('[data-act="pick"][data-v="acid_spitter"]');
  ok(chip && /🔒 1/.test(chip.textContent), 'a locked gun shows its cost');
  click(chip);
  await sleep(300);
  const use = side().querySelector('.use');
  ok(use && /UNLOCK FOR 1/.test(use.textContent) && /You have 4 Wastelands win points/.test(use.textContent), 'its button says the cost and the points you have');
  click(use);
  await sleep(800);
  ok(calls.includes('unlock acid_spitter') && rec.wins - rec.spent === 3, 'the unlock is spent on the account');
  ok(book().primary === 'acid_spitter', 'and the gun is equipped');
  await sleep(1800);
  ok(rec.gear.primary === 'acid_spitter', 'the gear chosen is saved to the account');

  click(side().querySelector('[data-act="region"][data-v="classic"]'));
  await sleep(300);
  ok(/Classic win points|Classic gear is won/.test(side().querySelector('.hsum').textContent), 'the Hangar switches to Classic gear and its points');
  click(side().querySelector('[data-act="region"][data-v="wastes"]'));
  await sleep(300);
  click(d.querySelector('[data-act="hback"]'));
  await sleep(500);

  click(d.querySelector('[data-act="start"]'));
  await sleep(2500);
  ok(w.YT_WASTES.running() && calls.includes('start'), 'starting a Wastelands match tells the account');
  w.YT_WASTES_EVENT('victory');
  await sleep(800);
  ok(calls.includes('win') && rec.wins - rec.spent === 4, 'a win adds one Wastelands win point on the account');
  w.YT_WASTES_EVENT('exit');
  await sleep(800);
  ok(!w.YT_WASTES.running(), 'back to the menu');
  ok(errs.length === 0, `no script errors${errs.length ? ': ' + errs[0].slice(0, 400) : ''}`);
  process.exit(failed ? 1 : 0);
})();
