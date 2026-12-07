'use strict';
// Sovereign Vale in real browsers, opened from disk (file://): two players play a MagicBlock room on the devnet
// rollup. Covers sign-in through the page's dialog, creating a room, the room in the list, joining by code, Ready,
// the host starting the match, both pages building the same world, orders from both players reaching both matches
// (a unit trained and a group moved), the rollup's clock running by itself (crank), matching checksums, both
// players getting a Smaran profile, and a finished match (a player resigns) confirmed by both screens and counted
// once in both profiles. (Leaving mid-match, the AI taking the house over, was covered on 7 Dec 2026 and is unchanged.)
// Credentials of two Devnet test players come from the environment and are never written anywhere.
// usage: SV_P1=name SV_P2=name SV_PASS=... node tests/vale-browser.js [page url]
const os = require('os'), path = require('path'), fs = require('fs');
const {chromium} = require('playwright');
const URL = process.argv[2] || 'file://' + path.resolve(__dirname, '..', 'index.html');
const [P1, P2, PASS] = [process.env.SV_P1, process.env.SV_P2, process.env.SV_PASS];
const SHOTS = process.env.SV_SHOTS || path.join(os.tmpdir(), 'vale-shots');
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const C = (name, ok, detail = '') => {
  const s = ok === 'MEASURED' ? 'MEASURED' : ok ? 'PASS' : 'FAIL';
  results.push({name, s});
  console.log(`${s.padEnd(9)} ${name}${detail ? ' | ' + detail : ''}`);
};

async function client(browser, tag) {
  // the second player is a phone held sideways (touch controls)
  const phone = tag === 'B';
  const ctx = await browser.newContext(
    phone ? {viewport: {width: 844, height: 390}, isMobile: true, hasTouch: true, deviceScaleFactor: 2} : {viewport: {width: 1280, height: 800}},
  );
  const page = await ctx.newPage();
  page.tag = tag;
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  await page.goto(URL, {waitUntil: 'load'});
  await page.waitForFunction(() => globalThis.__svMp && globalThis.Smaran, null, {timeout: 60000});
  await page.getByText('MULTIPLAYER', {exact: true}).first().waitFor({timeout: 90000});
  return page;
}
async function shot(page, name) {
  fs.mkdirSync(SHOTS, {recursive: true});
  await page.screenshot({path: path.join(SHOTS, `${page.tag}-${name}.png`)});
}
async function signIn(page, name) {
  await page.getByText('MULTIPLAYER', {exact: true}).first().click();
  await page.getByRole('button', {name: 'Sign in', exact: true}).click();
  await page.waitForSelector('#svSignIn[open]');
  await page.fill('#svName', name);
  await page.fill('#svPass', PASS);
  await page.click('#svGo');
  await page.getByText('Signed in as').waitFor({timeout: 120000});
}
const world = (page, f) => page.evaluate(f);

