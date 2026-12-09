'use strict';
// A won mech in a real online match on MagicBlock's devnet rollup, end to end, with nothing faked:
//   1. two new pilots play four 1v1 rooms; the second pilot stays idle (a loss for them), and the
//      first pilot's page drives its mech to the red core and takes it (a script sends the controls, as a player
//      would). Each win against a pilot is 2 win points in the first pilot's Smaran profile, written by the Yantram
//      program from the arena itself.
//   2. With 8 points the first pilot claims Titan and the Tesla gun in the real armory (programs/armory).
//   3. A fifth room with both: the Yantram program accepts the seat, the arena holds the chassis and the gun, the mech
//      starts with Titan's armor (50,050, the standard 38,500 plus 30%), and its Tesla bolts arc on chain.
// The pilots' passwords live only in memory. usage: node won-item-online.js [page url]
const os = require('os'), path = require('path'), fs = require('fs'), crypto = require('crypto');
const { chromium } = require('playwright');
const URL = process.argv[2] || 'file://' + path.resolve(__dirname, '..', 'index.html');
const SHOTS = process.env.YT_SHOTS || path.join(os.tmpdir(), 'yantram-shots');
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const tag6 = () => crypto.randomBytes(3).toString('hex');
const [P1, P2, PASS] = ['wi_' + tag6(), 'wi_' + tag6(), crypto.randomBytes(18).toString('base64url') + '#Q7'];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const C = (name, ok, detail = '') => { results.push(ok); console.log(`${(ok ? 'PASS' : 'FAIL').padEnd(6)} ${name}${detail ? ' | ' + detail : ''}`); };
const created = new Set();

async function open(browser, tag) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await ctx.newPage(); p.tag = tag; p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  await p.addInitScript(() => localStorage.setItem('yt-menu-v1', '1'));
  await p.goto(URL, { waitUntil: 'load' });
  await p.waitForFunction(() => globalThis.YT_NET && globalThis.YantramChain && globalThis.YT_ARMORY, null, { timeout: 60000 });
  return p;
}
async function signIn(p, name) {
  await p.click('#ytHome [data-act=online]');
  await p.waitForSelector('.yt-bar button', { timeout: 20000 });
  await p.click('.yt-bar button');
  await p.waitForSelector('#ytSmaran[open]');
  const create = !created.has(name);
  if (create) await p.click('#ytTabNew');
  await p.fill('#ytName', name); await p.fill('#ytPass', PASS);
  if (create) await p.fill('#ytConfirm', PASS);
  await p.click('#ytGo');
  created.add(name);
  await p.waitForFunction(() => YantramChain.player, null, { timeout: 240000 });
}
const yantramOf = (p, k) => p.evaluate(async k => {
  for (let i = 0; ; i++) { const x = await SmaranProfile.find(k); if (x || i === 29) return x && x.yantram; await new Promise(r => setTimeout(r, 1000)); }
}, k);

