'use strict';
// The four weapons added from the weapon pack (Cluster Storm, Micro-Swarm Pods, Ball Lightning Orb, Orbital Strike), in
// solo matches on a phone held sideways. The pilot owns them through the page's own cache of won items (what the
// armory last said), picks them in the Hangar, and fires them with the touch buttons. Counted through the game's
// weapon hooks (YT_WPN): the shots made, the cluster bursting, the orb's zaps and bursts, the orbital's aftershocks.
// usage: node new-weapons-solo.js [page url]
const path = require('path');
const { chromium } = require('playwright');
const URL = process.argv[2] || 'file://' + path.resolve(__dirname, '..', 'index.html');
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const C = (name, ok, detail = '') => { const s = ok ? 'PASS' : 'FAIL'; results.push(s); console.log(`${s.padEnd(5)} ${name}${detail ? ' | ' + detail : ''}`); };

async function match(browser, heavy, special) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const p = await ctx.newPage(); p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  await p.addInitScript(() => { localStorage.setItem('yt-menu-v1', '1'); localStorage.setItem('yt-owned', JSON.stringify(['cluster', 'swarm', 'volt_orb', 'orbital', 'emp'])); });
  await p.goto(URL, { waitUntil: 'load' });
  await p.waitForSelector('#ytHome.on [data-act=hangar]', { timeout: 60000 });
  await p.tap('#ytHome [data-act=hangar]');
  for (const [slot, id] of [['heavy', heavy], ['special', special]]) {
    await p.tap(`#ytHome [data-act=hslot][data-v=${slot}]`);
    await p.tap(`#ytHome [data-act=pick][data-v=${id}]`);
    if (await p.isEnabled('#ytHome .use')) await p.tap('#ytHome [data-act=use]'); // already in use: nothing to press
  }
  await p.tap('#ytHome [data-act=hback]');
  await p.evaluate(() => {
    const n = globalThis.YT_N = { heavy: 0, split: 0, orbTicks: 0, zapChecks: 0, expire: 0, orbital: 0 }, w = globalThis.YT_WPN;
    globalThis.YT_WPN = { ...w,
      heavy: (k, o) => { const r = w.heavy(k, o); if (r) n.heavy++; return r; },
      // read before the call: a burst frees the shell's slot, and the first bomblet can take it over
      tick: (E, N, o) => { const yt = E.yt, t0 = E.ytT, r = w.tick(E, N, o); if (r && yt === 'cluster') n.split++; if (yt === 'volt') { n.orbTicks++; if (E.ytT > t0) n.zapChecks++; } return r; },
      expire: (E, o) => { n.expire++; return w.expire(E, o); },
      orbital: o => { n.orbital++; return w.orbital(o); } };
  });
  await p.tap('#ytHome [data-act=play]'); // the Play vs computer screen, then START
  await p.tap('#ytHome [data-act=start]');
  await p.waitForSelector('[data-ss=heavy]', { timeout: 90000 });
  await sleep(2500);
  const lo = await p.evaluate(() => YT_CFG.current.loadout);
  for (let i = 0; i < 3; i++) { await p.tap('[data-ss=heavy]'); await sleep(900); }
  await p.tap('[data-ss=special]').catch(() => {});
  await sleep(4000);
  const n = await p.evaluate(() => globalThis.YT_N);
  await p.screenshot({ path: `/tmp/yt-new-${heavy}.png` });
  await ctx.close();
  return { lo, n, errors: p.errors };
}

(async () => {
  const browser = await chromium.launch({ args: ARGS });
  let r = await match(browser, 'cluster', 'orbital');
  C('Hangar picks reach the match (Cluster Storm, Orbital Strike)', r.lo.heavy === 'cluster' && r.lo.special === 'orbital', JSON.stringify(r.lo));
  C('Cluster Storm fires and bursts into bomblets', r.n.heavy > 0 && r.n.split > 0, JSON.stringify(r.n));
  C('Orbital Strike lands with its aftershocks', r.n.orbital === 1 && r.n.expire >= 2, JSON.stringify(r.n));
  C('no page errors', r.errors.length === 0, r.errors.join(' | '));
  r = await match(browser, 'swarm', 'emp');
  C('Micro-Swarm Pods fire', r.lo.heavy === 'swarm' && r.n.heavy > 0, JSON.stringify(r.n));
  C('no page errors', r.errors.length === 0, r.errors.join(' | '));
  r = await match(browser, 'volt_orb', 'laser');
  C('Ball Lightning Orb flies and looks for foes to zap every 0.2 s', r.lo.heavy === 'volt_orb' && r.n.heavy > 0 && r.n.orbTicks > 5 && r.n.zapChecks > 0, JSON.stringify(r.n));
  C('no page errors', r.errors.length === 0, r.errors.join(' | '));
  await browser.close();
  const fail = results.filter(x => x === 'FAIL').length;
  console.log(`\n${results.length - fail}/${results.length} passed`);
  process.exit(fail ? 1 : 0);
})();
