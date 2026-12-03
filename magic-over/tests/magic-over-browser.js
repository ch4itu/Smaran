'use strict';
// Magic Over in real browsers, on whichever network the page is built for (the Devnet page, or a page set from
// launch/pages.js such as the mainnet rehearsal): a guest Bat vs AI match, then a friend match between two Smaran
// players (desktop and phone) through the in-page sign-in, the friend leaderboard and, when a four or six was hit,
// the Boundary Hitter relic. Every ball goes through the private rollup and MagicBlock VRF.
// The test plays like a person: it presses a shot key as the ball arrives (the shot that suits the line and length)
// and bowls from the pitch map.
// Credentials of two existing test players come from the environment and are never written anywhere.
// usage: MO_P1=name MO_P2=name MO_PASS=... node magic-over-browser.js [page url]
// MO_LEAD_MS: press the shot key this many ms before the arrival the page shows, for a slow test machine whose timers
// fire late (default 0; the bat vs AI line reports how late the taps were).
const os = require('os');
const path = require('path');
const fs = require('fs');
const { chromium, devices } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8091/magic-over/';
const [P1, P2, PASS] = [process.env.MO_P1, process.env.MO_P2, process.env.MO_PASS];
const SHOTS = process.env.MO_SHOTS || path.join(os.tmpdir(), 'magic-over-shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const C = (name, ok, detail = '') => { const status = ok === null ? 'NOT TESTED' : ok ? 'PASS' : 'FAIL'; results.push({ name, status, detail }); console.log(`${status.padEnd(10)} ${name}${detail ? ' | ' + detail : ''}`); };

async function client(browser, tag, device) {
  const ctx = await browser.newContext(device === 'phone' ? { ...devices['Pixel 7'] } : { viewport: { width: 1280, height: 860 } });
  const page = await ctx.newPage();
  page.tag = tag;
  page.log = { errors: [] };
  page.on('pageerror', e => page.log.errors.push(e.message));
  page.on('dialog', d => d.dismiss().catch(() => {}));
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => globalThis.SONet && globalThis.SOScene && !document.getElementById('btnAi').disabled, null, { timeout: 90000 });
  // See each delivery as the page sees it (release and arrival times). When this player bats, press the shot key at
  // the moment the page says the ball arrives: loft a full ball, pull or cut a short one, drive otherwise.
  await page.evaluate(lead => {
    const V = globalThis.SOScene, set = V.setDelivery;
    window.__deliveries = [];
    V.setDelivery = d => {
      window.__deliveries.push({ releaseAt: d.releaseAt, arriveAt: d.arriveAt, batting: d.batting, p: d.p });
      if (d.batting) {
        const { length, line } = d.p;
        const code = length === 1 ? 'ArrowUp' : length === 3 ? (line === 0 ? 'ArrowLeft' : 'ArrowRight') : length === 2 ? (line === 0 ? 'ArrowLeft' : line === 3 ? 'ArrowRight' : 'Space') : 'ArrowDown';
        setTimeout(() => document.body.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })), Math.max(0, d.arriveAt - lead - performance.now()));
      }
      return set.call(V, d);
    };
  }, Number(process.env.MO_LEAD_MS || 0));
  return { ctx, page, tag };
}
const visible = (page, sel) => page.isVisible(sel).catch(() => false);
// Bowl: a cell of the pitch map, a pace and a variation, then Bowl.
async function bowlIfAsked(c, n) {
  if (!await visible(c.page, '#bowlPad') || await c.page.isDisabled('#bowlGo').catch(() => true)) return false;
  const cells = await c.page.$$('#pitchMap > *');
  if (cells.length) await cells[(n * 5) % cells.length].click().catch(() => {});
  await c.page.click(`#paceSeg button[data-v="${n % 3}"]`).catch(() => {});
  await c.page.click(`#varSeg button:nth-child(${(n % 4) + 1})`).catch(() => {});
  await c.page.click('#bowlGo').catch(() => {});
  return true;
}
async function playUntilFinished(clients, minutes) {
  const end = Date.now() + minutes * 60000;
  let bowled = 0;
  while (Date.now() < end) {
    const done = await Promise.all(clients.map(c => visible(c.page, '#finishCard')));
    if (done.every(Boolean)) return true;
    for (const c of clients) {
      if (await bowlIfAsked(c, bowled)) { bowled++; await sleep(800); }
    }
    await sleep(120);
  }
  return false;
}
async function signIn(c, name) {
  await c.page.click('#btnHomeSign');
  await c.page.waitForSelector('#authName', { state: 'visible', timeout: 15000 });
  await c.page.fill('#authName', name);
  await c.page.fill('#authPassword', PASS);
  await c.page.click('#authGo');
  await c.page.waitForFunction(n => SONet.player && SONet.player.name === n && !SONet.player.guest, name, { timeout: 120000 });
}
const text = (page, sel) => page.textContent(sel).then(t => (t || '').trim()).catch(() => '');
async function shot(c, name) { await c.page.screenshot({ path: path.join(SHOTS, name + '.png') }).catch(() => {}); }

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } : undefined });
  const all = [];
  try {
    // ---------------------------------------------------------------- guest: Bat vs AI
    const G = await client(browser, 'guest', 'desktop');
    all.push(G);
    const net = await G.page.evaluate(() => ({ network: (globalThis.SMARAN_CONFIG || {}).network || 'devnet', program: SabhaSol.b58encode(SONet.TABLES[0].state), tee: SONet.TEE }));
    C('Page loads with its network settings', true, JSON.stringify(net));
    await G.page.click('#btnAi');
    await G.page.waitForSelector('#match:not([hidden])', { timeout: 90000 });
    C('Bat vs AI as a guest: a match opens on the private rollup', true, await text(G.page, '#target'));
    const t0 = Date.now();
    const finished = await playUntilFinished([G], 8);
    const balls = await G.page.evaluate(() => window.__deliveries.length);
    const taps = await G.page.evaluate(() => (globalThis.__soLog || []).filter(x => x.kind === 'tap').map(x => Math.round(x.vsArrive)));
    C('Bat vs AI: every ball arrives from VRF and the match finishes', finished && balls >= 2, `${balls} balls in ${((Date.now() - t0) / 1000).toFixed(0)} s; ${await text(G.page, '#finishTitle')} ${await text(G.page, '#score')}; ${await text(G.page, '#ping')}; taps vs arrival (ms) ${JSON.stringify(taps)}`);
    await shot(G, 'guest-finish');
    if (!P1 || !P2 || !PASS) { C('Friend match', null, 'test player credentials not given'); return; }

    // ---------------------------------------------------------------- friend match: desktop vs phone
    const A = await client(browser, 'A-desktop', 'desktop'), B = await client(browser, 'B-phone', 'phone');
    all.push(A, B);
    await signIn(A, P1);
    await signIn(B, P2);
    C('Sign-in through the in-page Smaran dialog on desktop and phone', true, `${P1}, ${P2}`);
        await A.page.click('#btnFriend');
    await A.page.click('#btnCreate');
    await A.page.waitForSelector('#match:not([hidden])', { timeout: 90000 });
    const code = (await text(A.page, '#matchCode')).replace(/[^0-9-]/g, '');
    C('Create a friend match: a match code is shown', /\d/.test(code), code);
    await B.page.click('#btnFriend');
    await B.page.fill('#joinCode', code);
    await B.page.click('#joinGo');
    await B.page.waitForSelector('#match:not([hidden])', { timeout: 90000 });
    C('Join by code on the phone', true, await text(B.page, '#matchStatus'));
    const f0 = Date.now();
    const done = await playUntilFinished([A, B], 20);
    await shot(A, 'friend-finish-desktop'); await shot(B, 'friend-finish-phone');
    const [ta, tb] = [await text(A.page, '#finishTitle'), await text(B.page, '#finishTitle')];
    C('Friend match: both innings played to a result on both devices', done, `${ta} / ${tb}; ${((Date.now() - f0) / 60000).toFixed(1)} min`);
    // the friend leaderboard: the finished match is recorded once
    let saved = '';
    for (let i = 0; i < 60 && !/recorded|saved/i.test(saved); i++) { await sleep(2000); saved = await text(A.page, '#leaderboardSave') + ' ' + await text(B.page, '#leaderboardSave'); }
    const rows = await A.page.evaluate(async names => {
      const b = await SONet.readRollupLeaderboard();
      return b.entries.filter(r => names.includes(r.name)).map(r => `${r.name} ${r.wins}-${r.losses}-${r.draws}`);
    }, [P1, P2]).catch(e => 'read failed: ' + e.message);
    C('Friend leaderboard records the match for both players', Array.isArray(rows) ? rows.length === 2 : false, `${saved.trim()} | ${JSON.stringify(rows)}`);
    // the Boundary Hitter relic, when someone hit a four or six
    let relicTested = false;
    for (const c of [A, B]) {
      if (!await visible(c.page, '#claimSix')) continue;
      relicTested = true;
      await c.page.click('#claimSix');
      let r = '';
      for (let i = 0; i < 60 && !/verified collectible|Earned in Magic Over/i.test(r); i++) { await sleep(2000); r = await text(c.page, '#relicFinish') + ' ' + await text(c.page, '#sixHitterResult'); }
      C(`Boundary Hitter relic claimed and drawn by VRF (${c.tag})`, /verified collectible|Earned in Magic Over/i.test(r), r.slice(0, 160));
    }
    // no boundary yet: the signed-in desktop player bats against the AI (up to 6 matches) until one comes
    let R = null;
    for (let m = 0; m < 6 && !relicTested; m++) {
      if (!R) { R = await client(browser, 'A-relic', 'desktop'); all.push(R); await signIn(R, P1); await R.page.click('#btnAi'); }
      else { await R.page.waitForSelector('#btnAgain:not([disabled])', { timeout: 60000 }); await R.page.click('#btnAgain'); } // another match vs the AI
      await R.page.waitForSelector('#match:not([hidden])', { timeout: 90000 });
      await playUntilFinished([R], 8);
      console.log(`  Bat vs AI ${m + 1}: ${await text(R.page, '#finishTitle')} ${await text(R.page, '#score')}`);
      if (!await visible(R.page, '#claimSix')) continue;
      relicTested = true;
      await R.page.click('#claimSix');
      let r = '';
      for (let i = 0; i < 60 && !/verified collectible|Earned in Magic Over/i.test(r); i++) { await sleep(2000); r = await text(R.page, '#relicFinish') + ' ' + await text(R.page, '#sixHitterResult'); }
      await shot(R, 'relic');
      C(`Boundary Hitter relic claimed after Bat vs AI match ${m + 1}, drawn by VRF`, /verified collectible|Earned in Magic Over/i.test(r), r.replace(/\s+/g, ' ').slice(0, 160));
    }
    if (!relicTested) C('Boundary Hitter relic', null, 'no four or six in the friend match or 6 matches against the AI');
  } catch (e) {
    C('Run', false, e.message);
  } finally {
    for (const c of all) {
      C(`${c.tag}: no JavaScript errors`, c.page.log.errors.length === 0, JSON.stringify(c.page.log.errors.slice(0, 3)));
    }
    await browser.close();
    const failed = results.filter(r => r.status === 'FAIL').length;
    console.log(`${results.filter(r => r.status === 'PASS').length} passed, ${failed} failed, ${results.filter(r => r.status === 'NOT TESTED').length} not tested`);
    process.exit(failed ? 1 : 0);
  }
})();
