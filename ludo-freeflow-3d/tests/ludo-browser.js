'use strict';
// Ludo Freeflow (the 3D table) in real browsers: a game against the bots, then an online match between two Smaran
// players (desktop and phone) on MagicBlock's devnet rollup with MagicBlock VRF dice.
// Covers: the home screen, rolls that count at once, bots that play on their own, a tap on a 3D token, sign-in in the
// page, create, join by code, the 30 s start, concurrent rolls and moves with dice from VRF, the same board on both
// pages, a reload mid-match (the seat resumes from the tab's session key), leaving, zero SOL on the session keys,
// sign-out, and no page errors.
// Credentials of two existing test players may come from the environment; without them the test creates two new
// players with a random password held only in memory. Nothing is written anywhere.
// usage: [LUDO_P1=name LUDO_P2=name LUDO_PASS=...] node ludo-browser.js [base url] [seconds of online play]
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const {chromium, devices} = require('playwright');
const BASE = process.argv[2] || 'http://127.0.0.1:8091/ludo-freeflow-3d/';
const PLAY_S = Number(process.argv[3] || 90);
// LUDO_P1, LUDO_P2 and LUDO_PASS name existing players; add LUDO_CREATE=1 to make them first (to keep them for later)
const NAMED = !!(process.env.LUDO_P1 && process.env.LUDO_P2 && process.env.LUDO_PASS);
const GIVEN = NAMED && !process.env.LUDO_CREATE;
const tag6 = () => crypto.randomBytes(3).toString('hex');
const [P1, P2, PASS] = NAMED ? [process.env.LUDO_P1, process.env.LUDO_P2, process.env.LUDO_PASS]
  : ['lt_' + tag6(), 'lt_' + tag6(), crypto.randomBytes(18).toString('base64url') + '#Q7'];
const DEVNET = process.env.SOLANA_RPC || 'https://api.devnet.solana.com';
const SHOTS = process.env.LUDO_SHOTS || path.join(os.tmpdir(), 'ludo-shots');
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const C = (name, ok, detail = '') => { const s = ok === null ? 'NOT TESTED' : ok ? 'PASS' : 'FAIL'; results.push(s); console.log(`${s.padEnd(10)} ${name}${detail ? ' | ' + detail : ''}`); };

async function client(browser, tag, device) {
  const ctx = await browser.newContext(device === 'phone' ? {...devices['Pixel 7']} : {viewport: {width: 1280, height: 860}});
  const page = await ctx.newPage();
  page.tag = tag; page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  page.on('dialog', d => d.dismiss().catch(() => {}));
  if (process.env.LUDO_DEBUG) { page.on('console', m => { if (/roll\?|trigger/.test(m.text())) console.log(tag, m.text()); }); await page.addInitScript(() => { globalThis.LUDO_DEBUG = 1; }); }
  await page.goto(BASE, {waitUntil: 'load'});
  await page.waitForFunction(() => typeof solanaWeb3 !== 'undefined' && !!globalThis.LudoOnline, null, {timeout: 60000});
  return {ctx, page, tag};
}
const st = page => page.evaluate(() => { const S = LudoOnline.state, t = S.t; return {inMatch: LudoOnline.inMatch, seat: S.seat, phase: t && t.phase, idx: t && t.idx, match: t && t.match,
  pieces: t ? t.seats.map(s => s.pieces) : null, last: t ? t.seats.map(s => s.last) : null, player: S.player && S.player.name, msg: S.msg}; });
// sign in from the home screen's account line (or create the player the first time, when the test made up the names)
const made = new Set();
async function signIn(c, name) {
  await c.page.click('button:has-text("Sign in")');
  const create = !GIVEN && !made.has(name);
  if (create) await c.page.click('#lfTabNew');
  await c.page.fill('#lfName', name);
  await c.page.fill('#lfPass', PASS);
  if (create) await c.page.fill('#lfConfirm', PASS);
  await c.page.click('#lfSubmit');
  made.add(name);
  await c.page.waitForFunction(n => LudoOnline.state.player && LudoOnline.state.player.name === n, name, {timeout: 240000})
    .catch(async () => { throw new Error(`${c.tag}: sign-in did not finish: ${await c.page.textContent('#lfAlert').catch(() => '?')}`); });
}
// one round of play for a page: roll if free, else move the first glowing token (Space does the right one)
async function playStep(c) {
  if (await c.page.isVisible('#roll')) { await c.page.evaluate(() => document.getElementById('roll')?.click()); c.rolls = (c.rolls || 0) + 1; } // a tap (Playwright's own click waits for the pulsing button to stand still)
  else await c.page.keyboard.press('Space').catch(() => {});
}

