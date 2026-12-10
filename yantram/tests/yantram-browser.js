'use strict';
// Yantram in real browsers, opened from disk (file://): two Smaran players play Blockchain rooms on MagicBlock's
// devnet rollup. Covers sign-in in the page's own dialog (no extra window, no approval taps), Create, the creator changing mode and map in the lobby
// (Configure on chain), the room in the list, Join by code, loadouts, Ready, the countdown, the match ticking on the
// rollup by itself (crank), controls reaching the chain, the strike drone, what each page draws, a pilot leaving
// mid-match (the AI takes the mech), the match finishing on chain with the arena's own result numbers, a co-op room
// (two pilots on blue against red), and 0 SOL. Smaran profiles: signing in makes one, and the finished match counts
// once for both pilots, with 3 points for the winner; the pilot who left counts it as a loss.
// Credentials of two existing Devnet test players may come from the environment; without them the test creates two new
// players in the page's dialog with a random password held only in memory. Nothing is written anywhere.
// usage: [YT_P1=name YT_P2=name YT_PASS=...] node yantram-browser.js [page url]
const os = require('os'), path = require('path'), fs = require('fs');
const { chromium } = require('playwright');
const URL = process.argv[2] || 'file://' + path.resolve(__dirname, '..', 'index.html');
const crypto = require('crypto');
const GIVEN = !!(process.env.YT_P1 && process.env.YT_P2 && process.env.YT_PASS);
const tag6 = () => crypto.randomBytes(3).toString('hex');
const [P1, P2, PASS] = GIVEN ? [process.env.YT_P1, process.env.YT_P2, process.env.YT_PASS]
  : ['st_' + tag6(), 'st_' + tag6(), crypto.randomBytes(18).toString('base64url') + '#Q7'];
const created = new Set();
const ER = 'https://devnet-as.magicblock.app', DEVNET = 'https://api.devnet.solana.com';
const SHOTS = process.env.YT_SHOTS || path.join(os.tmpdir(), 'yantram-shots');
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const C = (name, ok, detail = '') => { const s = ok === 'MEASURED' ? 'MEASURED' : ok ? 'PASS' : 'FAIL'; results.push({ name, s }); console.log(`${s.padEnd(9)} ${name}${detail ? ' | ' + detail : ''}`); };
async function rpc(url, method, params) { const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }); return (await r.json()).result; }

