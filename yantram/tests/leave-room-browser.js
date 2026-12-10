'use strict';
// Yantram's start menu on a phone (390 x 844, touch), opened from disk: a new throwaway player signs in, creates a room on
// MagicBlock's devnet rollup and closes the room view. The menu then offers Back to my room and a Leave room button.
// Checks: the button is there (and Play online is not, it would only lead back to the room), the first tap only arms it
// (and it disarms by itself), the second tap leaves the room on chain and the menu goes back to Play, the buttons are
// big enough to press with a thumb, and there are no page errors. Nothing is written anywhere; the password is random.
// usage: node yantram-leave-room-browser.js [page url]   (needs playwright)
const os = require('os'), path = require('path'), fs = require('fs'), crypto = require('crypto');
const { chromium } = require('playwright');
const URL = process.argv[2] || 'file://' + path.resolve(__dirname, '..', 'index.html');
// LV_NAME and LV_PASS reuse a throwaway player made by an earlier run (LV_SAVE=<file> writes a new player's name and password there)
const GIVEN = !!(process.env.LV_NAME && process.env.LV_PASS);
const NAME = GIVEN ? process.env.LV_NAME : 'lv_' + crypto.randomBytes(3).toString('hex'), PASS = GIVEN ? process.env.LV_PASS : crypto.randomBytes(18).toString('base64url') + '#Q7';
if (process.env.LV_SAVE && !GIVEN) fs.writeFileSync(process.env.LV_SAVE, NAME + ' ' + PASS + '\n', { mode: 0o600 });
const SHOTS = process.env.YT_SHOTS || path.join(os.tmpdir(), 'yantram-leave-shots');
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const C = (name, ok, detail = '') => { const s = ok ? 'PASS' : 'FAIL'; results.push({ name, s }); console.log(`${s.padEnd(5)} ${name}${detail ? ' | ' + detail : ''}`); };

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch({ args: ARGS });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => globalThis.YT_NET && globalThis.YantramChain && document.querySelector('#ytHome.on'), null, { timeout: 90000 });
  await sleep(800);
  await page.screenshot({ path: path.join(SHOTS, '1-home.png') });
  C('the start menu shows Play and Play online (no room yet)', await page.evaluate(() => !!document.querySelector('#ytHome [data-act=play]') && !!document.querySelector('#ytHome [data-act=online]') && !document.querySelector('#ytHome [data-act=leave]')));

  // sign in (a new player), then Create a room
  await page.tap('#ytHome [data-act=online]');
  await page.tap('#ytHome .acct [data-act=signin]', { timeout: 20000 });
  await page.waitForSelector('#ytSmaran[open]');
  if (!GIVEN) await page.tap('#ytTabNew');
  await page.fill('#ytName', NAME); await page.fill('#ytPass', PASS); if (!GIVEN) await page.fill('#ytConfirm', PASS);
  await page.tap('#ytGo');
  await page.waitForFunction(() => YantramChain.player, null, { timeout: 240000 });
  await page.tap('#ytHome [data-act=create]');
  await page.waitForFunction(() => YantramChain.state.idx !== null && YantramChain.state.w, null, { timeout: 90000 });
  const idx = await page.evaluate(() => YantramChain.state.idx);
  C('the room is created on the rollup', idx !== null, `arena ${idx}`);

  // close the room view: the menu shows Back to my room
  await page.waitForSelector('[data-ytl=lobby] button.w-8.h-8', { timeout: 20000 });
  await page.evaluate(() => document.querySelector('[data-ytl=lobby] button.w-8.h-8').click());
  await page.waitForFunction(() => document.querySelector('#ytHome.on [data-act=toroom], #ytHome.on [data-act=play]') && /BACK TO MY ROOM/.test(document.querySelector('#ytHome').innerText), null, { timeout: 20000 });
  if (await page.evaluate(() => document.querySelector('#ytHome').innerText.includes('PLAY ONLINE') && !document.querySelector('#ytHome [data-act=leave]'))) { /* still on the online screen */ await page.tap('#ytHome [data-act=home]').catch(() => {}); }
  await sleep(600);
  await page.screenshot({ path: path.join(SHOTS, '2-in-room.png') });
  const inRoom = await page.evaluate(() => { const t = document.querySelector('#ytHome').innerText; return { back: /BACK TO MY ROOM/.test(t), leave: !!document.querySelector('#ytHome [data-act=leave]'), online: !!document.querySelector('#ytHome [data-act=online]') }; });
  C('in a room the menu has Back to my room and a Leave room button', inRoom.back && inRoom.leave, JSON.stringify(inRoom));
  C('Play online is not offered while in a room', !inRoom.online);
  const sizes = await page.evaluate(() => [...document.querySelectorAll('#ytHome button[data-act=play], #ytHome button[data-act=toroom], #ytHome button[data-act=leave]')].map(b => { const r = b.getBoundingClientRect(); return [b.dataset.act, Math.round(r.width), Math.round(r.height)]; }));
  C('every menu button is at least 44 px tall and fits the screen width', sizes.every(([, w, h]) => h >= 44 && w <= 390), JSON.stringify(sizes));

  // first tap arms it, and it disarms by itself
  await page.tap('#ytHome [data-act=leave]');
  await sleep(400);
  const armedTxt = await page.evaluate(() => document.querySelector('#ytHome [data-act=leave]')?.innerText || '');
  await page.screenshot({ path: path.join(SHOTS, '3-armed.png') });
  C('the first tap only arms it (still in the room)', /TAP AGAIN/.test(armedTxt) && await page.evaluate(() => YantramChain.state.idx !== null), armedTxt.replace(/\s+/g, ' '));
  await sleep(4600);
  const disarmed = await page.evaluate(() => document.querySelector('#ytHome [data-act=leave]')?.innerText || '');
  C('it disarms by itself after a few seconds', /^LEAVE ROOM/.test(disarmed) && await page.evaluate(() => YantramChain.state.idx !== null), disarmed.replace(/\s+/g, ' '));

  // two taps leave
  const t0 = Date.now();
  await page.tap('#ytHome [data-act=leave]');
  await sleep(300);
  await page.tap('#ytHome [data-act=leave]');
  const gone = await page.waitForFunction(() => YantramChain.state.idx === null, null, { timeout: 60000 }).then(() => true, () => false);
  C('the second tap leaves the room on chain', gone, `${((Date.now() - t0) / 1000).toFixed(1)} s`);
  await sleep(1200);
  const after = await page.evaluate(() => ({ screen: YT_MENU.screen, text: document.querySelector('#ytHome')?.innerText.replace(/\s+/g, ' '), leave: !!document.querySelector('#ytHome [data-act=leave]'), lobby: !!document.querySelector('[data-ytl=lobby]') }));
  await page.screenshot({ path: path.join(SHOTS, '4-after.png') });
  C('the menu is back to Play, with no Leave button and no lobby left open', after.screen === 'home' && !after.leave && !after.lobby && /PLAY/.test(after.text) && !/BACK TO MY ROOM/.test(after.text), `${after.screen}: ${after.text.slice(0, 90)}`);
  C('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  const bad = results.filter(r => r.s === 'FAIL').length;
  console.log(`\n${results.length - bad} of ${results.length} passed. Screenshots: ${SHOTS}`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
