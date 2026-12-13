// Wastelands in the Yantram page, without a real browser: loads index.html in jsdom with the network turned off,
// picks Play, Wastelands and Start in the menu, checks the game is up in this page (no frame), quits from the
// game's own menu and checks it is gone again, with its styles. jsdom has no WebGL, so the 3D scene is not drawn
// here: the browser tests cover that.
// usage: npm install jsdom (anywhere), then NODE_PATH=<that>/node_modules node yantram/tests/wastelands-jsdom.js
const fs = require('fs'), path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const file = path.join(__dirname, '..', 'index.html');
const vc = new VirtualConsole(), errs = [];
vc.on('jsdomError', e => { const s = String((e.detail && e.detail.stack) || e.message || e); if (!/Not implemented/.test(s)) errs.push(s); });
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
  },
});
const w = dom.window, d = w.document, sleep = t => new Promise(r => setTimeout(r, t));
const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
let failed = 0;
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) failed++; };
(async () => {
  await sleep(6000);
  ok(!d.querySelector('iframe, script[type="text/plain"]'), 'no frame and no hidden page');
  ok(!/playground|gstatic|google/i.test(d.documentElement.outerHTML), 'nothing names Playground or Google');
  click([...d.querySelectorAll('button')].find(b => /^PLAY/.test(b.textContent.trim()) && /computer/i.test(b.textContent)));
  await sleep(400);
  click(d.querySelector('[data-act="region"][data-v="wastes"]'));
  await sleep(300);
  click(d.querySelector('[data-act="start"]'));
  await sleep(2500);
  const host = d.getElementById('ytWastes');
  ok(w.YT_WASTES.running() && host && /ARMOR/.test(host.textContent), 'Wastelands match is up in this page');
  ok(d.getElementById('ytWastesCss').media === 'all', 'its stylesheet is on');
  click([...host.querySelectorAll('button')].find(b => /^Menu$/i.test(b.textContent.trim())));
  await sleep(400);
  click([...host.querySelectorAll('button')].find(b => /Quit to Menu/i.test(b.textContent)));
  await sleep(600);
  ok(!w.YT_WASTES.running() && !d.getElementById('ytWastes'), 'Quit to Menu takes it away');
  ok(d.getElementById('ytWastesCss').media === 'not all', 'its stylesheet is off again');
  ok(errs.length === 0, `no script errors${errs.length ? ': ' + errs[0].slice(0, 300) : ''}`);
  process.exit(failed ? 1 : 0);
})();