async function client(browser, tag) {
  // YT_PHONE=1 (or portrait) makes the second player a phone held sideways (or upright) (touch controls), to see the match on a small screen
  const phone = process.env.YT_PHONE && tag === 'B';
  const ctx = await browser.newContext(phone ? { viewport: process.env.YT_PHONE === 'portrait' ? { width: 390, height: 844 } : { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  page.tag = tag; page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => globalThis.YT_NET && globalThis.YantramChain, null, { timeout: 60000 });
  return page;
}
async function signIn(page, name) {
  await page.click('#ytHome [data-act=online]'); // the start menu's PLAY ONLINE (menu.js), then Sign in on its account strip
  await page.click('#ytHome .acct [data-act=signin]', { timeout: 20000 });
  await page.waitForSelector('#ytSmaran[open]');
  const create = !GIVEN && !created.has(name);
  if (create) await page.click('#ytTabNew');
  await page.fill('#ytName', name); await page.fill('#ytPass', PASS);
  if (create) await page.fill('#ytConfirm', PASS);
  await page.click('#ytGo');
  if (create) created.add(name);
  await page.waitForFunction(() => YantramChain.player, null, { timeout: 240000 });
}
// the loadout is changed in the Hangar, opened from the room's loadout line (menu.js)
async function pickInRoom(p, slot, id) {
  await p.click('#ytRoomLo button');
  await p.click(`#ytHome [data-act=hslot][data-v=${slot}]`);
  await p.click(`#ytHome [data-act=pick][data-v=${id}]`);
  const label = await p.innerText('#ytHome .use');
  if (/^USE THIS/.test(label)) await p.click('#ytHome [data-act=use]');
  const ok = /^(USE THIS|IN USE)/.test(label);
  await p.click('#ytHome [data-act=hback]');
  return ok;
}
const st = page => page.evaluate(() => { const s = YantramChain.state; return { idx: s.idx, faction: s.faction, role: YT_NET.role, conn: YT_NET.connState, phase: s.w?.phase, tick: s.w?.tick, matchMs: s.w?.matchMs }; });
const text = page => page.evaluate(() => document.body.innerText);

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch({ args: ARGS });
  const a = await client(browser, 'A'), b = await client(browser, 'B');
  let t0 = Date.now();
  await signIn(a, P1); await signIn(b, P2);
  C('both players sign in in the page, no extra window' + (GIVEN ? '' : ' (two new players created there)'), true, `${((Date.now() - t0) / 1000).toFixed(1)} s`);
  C('no other window opened for sign-in', a.context().pages().length === 1 && b.context().pages().length === 1);
  C('callsign becomes the username', (await a.evaluate(() => globalThis.YT_CALLSIGN)) === P1.toUpperCase().slice(0, 15));
  const keyA = await a.evaluate(() => YantramChain.player.publicKey), keyB = await b.evaluate(() => YantramChain.player.publicKey);
  const solBefore = await Promise.all([keyA, keyB].map(k => rpc(DEVNET, 'getBalance', [k]).then(r => r?.value ?? 0)));
  // signing in makes each pilot's Smaran profile (if there was none); note their Yantram counts before the match
  // a brand-new profile can be missing from a read for some seconds (the rollup endpoint answers from more than one
  // node), so read again for up to 30 s before calling it missing
  const yantramOf = (page, k) => page.evaluate(async k => {
    for (let i = 0; ; i++) { const p = await SmaranProfile.find(k); if (p || i === 29) return p && p.yantram; await new Promise(r => setTimeout(r, 1000)); }
  }, k);
  const hasProfiles = await a.waitForFunction(async ks => { for (const k of ks) if (!await SmaranProfile.find(k)) return false; return true; }, [keyA, keyB], { timeout: 60000, polling: 2000 }).then(() => true, () => false);
  C('signing in makes each pilot\'s Smaran profile', hasProfiles);
  const before = { a: await yantramOf(a, keyA), b: await yantramOf(a, keyB) };

  // A creates a Blockchain room, then switches it to 1v1 on Canals in the lobby
  t0 = Date.now();
  await a.click('#ytHome [data-act=create]');
  await a.waitForFunction(() => YantramChain.state.idx !== null && YantramChain.state.w, null, { timeout: 60000 });
  const sa = await st(a);
  C('Create opens an arena on the rollup', sa.idx !== null && sa.faction === 0 && sa.role === 'guest', `arena ${sa.idx}, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  const code = await a.evaluate(() => YantramChain.state.w.code);
  await a.waitForSelector('button:has-text("1v1 VERSUS"):not([disabled])', { timeout: 20000 });
  await a.click('button:has-text("1v1 VERSUS")');
  await a.click('button.truncate:has-text("CANALS")');
  const conf = await a.waitForFunction(() => YantramChain.state.w.mode === 0 && YantramChain.state.w.map === 1, null, { timeout: 20000 }).then(() => true, () => false);
  C('the creator changes mode and map in the lobby (on chain)', conf);
  // A picks the strike drone special in the Hangar, from the room
  C('the room opens the Hangar and the drone can be picked', await pickInRoom(a, 'special', 'drone'));
  const drone = await a.waitForFunction(() => YantramChain.state.w.seats[0].loadout[2] === 2, null, { timeout: 20000 }).then(() => true, () => false);
  C('loadout change reaches the chain (strike drone)', drone);
  await a.screenshot({ path: path.join(SHOTS, '1-created.png') });

  // B sees it as an open room (what Quick match joins) and joins by code
  await b.waitForFunction(async c => (await YantramChain.openRooms()).includes(c), code, { timeout: 20000, polling: 1500 }).then(() => C('the room is open to Quick match', true, code), () => C('the room is open to Quick match', false));
  await b.fill('#ytCode', code);
  t0 = Date.now();
  await b.click('#ytHome form.code button');
  await b.waitForFunction(() => YantramChain.state.idx !== null && YantramChain.state.w, null, { timeout: 60000 })
    .catch(async e => { await b.screenshot({ path: path.join(SHOTS, 'join-fail.png') }); console.log('join failed:', await b.evaluate(() => [document.querySelector('#ytOnErr')?.textContent, document.querySelector('#ytOnMsg')?.textContent, YT_NET.connState, YT_MENU.screen])); throw e; });
  const sb = await st(b);
  C('Join by code takes the red seat', sb.idx === sa.idx && sb.faction === 1, `${((Date.now() - t0) / 1000).toFixed(1)} s`);
  await a.waitForFunction(() => YantramChain.state.w.seats[1].seated, null, { timeout: 15000 }).then(() => C('host page sees the second pilot', true), () => C('host page sees the second pilot', false));
  await b.screenshot({ path: path.join(SHOTS, '2-joined.png') });

  // both ready
  for (const p of [a, b]) await p.click('button:has-text("MARK READY")');
  await a.waitForFunction(() => YantramChain.state.w.phase >= 2, null, { timeout: 30000 }).then(() => C('both ready starts the countdown on chain', true), () => C('both ready starts the countdown on chain', false));
  await Promise.all([a, b].map(p => p.waitForFunction(() => YantramChain.state.sentStart, null, { timeout: 30000 })));
  C('both pages enter the match', true);
  await sleep(3000);
  const k0 = await st(a); const tt = Date.now(); await sleep(5000); const k1 = await st(a);
  const tps = (k1.tick - k0.tick) / ((Date.now() - tt) / 1000);
  C('the arena ticks by itself (MagicBlock crank)', tps > 12, `${tps.toFixed(1)} ticks/s, match clock ${((k1.matchMs - k0.matchMs) / 1000).toFixed(1)} s in 5 s`);
  await a.screenshot({ path: path.join(SHOTS, '3-blue.png') }); await b.screenshot({ path: path.join(SHOTS, '3-red.png') });
  const hud = await text(b);
  C('the red page draws the match HUD', /ARMOR/.test(hud), (hud.match(/BLU \d+\s*\|\s*RED \d+/) || [''])[0]);
  // who is in the fight: both pilots by name, each page marks itself YOU
  const ros = p => p.evaluate(() => { const el = document.getElementById('ytRoster'); return el && el.style.display !== 'none' ? el.innerText.replace(/\s+/g, ' ').trim() : ''; });
  const ra = await ros(a), rb = await ros(b);
  C('the roster lists both pilots, each page marks itself', ra.includes(P1.toUpperCase()) && ra.includes(P2.toUpperCase()) && /YOU/.test(ra) && /YOU/.test(rb) && !/BOT/.test(ra), `blue sees: ${ra}`);
  // the cockpit view in an online match: Y cycles chase, high, top-down, cockpit
  for (let i = 0; i < 3; i++) { await a.keyboard.down('KeyY'); await sleep(700); await a.keyboard.up('KeyY'); await sleep(700); } // held: controls are read once per frame
  await sleep(1000);
  const cam = await a.evaluate(() => ({ label: [...document.querySelectorAll('button')].map(x => x.innerText).find(x => /^CAM/.test(x)) || '', fps: performance.now() - (globalThis.YT_FPS_T || 0) < 500 }));
  C('the cockpit view works online', /FPS/.test(cam.label) && cam.fps, cam.label.replace(/\s+/g, ' '));
  await a.screenshot({ path: path.join(SHOTS, '3b-cockpit.png') });
  await a.keyboard.down('KeyY'); await sleep(700); await a.keyboard.up('KeyY');

  // controls reach the chain: B drives forward, A fires
  const pos = () => b.evaluate(() => { const m = YantramChain.state.w.mechs[1]; return { x: m.x, z: m.z }; });
  const p0 = await pos();
  const tk = Date.now();
  await b.keyboard.down('KeyW');
  let moved = null;
  while (Date.now() - tk < 8000) { const p = await pos(); if (Math.hypot(p.x - p0.x, p.z - p0.z) > 64) { moved = Date.now() - tk; break; } await sleep(30); }
  await sleep(2500); await b.keyboard.up('KeyW');
  const p1 = await pos();
  C('red pilot drives on chain', moved !== null, `moved ${(Math.hypot(p1.x - p0.x, p1.z - p0.z) / 64).toFixed(1)} m`);
  if (moved !== null) C('key press to on-chain movement', 'MEASURED', `${moved} ms (seen by the page)`);
  // how fast this machine draws the game (it renders 3D in software here, so it is slow)
  const fps = await b.evaluate(() => new Promise(res => { let k = 0; const t0 = performance.now(); const f = () => { k++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else res(k / ((performance.now() - t0) / 1000)); }; requestAnimationFrame(f); }));
  C('frames per second on this test machine', 'MEASURED', fps.toFixed(1) + ' fps (software rendering; controls are read once per frame)');
  await a.keyboard.down('Space');
  const heat = await a.waitForFunction(() => YantramChain.state.w.mechs[0].heat > 0 || YantramChain.state.w.mechs[0].firing, null, { timeout: 12000, polling: 100 }).then(() => true, () => false);
  await sleep(1000); await a.keyboard.up('Space');
  C('blue pilot fires on chain (gun heat rises)', heat);
  await a.screenshot({ path: path.join(SHOTS, '4-fire.png') });

  // the strike drone: press C, a drone appears on chain and on both pages
  await a.keyboard.down('KeyC'); await sleep(700); await a.keyboard.up('KeyC');
  const dr = await a.waitForFunction(() => YantramChain.state.w.drones.length > 0, null, { timeout: 10000 }).then(() => true, () => false);
  C('the strike drone launches on chain', dr);
  if (dr) {
    await sleep(3000);
    const fired = await a.evaluate(() => YantramChain.state.w.stats[0].shots);
    C('the drone stays up and the stats count shots', fired > 0, `${fired} shots by blue so far`);
  }
  await a.screenshot({ path: path.join(SHOTS, '4b-drone.png') });

  // B leaves: the AI takes red and the match goes on to its end
  await b.evaluate(() => YT_NET.leaveRoom());
  await a.waitForFunction(() => !YantramChain.state.w.seats[1].seated, null, { timeout: 15000 }).then(() => C('a pilot can leave mid-match', true), () => C('a pilot can leave mid-match', false));
  const aiOn = await a.evaluate(() => YantramChain.state.w.mechs[1].ai);
  await sleep(1500);
  const rl = await ros(a);
  C('a mech the AI took over shows as BOT', /BOT/.test(rl) && !rl.includes(P2.toUpperCase()), rl);
  await a.screenshot({ path: path.join(SHOTS, '4c-bot.png') });
  C('the AI takes the mech that was left', aiOn === 1);
  t0 = Date.now();
  await a.evaluate(() => { window.__end = null; YT_NET.onMessage((p, m) => { if (m.type === 'match_end') window.__end = m; }); });
  const ended = await a.waitForFunction(() => YantramChain.state.endDone, null, { timeout: 420000, polling: 1000 }).then(() => true, () => false);
  const w = await a.evaluate(() => ({ phase: YantramChain.state.w.phase, winner: YantramChain.state.w.winner, ms: YantramChain.state.w.matchMs, f: YantramChain.state.w.factions.map(x => x.coreAlive) }));
  C('the match finishes on chain', ended && w.phase >= 4, `winner ${['blue', 'red', 'amber', 'violet'][w.winner]}, ${(w.ms / 1000).toFixed(0)} s of match time`);
  const sent = await a.evaluate(() => window.__end && { earned: window.__end.stats.bluePointsEarned, score: window.__end.finalScore, nan: Object.values(window.__end.stats).some(v => typeof v === 'number' && !isFinite(v)) });
  C('the page gets the arena\'s result numbers', !!sent && !sent.nan, JSON.stringify(sent));
  // the result screen counts its numbers up (an animation): wait for it
  await a.waitForFunction(e => /Points Earned \/ Spent\s*(\d+)/.test(document.body.innerText) && Number(document.body.innerText.match(/Points Earned \/ Spent\s*(\d+)/)[1]) === e, sent?.earned, { timeout: 30000 }).catch(() => {});
  await a.screenshot({ path: path.join(SHOTS, '5-end.png') });
  const endTxt = await text(a);
  C('the result screen shows', /VICTORY|DEFEAT|DESTROYED|WINS|MISSION/i.test(endTxt), (endTxt.match(/VICTORY|DEFEAT|MISSION [A-Z]+/i) || [''])[0]);
  const earned = await a.evaluate(() => YantramChain.state.w.factions[0].earned);
  const row = (endTxt.match(/Points Earned \/ Spent\s*(\d+) \/ (\d+)/) || []);
  C('the result screen shows the arena\'s numbers', !/NaN/.test(endTxt) && Number(row[1]) === earned, `points earned ${row[1]} (arena says ${earned})`);

  // the result reaches both profiles: the pilot who left (B) counts it as a loss, even if the AI won red's match;
  // a win gives 3 points; it counts once
  const won = w.winner === 0 ? 'a' : null;
  const counted = await a.waitForFunction(async ([ka, kb, pa, pb]) => {
    const [x, y] = await Promise.all([SmaranProfile.find(ka), SmaranProfile.find(kb)]);
    return x && y && x.yantram.played === pa + 1 && y.yantram.played === pb + 1;
  }, [keyA, keyB, before.a.played, before.b.played], { timeout: 60000, polling: 2000 }).then(() => true, () => false);
  const after = { a: await yantramOf(a, keyA), b: await yantramOf(a, keyB) };
  C('the match counts on both profiles, the pilot who left included', counted, `played ${before.a.played}->${after.a.played} and ${before.b.played}->${after.b.played}`);
  const winsOk = ['a', 'b'].every(x => after[x].won - before[x].won === (won === x ? 1 : 0) && after[x].points - before[x].points === (won === x ? 3 : 0));
  C('a win gives 3 points; leaving is a loss even if the AI wins', winsOk, `winner ${w.winner === 0 ? 'blue (' + P1 + ')' : 'red (the AI, for ' + P2 + ' who left)'}: points ${before.a.points}->${after.a.points} and ${before.b.points}->${after.b.points}`);
  C('not counted as solo (pilots on two sides)', after.a.soloPlayed === before.a.soloPlayed && after.b.soloPlayed === before.b.soloPlayed);
  // sending the result again (as every page does) changes nothing
  await a.evaluate(() => YantramChain.recordAgain()).catch(() => {});
  await sleep(4000);
  const again = { a: await yantramOf(a, keyA), b: await yantramOf(a, keyB) };
  C('sending the result again counts nothing twice', again.a.played === after.a.played && again.b.played === after.b.played && again.a.points === after.a.points);

  // co-op: A opens a co-op room, B joins as the blue wingman, both against red
  await a.evaluate(() => YT_NET.leaveRoom());
  for (const p of [a, b]) { await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => globalThis.YT_NET && globalThis.YantramChain, null, { timeout: 60000 }); }
  await signIn(a, P1); await signIn(b, P2);
  await a.click('#ytHome [data-act=create]');
  await a.waitForFunction(() => YantramChain.state.idx !== null && YantramChain.state.w && YantramChain.state.w.phase === 1, null, { timeout: 60000 });
  await a.click('button:has-text("CO-OP SQUAD")');
  const coop = await a.waitForFunction(() => YantramChain.state.w.mode === 2, null, { timeout: 20000 }).then(() => true, () => false);
  C('co-op room on chain', coop);
  const code2 = await a.evaluate(() => YantramChain.state.w.code);
  await b.waitForSelector('#ytCode', { timeout: 20000 });
  await b.fill('#ytCode', code2);
  await b.click('#ytHome form.code button');
  await b.waitForFunction(() => YantramChain.state.idx !== null && YantramChain.state.w, null, { timeout: 60000 });
  C('the second pilot joins as the blue wingman (seat 2)', (await st(b)).faction === 2);
  for (const p of [a, b]) await p.click('button:has-text("MARK READY")');
  await Promise.all([a, b].map(p => p.waitForFunction(() => YantramChain.state.sentStart, null, { timeout: 40000 })));
  await sleep(5000);
  const cw = await a.evaluate(() => { const w = YantramChain.state.w; return { d: Math.hypot(w.mechs[2].x - w.mechs[0].x, w.mechs[2].z - w.mechs[0].z) / 64, red: w.mechs[1].alive, ai: w.mechs[1].ai, amber: w.factions[2].coreAlive }; });
  C('co-op: the wingman starts at the blue base and red is the AI enemy', cw.d < 40 && cw.red === 1 && cw.ai === 1 && cw.amber === 0, `wingman ${cw.d.toFixed(0)} m from blue`);
  await b.screenshot({ path: path.join(SHOTS, '6-coop-wingman.png') });
  for (const p of [a, b]) await p.evaluate(() => YT_NET.leaveRoom());
  await sleep(3000);
  const freed = await a.evaluate(async i => (await YantramChain.readOne(i)).phase, (await a.evaluate(() => 0)) + 0).catch(() => null);
  void freed;

  const solAfter = await Promise.all([keyA, keyB].map(k => rpc(DEVNET, 'getBalance', [k]).then(r => r?.value ?? 0)));
  C('players spent 0 SOL', solBefore.every((v, i) => v === solAfter[i]), `${solAfter.join(', ')} lamports`);
  for (const p of [a, b]) C(`no page errors (${p.tag})`, !p.errors.length, p.errors.slice(0, 3).join(' / '));
  await browser.close();
  const fails = results.filter(r => r.s === 'FAIL').length;
  console.log(`\n${results.length - fails} of ${results.length} passed. Screenshots: ${SHOTS}`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