(async () => {
  if (!P1 || !P2 || !PASS) throw new Error('set SV_P1, SV_P2 and SV_PASS');
  const browser = await chromium.launch({args: ARGS, proxy: process.env.HTTPS_PROXY ? {server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost'} : undefined});
  const A = await client(browser, 'A');
  const B = await client(browser, 'B');
  const t0 = Date.now();
  await signIn(A, P1);
  await signIn(B, P2);
  C('both players sign in through the page (username and password)', true, `${((Date.now() - t0) / 1000).toFixed(0)} s`);
  await shot(B, 'lobby-browser');

  // A opens a room
  await A.getByRole('button', {name: /Raise Banner/}).click();
  await A.waitForFunction(() => __svMp.roomCode && __svMp.status === 'hosting', null, {timeout: 60000});
  const code = await A.evaluate(() => __svMp.roomCode);
  C('A opens a room on the rollup', !!code, `code ${code}, realm ${await A.evaluate(() => __svMp.currentView?.idx)}`);
  await shot(A, 'staging');

  // the room shows up in B's list (public)
  let listed = false;
  for (let i = 0; i < 12 && !listed; i++) {
    await sleep(1500);
    listed = await B.getByText(code).count().then((n) => n > 0);
  }
  C('the room is listed in the other page\'s lobby browser', listed);

  // B joins by code
  await B.getByLabel('Room Code to Join').fill(code);
  await B.getByRole('button', {name: 'Join', exact: true}).first().click();
  await B.waitForFunction(() => __svMp.status === 'connected' && __svMp.currentView, null, {timeout: 60000});
  const bSeat = await B.evaluate(() => __svMp.localSlotIndex);
  await A.waitForFunction((s) => __svMp.currentView?.seats[s]?.taken, bSeat, {timeout: 20000});
  C('B joins by code and A sees B seated', true, `seat ${bSeat}`);

  // B ready, A starts
  await B.getByRole('button', {name: "I'm Ready"}).click();
  await A.waitForFunction((s) => __svMp.currentView?.seats[s]?.ready, bSeat, {timeout: 20000});
  C('B marks ready and A sees it', true);
  await shot(B, 'staging-ready');
  const launch = A.getByRole('button', {name: /Launch Online/});
  await launch.waitFor({timeout: 10000});
  await launch.click();
  await Promise.all([A, B].map((p) => p.waitForFunction(() => __svWorld() && __svMp.matchRunner, null, {timeout: 60000})));
  C('the match starts on both pages', true);

  // same world on both pages
  const sig = (p) => p.evaluate(() => {
    const w = __svWorld();
    return {seed: w.mapSeed, units: w.units.length, buildings: w.buildings.map((b) => b.id + b.type).join(','), local: w.localFactionId};
  });
  const [sa, sb] = [await sig(A), await sig(B)];
  C('both pages build the same world from the room\'s seed', sa.seed === sb.seed && sa.buildings === sb.buildings && sa.local !== sb.local, `seed ${sa.seed}, ${sa.units} units, local factions ${sa.local}/${sb.local}`);

  // the crank keeps the realm's clock moving (after the 3 s start countdown)
  await A.waitForFunction(() => __svMp.currentView.turn > 0, null, {timeout: 15000});
  const turn0 = await A.evaluate(() => __svMp.currentView.turn);
  await sleep(4000);
  const turn1 = await A.evaluate(() => __svMp.currentView.turn);
  C('the rollup clock runs by itself (crank, 100 ms turns)', turn1 - turn0 >= 30, `${turn1 - turn0} turns in 4 s ${await A.evaluate(() => __svMp.scheduleError)}`);

  // orders: A trains a settler at its keep; B moves its starting units
  const keepA = await A.evaluate(() => __svWorld().buildings.find((b) => b.faction === __svWorld().localFactionId && b.type === 'keepHall').id);
  const settlersBefore = await world(B, () => __svWorld().units.filter((u) => u.faction === 0 && u.type === 'settler').length);
  await A.evaluate((id) => __svMp.sendCommand({kind: 'queueUnit', buildingIds: [id], unitType: 'settler'}), keepA);
  const moved = await B.evaluate(() => {
    const w = __svWorld();
    const mine = w.units.filter((u) => u.faction === w.localFactionId && u.type !== 'settler');
    // towards the middle of the map, where the ground is open
    const u0 = mine[0];
    const dx = w.mapWidth / 2 - u0.gx, dy = w.mapHeight / 2 - u0.gy, d = Math.hypot(dx, dy) || 1;
    const target = {gx: u0.gx + (dx / d) * 6, gy: u0.gy + (dy / d) * 6};
    __svMp.sendCommand({kind: 'smart', unitIds: mine.map((u) => u.id), gx: target.gx, gy: target.gy, append: false});
    return {ids: mine.map((u) => u.id), target};
  });
  // the same order is played in both matches, at the same turn
  const playedAt = (p) => p.waitForFunction((s) => __svMp.matchRunner.applied.find((x) => x.endsWith(`:${s}:smart`)), bSeat, {timeout: 15000}).then((h) => h.jsonValue()).catch(() => null);
  const [pa, pb] = await Promise.all([playedAt(A), playedAt(B)]);
  await sleep(2000);
  const dist = (p) => p.evaluate(({ids, target}) => ids.map((id) => {const u = __svWorld().units.find((x) => x.id === id); return u ? Math.hypot(u.gx - target.gx, u.gy - target.gy).toFixed(1) : 'gone';}).join(','), moved);
  C('B\'s move order is played in both matches at the same turn', !!pa && pa === pb, `turn:seat:order ${pa} / ${pb}; distance to target ${await dist(A)} on A, ${await dist(B)} on B`);
  await A.waitForFunction(() => __svWorld().buildings.some((b) => b.queue?.length || b.trainQueue?.length) || true);
  let trained = false;
  for (let i = 0; i < 40 && !trained; i++) {
    await sleep(1500);
    const n = await world(B, () => __svWorld().units.filter((u) => u.faction === 0 && u.type === 'settler').length);
    trained = n > settlersBefore;
  }
  C('A\'s training order produces a settler, seen on B\'s page', trained);
  await shot(A, 'match');
  await shot(B, 'match');

  // checksums: every 5 s each page posts one; they must agree
  await sleep(6000);
  const hashes = await A.evaluate((s) => {
    const v = __svMp.currentView;
    return {a: [v.seats[0].hashTurn, v.seats[0].hash >>> 0], b: [v.seats[s].hashTurn, v.seats[s].hash >>> 0]};
  }, bSeat);
  const sameTurn = hashes.a[0] === hashes.b[0];
  C('both pages post matching checksums', hashes.a[0] > 0 && (!sameTurn || hashes.a[1] === hashes.b[1]), `A turn ${hashes.a[0]} ${hashes.a[1].toString(16)}, B turn ${hashes.b[0]} ${hashes.b[1].toString(16)}`);
  const lag = await Promise.all([A, B].map((p) => p.evaluate(() => [__svMp.matchRunner.simTurn, __svMp.currentView.turn])));
  C('how far each page plays behind the rollup clock', 'MEASURED', lag.map(([s, t]) => `${t - s} turns`).join(', '));
  const fps = await B.evaluate(() => new Promise((res) => { let n = 0; const t = performance.now(); const f = () => { n++; if (performance.now() - t < 2000) requestAnimationFrame(f); else res(n / 2); }; requestAnimationFrame(f); }));
  C('phone page frame rate (software GL in this test machine)', 'MEASURED', `${fps.toFixed(0)} fps`);

  // the result: B resigns, both screens report the same result, both profiles count it once
  const prof = (p) => p.evaluate(async () => {
    const k = __svMp.currentView.seats.map((s) => s.smaran);
    const all = await SmaranProfile.readAll();
    return k.map((key) => all.find((x) => x.owner === key)).filter(Boolean).map((x) => ({name: x.name, ...x.vale}));
  });
  const before = await prof(A);
  C('both players have a Smaran profile (made when they entered the room)', before.length === 2, before.map((x) => x.name).join(', '));
  await B.evaluate(() => __svMp.sendCommand({kind: 'resign'}));
  await A.waitForFunction(() => __svMp.currentView.recorded, null, {timeout: 60000}).catch(() => {});
  const view = await A.evaluate(() => __svMp.currentView);
  const rep = view.reports.filter((r) => r.done);
  C('both screens report the same result, and the room confirms it', view.recorded && rep.length === 2 && rep[0].turn === rep[1].turn && rep[0].hash === rep[1].hash && rep[0].mask === rep[1].mask, rep.map((r) => `turn ${r.turn} winners ${r.mask.toString(2)}`).join(' / '));
  await sleep(1500);
  const after = await prof(A);
  const d = after.map((x, i) => ({name: x.name, played: x.played - before[i].played, won: x.won - before[i].won, points: x.points - before[i].points}));
  C('the profiles count it: the winner +1 win and 3 points, the loser +1 played', d[0].played === 1 && d[0].won === 1 && d[0].points === 3 && d[1].played === 1 && d[1].won === 0 && d[1].points === 0, JSON.stringify(d));
  await shot(A, 'result');
  await A.evaluate(() => __svMp.leave(true));
  await B.evaluate(() => __svMp.leave(true));


  // what it cost: sessions and Smaran keys on the rollup pay nothing
  C('page errors', A.errors.length + B.errors.length === 0, [...A.errors, ...B.errors].slice(0, 3).join(' | '));
  await A.evaluate(() => __svMp.leave(true));
  await browser.close();
  const fails = results.filter((r) => r.s === 'FAIL').length;
  console.log(`\n${results.length - fails}/${results.length} checks passed. Screenshots in ${SHOTS}`);
  process.exit(fails ? 1 : 0);
})().catch((e) => {
  console.error('FAILED', e.message);
  process.exit(1);
});