// the first pilot's page drives its mech: out of the blue base by the east gate, across, in by the red base's north
// gate, onto the red core (the route programs/yantram tests with a_pilot_can_take_the_red_core). Top-down controls,
// camera looking north: throttle is north-south, turn east-west. The game's own controls are held back meanwhile.
async function autopilot(p) {
  await p.evaluate(() => {
    const W = solanaWeb3, conn = new W.Connection('https://devnet-as.magicblock.app', 'confirmed');
    const net = YT_NET, send0 = net.sendToHost.bind(net);
    net.sendToHost = msg => (msg && msg.type === 'input' ? true : send0(msg));
    const M = 64, route = [[-130, 196], [60, 60], [196, -120], [196, -165], [206, -206]].map(([x, z]) => [x * M, z * M]);
    // the rules of a_pilot_can_take_the_red_core in programs/yantram/src/tests.rs, which tests them with a late view
    const st = { wp: 0, seq: 0, n: 0, last: [0, 0], lastAt: 0, dodgeTo: 0, dir: 1, toggled: -1e9, bh: null, bhAt: 0, sent: 0 };
    globalThis.__auto = st;
    st.timer = setInterval(async () => {
      const S = YantramChain.state, w = S.w;
      if (!w || w.phase !== 3 || S.idx === null) return;
      const m = w.mechs[S.faction], now = w.matchMs;
      if (!st.logAt || Date.now() - st.logAt > 3000) { st.logAt = Date.now(); (st.log = st.log || []).push([Math.round(now / 1000), Math.round(m.x / M), Math.round(m.z / M), m.mode, m.alive, st.wp]); }
      if (!m.alive) st.wp = 0;
      const last = st.wp + 1 === route.length;
      // carry the last seen velocity 1.5 s on (the view and the controls are both late), except on the final approach
      const x = last ? m.x : m.x + m.vx * 1.5, z = last ? m.z : m.z + m.vz * 1.5;
      const [gx, gz] = route[st.wp];
      const dx = gx - x, dz = gz - z, l = Math.hypot(dx, dz) || 1;
      if (l < 14 * M && !last) st.wp++;
      const final = last && l < 15 * M;
      if (Math.hypot(m.x - st.last[0], m.z - st.last[1]) > 4 * M) { st.last = [m.x, m.z]; st.lastAt = now; }
      if (now - st.lastAt > 3000 && !final) { st.dodgeTo = now + 1200; st.dir = -st.dir; st.last = [m.x, m.z]; st.lastAt = now; }
      let ux = dx / l, uz = dz / l;
      if (now < st.dodgeTo && !final) { const px = -uz * st.dir, pz = ux * st.dir; ux = px * 0.8 + ux * 0.2; uz = pz * 0.8 + uz * 0.2; }
      const k = last ? (l < 3 * M ? 0 : Math.min(1, Math.max(0.12, l / (60 * M)))) : Math.min(1, Math.max(0.35, l / (30 * M)));
      // walking only: hover is fast enough that a late view carries the mech past its turns
      if (m.alive && m.mode === 1 && now - st.toggled > 6000) { st.seq = (st.seq + 1) & 255; st.toggled = now; }
      uz *= k; ux *= k;
      const b = new Uint8Array(20);
      const s8 = v => Math.max(-100, Math.min(100, Math.round(v))) & 255;
      b[0] = s8(uz * 100); b[1] = s8(ux * 100); b[3] = 1; b[7] = 100; b[8] = st.seq; b[17] = 255; b[19] = st.n = (st.n + 1) & 255;
      const data = Uint8Array.of(5, S.idx, S.epoch & 255, S.epoch >>> 8 & 255, S.epoch >>> 16 & 255, S.epoch >>> 24 & 255, S.faction, ...b);
      try {
        if (!st.bh || Date.now() - st.bhAt > 20000) { st.bh = (await conn.getLatestBlockhash()).blockhash; st.bhAt = Date.now(); }
        const tx = new W.Transaction().add(new W.TransactionInstruction({ programId: new W.PublicKey(YantramChain.program), data,
          keys: [{ pubkey: S.session.publicKey, isSigner: true, isWritable: true }, { pubkey: new W.PublicKey(YantramChain.arenas[S.idx]), isSigner: false, isWritable: true }] }));
        tx.feePayer = S.session.publicKey; tx.recentBlockhash = st.bh; tx.sign(S.session);
        conn.sendRawTransaction(tx.serialize(), { skipPreflight: true }).catch(() => {});
        st.sent++;
      } catch (e) { st.err = e.message; }
    }, 250);
  });
}

