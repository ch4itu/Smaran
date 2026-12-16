// EternalBliss session keys, live on devnet: the same player opens the shared world on two devices.
const path = require('path'), fs = require('fs');
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const acct = JSON.parse(fs.readFileSync('/home/claude/secrets/video-accounts.json', 'utf8'));
const NAME = 'sriram', PASS = acct.pass;
const URL = 'file://' + path.resolve('/home/claude/smaran/eternalbliss/index.html');
const ok = []; const C = (n, v, d = '') => { ok.push(v); console.log((v ? 'PASS ' : 'FAIL ') + n + (d ? ' | ' + d : '')); };
async function device(browser, label) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  await p.goto(URL, { waitUntil: 'load' });
  await p.waitForSelector('#eb-shared-open', { state: 'attached', timeout: 120000 });
  await p.evaluate(() => document.getElementById('eb-shared-open').click());
  await p.waitForSelector('#eb-smaran[open]', { timeout: 60000 });
  await p.fill('#eb-player-name', NAME); await p.fill('#eb-passphrase', PASS); await p.click('#eb-smaran-submit');
  await p.waitForFunction(() => !document.querySelector('#eb-smaran[open]'), null, { timeout: 180000 });
  await p.waitForTimeout(1500);
  if (!(await p.evaluate(() => window.ebSeatSigner && window.ebSeatSigner()))) await p.evaluate(() => document.getElementById('eb-shared-open').click());
  await p.waitForFunction(() => window.ebSeatSigner && window.ebSeatSigner(), null, { timeout: 120000 });
  const seat = await p.evaluate(() => window.ebSeatSigner().publicKey);
  console.log(label, 'entered with session key', seat);
  return { p, seat };
}
const step = async (p) => { for (const k of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp']) { await p.keyboard.press(k); await p.waitForTimeout(700); } };
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  try {
    const A = await device(browser, 'device A');
    C('device A is in the shared world with its own session key', !!A.seat);
    await step(A.p); await A.p.waitForTimeout(2000);
    const detailA0 = await A.p.textContent('#eb-shared-detail');
    C('device A can move', !/another device/.test(detailA0), detailA0);
    const B = await device(browser, 'device B');
    C('device B got a different session key', B.seat && B.seat !== A.seat);
    await step(B.p); await B.p.waitForTimeout(1500);
    // device A tries to move: the seat now answers to B's key
    await step(A.p); await A.p.waitForTimeout(6000);
    const textA = (await A.p.evaluate(() => [document.getElementById('eb-shared-detail')?.textContent, document.querySelector('#eb-status, .status, [role=status]')?.textContent].join(' | ')));
    C('device A is told its character was opened on another device', /another device/i.test(textA), textA.slice(0, 160));
    const textB = await B.p.textContent('#eb-shared-detail');
    C('device B keeps playing', !/another device/i.test(textB), textB);
    C('no page errors', !A.p.errors.length && !B.p.errors.length, [...A.p.errors, ...B.p.errors].slice(0, 2).join(' / '));
    // leave on B so the character goes back to its book
    let left = false;
    for (let t = 0; t < 8 && !left; t++) {
      await B.p.evaluate(() => document.getElementById('eb-shared-open').click()); await B.p.waitForTimeout(5000);
      left = !(await B.p.evaluate(() => window.ebSeatSigner && window.ebSeatSigner()));
    }
    C('device B leaves cleanly', left, await B.p.textContent('#eb-shared-detail'));
  } finally { await browser.close(); }
  console.log(`${ok.filter(Boolean).length}/${ok.length} passed`);
})().catch(e => { console.error('ERROR', e.message); process.exit(1); });