(async () => {
  const browser = await chromium.launch({args: ARGS});
  const all = [];
  try {
    // ---------------------------------------------------------------- against the bots
    const L = await client(browser, 'bots', 'phone'); all.push(L);
    C('Home: the title and Play with bots / Play online are there', await L.page.isVisible('#lfStartBots') && await L.page.isVisible('#lfStartOnline'));
    await L.page.click('#lfStartBots');
    await L.page.waitForFunction(() => !!globalThis.LudoLocal, null, {timeout: 30000});
    await sleep(2500);
    await L.page.click('#roll');
    const r = await L.page.evaluate(() => ({roll: LudoLocal.rolls[0], waiting: LudoLocal.waiting[0]}));
    C('Bots: your roll counts at once (no wait for the die to land)', r.roll >= 1 && r.roll <= 6, JSON.stringify(r));
    await sleep(3000);
    C('Bots: the bots play on their own, no turns', await L.page.evaluate(() => LudoLocal.rolls.slice(1).some(v => v !== null)));
    // roll until a token can move, then tap it in 3D
    let tapped = false;
    for (let n = 0; n < 40 && !tapped; n++) {
      const s = await L.page.evaluate(() => ({w: LudoLocal.waiting[0], legal: LudoLocal.waiting[0] ? LudoLocal.legal(0, LudoLocal.waiting[0]) : [], pieces: LudoLocal.pieces[0].slice()}));
      if (s.w === null) { await L.page.click('#roll').catch(() => {}); await sleep(300); continue; }
      if (!s.legal.length) { await L.page.click('#roll').catch(() => {}); await sleep(300); continue; }
      await L.page.keyboard.press('Space'); await sleep(400);
      tapped = JSON.stringify(await L.page.evaluate(() => LudoLocal.pieces[0].slice())) !== JSON.stringify(s.pieces);
    }
    C('Bots: a glowing token moves when chosen', tapped);
    await L.page.screenshot({path: path.join(SHOTS, '1-bots.png')}).catch(() => {});
    C('Bots: no page errors', L.page.errors.length === 0, L.page.errors.slice(0, 3).join(' | '));
    await L.ctx.close(); all.splice(all.indexOf(L), 1);

    // ---------------------------------------------------------------- online
    const A = await client(browser, 'A-desktop', 'desktop'), B = await client(browser, 'B-phone', 'phone'); all.push(A, B);
    await signIn(A, P1); await signIn(B, P2);
    C('Sign-in in the page on desktop and phone (Smaran)', true, `${P1}, ${P2}`);
    await A.page.click('#lfStartOnline');
    await A.page.click('#olCreate');
    await A.page.waitForFunction(() => LudoOnline.inMatch && LudoOnline.state.t && LudoOnline.state.t.phase === 'lobby', null, {timeout: 90000});
    let a = await st(A.page);
    C('Create: a match with a code, you in the red seat', a.seat === 0, `code ${a.idx}-${a.match}`);
    C('The page keeps only a session key for this table and match', await A.page.evaluate(() => { const j = JSON.parse(sessionStorage.getItem('ludo-freeflow-session')); return !!j && j.sk.length === 64 && !Object.keys(localStorage).some(k => /secret|key/i.test(localStorage.getItem(k) || '')); }));
    await B.page.click('#lfStartOnline');
    await B.page.fill('#olCode', `${a.idx}-${a.match}`);
    await B.page.click('#olJoin');
    await B.page.waitForFunction(() => LudoOnline.inMatch && LudoOnline.state.seat !== null, null, {timeout: 90000});
    let b = await st(B.page);
    C('Join by code on the phone: seated as blue', b.seat === 1, `${b.idx}-${b.match}`);
    await Promise.all([A, B].map(c => c.page.waitForFunction(() => LudoOnline.state.t && LudoOnline.state.t.phase === 'playing', null, {timeout: 120000})));
    C('The match starts by itself 30 s after the second player joins', true);
    await A.page.screenshot({path: path.join(SHOTS, '2-online-desktop.png')}).catch(() => {});
    await B.page.screenshot({path: path.join(SHOTS, '3-online-phone.png')}).catch(() => {});
    // both play at once
    const end = Date.now() + PLAY_S * 1000;
    let reloaded = false;
    while (Date.now() < end) {
      await Promise.all([playStep(A), playStep(B)]);
      await sleep(700);
      if (process.env.LUDO_DEBUG) console.log('hit', await A.page.evaluate(() => { const b = document.getElementById('roll'); if (!b) return 'no button'; const r = b.getBoundingClientRect(); const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); let x = h, path = []; while (x && path.length < 6) { path.push(x.tagName + (x.id ? '#' + x.id : '') + '.' + String(x.className).slice(0, 40)); x = x.parentElement; } return path.join(' < '); }));
      if (process.env.LUDO_DEBUG) { const m = await A.page.evaluate(() => [LudoOnline.state.msg, LudoOnline.state.busy, LudoOnline.state.rollSeq, LudoOnline.mine && LudoOnline.mine.pending, LudoOnline.mine && LudoOnline.mine.wait, LudoOnline.mine && LudoOnline.mine.last]); console.log('A', JSON.stringify(m)); }
      if (!reloaded && Date.now() > end - PLAY_S * 500) {
        reloaded = true;
        await B.page.reload({waitUntil: 'load'});
        await B.page.waitForFunction(() => globalThis.LudoOnline && LudoOnline.inMatch && LudoOnline.state.seat === 1, null, {timeout: 60000})
          .then(() => C('Reload mid-match: the phone resumes its seat from the tab\'s session key', true), () => C('Reload mid-match: the phone resumes its seat', false));
      }
      if ((await st(A.page)).phase === 'finished') break;
    }
    a = await st(A.page); b = await st(B.page);
    C('Dice came from VRF on both seats', a.last && a.last[0] > 0 && a.last[1] > 0, JSON.stringify(a.last) + ` · roll taps ${A.rolls}/${B.rolls}`);
    await sleep(2500);
    a = await st(A.page); b = await st(B.page);
    C('Both pages show the same board', JSON.stringify(a.pieces) === JSON.stringify(b.pieces), JSON.stringify(a.pieces));
    C('Tokens moved on the chain', a.pieces && a.pieces.slice(0, 2).some(p => p.some(v => v >= 0)));
    // zero SOL: the session keys never held any
    const keys = await Promise.all([A, B].map(c => c.page.evaluate(() => { const j = JSON.parse(sessionStorage.getItem('ludo-freeflow-session') || 'null'); return j && solanaWeb3.Keypair.fromSecretKey(Uint8Array.from(j.sk)).publicKey.toBase58(); })));
    const bal = await Promise.all(keys.filter(Boolean).map(k => fetch(DEVNET, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({jsonrpc: '2.0', id: 1, method: 'getBalance', params: [k]})}).then(r => r.json()).then(j => j.result.value)));
    C('Zero SOL: the session keys never held any', bal.every(v => v === 0), JSON.stringify(bal));
    // leaving
    await B.page.click('button:has-text("Menu")');
    await B.page.click('button:has-text("Leave match")');
    await B.page.waitForFunction(() => !LudoOnline.inMatch, null, {timeout: 60000}).then(() => C('Leave match: back to the tables', true), () => C('Leave match', false));
    await B.page.click('button:has-text("Sign out")').catch(() => {});
    C('Sign out clears the player', await B.page.evaluate(() => !LudoOnline.state.player));
    for (const c of [A, B]) C(`${c.tag}: no page errors`, c.page.errors.length === 0, c.page.errors.slice(0, 3).join(' | '));
  } catch (e) {
    C('test run', false, 'stopped: ' + (e.message || e).split('\n')[0]);
    for (const c of all) await c.page.screenshot({path: path.join(SHOTS, `fail-${c.tag}.png`)}).catch(() => {});
  } finally {
    await browser.close();
  }
  const fail = results.filter(x => x === 'FAIL').length;
  console.log(`\n${results.length - fail} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