async function playRoom(browser, round, chassis, gun) {
  const a = await open(browser, 'A'), b = await open(browser, 'B');
  await signIn(a, P1); await signIn(b, P2);
  if (chassis) {
    await a.evaluate(() => YantramChain.armory.read());
    await a.evaluate(c => YT_ARMORY.setMine(c), chassis);
    C(`round ${round}: ${chassis} is in use`, await a.evaluate(() => YT_ARMORY.mine) === chassis);
  }
  const key = await a.evaluate(() => YantramChain.player.publicKey);
  const wonBefore = (await yantramOf(a, key)).won;
  await a.click('button:visible:has-text("CREATE")');
  await a.waitForFunction(() => YantramChain.state.idx !== null && YantramChain.state.w, null, { timeout: 90000 });
  const code = await a.evaluate(() => YantramChain.state.w.code);
  await a.waitForSelector('button:has-text("1v1 VERSUS"):not([disabled])', { timeout: 20000 });
  await a.click('button:has-text("1v1 VERSUS")');
  await a.click('button.truncate:has-text("IRONWORKS")');
  await a.waitForFunction(() => YantramChain.state.w.mode === 0 && YantramChain.state.w.map === 0, null, { timeout: 20000 });
  if (gun) {
    // the lobby's own weapon picker, which offers won guns to their owner; the choice goes to the arena with Ready
    const PRIM = ['gatling', 'plasma', 'concussion', 'railgun', 'scatter', 'flamethrower', 'tesla'];
    const want = PRIM.indexOf(gun);
    for (let n = 0; n < 8 && !/TESLA/.test(await a.locator('div:has(> span:text-is("PRIMARY"))').last().innerText()); n++) {
      await a.locator('div:has(> span:text-is("PRIMARY"))').last().locator('button:has-text(">")').click(); await sleep(400);
    }
    const shown = /TESLA/.test(await a.locator('div:has(> span:text-is("PRIMARY"))').last().innerText());
    await a.waitForFunction(p => (YantramChain.state.w.seats[0].loadout[0] & 15) === p, want, { timeout: 20000 }).catch(() => {});
    C(`round ${round}: the lobby offers the ${gun} to its owner`, shown);
  }
  await b.click('button:has-text("Refresh")').catch(() => {});
  await b.fill('input[placeholder="CODE"]', code);
  await b.click('button:has-text("JOIN ROOM")');
  await b.waitForFunction(() => YantramChain.state.idx !== null && YantramChain.state.w, null, { timeout: 90000 });
  for (const p of [a, b]) await p.click('button:has-text("MARK READY")');
  await a.waitForFunction(() => YantramChain.state.w.phase === 3, null, { timeout: 60000 });
  const seat = await a.evaluate(() => { const w = YantramChain.state.w; return { lo: w.seats[0].loadout[0], max: w.mechs[0].maxArmor }; });
  if (gun) C(`round ${round}: the lobby's gun reached the arena`, (seat.lo & 15) === 6, `loadout byte ${seat.lo}`);
  // bolts that home in on a foe (kind 3) from blue's side, seen on chain while the match runs (the tesla's arcs)
  await a.evaluate(() => { globalThis.__bolts = 0; globalThis.__boltT = setInterval(() => { const w = YantramChain.state.w; if (w) globalThis.__bolts = Math.max(globalThis.__bolts, w.shots.filter(s => s.faction === 0 && s.kind === 3).length); }, 100); });
  // the second pilot stays in the match and does nothing (a loss for them; with a pilot on red, red sends no squads)
  await autopilot(a);
  const t0 = Date.now();
  if (chassis) { await sleep(6000); await a.screenshot({ path: path.join(SHOTS, `won-${chassis}-in-match.png`) }); }
  const ended = await a.waitForFunction(() => YantramChain.state.w && YantramChain.state.w.phase >= 4, null, { timeout: 480000, polling: 1000 }).then(() => true, () => false);
  const w = await a.evaluate(() => ({ winner: YantramChain.state.w.winner, ms: YantramChain.state.w.matchMs, sent: globalThis.__auto.sent, log: globalThis.__auto.log, err: globalThis.__auto.err, bolts: globalThis.__bolts }));
  if (process.env.YT_DEBUG) console.log(JSON.stringify(w.log), w.err);
  C(`round ${round}: the first pilot takes the red core`, ended && w.winner === 0, `winner ${w.winner}, ${(w.ms / 1000).toFixed(0)} s of match time, ${w.sent} controls sent, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  await a.evaluate(() => { clearInterval(globalThis.__auto.timer); clearInterval(globalThis.__boltT); });
  // the pages send the result to the profiles as the core falls: wait for it to count before closing them
  const counted = await a.waitForFunction(async ([k, n]) => { const x = await SmaranProfile.find(k); return x && x.yantram.won > n; }, [key, wonBefore], { timeout: 120000, polling: 3000 }).then(() => true, () => false);
  C(`round ${round}: the win counts in the first pilot's profile`, counted, `won ${wonBefore} -> ${(await yantramOf(a, key)).won}`);
  await a.screenshot({ path: path.join(SHOTS, `won-round${round}-end.png`) });
  const errs = [...a.errors, ...b.errors];
  await a.context().close(); await b.context().close();
  return { seat, errs, bolts: w.bolts };
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch({ args: ARGS });
  const errs = [];
  for (let round = 1; round <= (process.env.YT_ROUNDS ? +process.env.YT_ROUNDS : 4); round++) errs.push(...(await playRoom(browser, round)).errs);
  if (process.env.YT_ROUNDS) process.exit(0);
  // the wins reach the profile (each page sends Record when the core falls)
  const p = await open(browser, 'C');
  await signIn(p, P1);
  const key = await p.evaluate(() => YantramChain.player.publicKey);
  const counted = await p.waitForFunction(async k => { const x = await SmaranProfile.find(k); return x && x.yantram.won >= 4; }, key, { timeout: 120000, polling: 3000 }).then(() => true, () => false);
  const s = await yantramOf(p, key);
  C('four wins against a pilot in the profile: 8 win points', counted && s.won === 4, JSON.stringify(s));
  const before = await p.evaluate(() => YantramChain.armory.read());
  C('the Hangar sees two items to claim', before.points === 8 && before.unclaimed === 2, JSON.stringify(before));
  for (const id of ['titan', 'tesla']) {
    const r = await p.evaluate(id => YantramChain.armory.claim(id).then(s => ({ ok: true, owned: s.owned }), e => ({ ok: false, msg: e.message })), id);
    C(`claims ${id} in the real armory`, r.ok && r.owned.includes(id), JSON.stringify(r));
  }
  const r3 = await p.evaluate(() => YantramChain.armory.claim('aegis').then(() => ({ ok: true }), e => ({ ok: false, msg: e.message })));
  C('a third claim is refused: 8 points are two items', !r3.ok && /Not enough wins/.test(r3.msg), r3.msg);
  errs.push(...p.errors);
  await p.context().close();
  // a fifth room, with Titan and the Tesla gun
  const third = await playRoom(browser, 5, 'titan', 'tesla');
  errs.push(...third.errs);
  C('the Yantram program accepts the seat with Titan and the Tesla: the arena holds chassis 1, gun 6', third.seat.lo >> 4 === 1 && (third.seat.lo & 15) === 6, `loadout byte ${third.seat.lo}`);
  C('the Tesla\'s bolts and arcs fly on chain', third.bolts >= 1, `up to ${third.bolts} homing bolts at once`);
  C('Titan starts the match with 30% more armor on chain', third.seat.max === 50050, `max armor ${third.seat.max}`);
  C('no page errors', errs.length === 0, errs.join(' | '));
  await browser.close();
  console.log(`\n${results.filter(Boolean).length} of ${results.length} passed. Pilots ${P1} and ${P2}. Pictures: ${SHOTS}`);
  process.exit(results.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
