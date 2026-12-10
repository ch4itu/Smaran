// Freeflow Winner relic, end to end: two named players finish an online match (resuming it if it is already running),
// the winner's win is saved to Solana, and the winner claims the relic on the page.
// usage: LUDO_P1=.. LUDO_P2=.. LUDO_PASS=.. node tests/relic-browser.js <page url> [table]
const {chromium} = require('playwright');
const BASE = process.argv[2] || 'http://127.0.0.1:8091/ludo-freeflow-3d/';
const TABLE = Number(process.argv[3] || 0);
const [P1, P2, PASS] = [process.env.LUDO_P1, process.env.LUDO_P2, process.env.LUDO_PASS];
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const C = (name, ok, detail = '') => { const s = ok ? 'PASS' : 'FAIL'; results.push(s); console.log(`${s.padEnd(10)} ${name}${detail ? ' | ' + detail : ''}`); };

async function open(browser, name) {
  const ctx = await browser.newContext({viewport: {width: 1100, height: 820}});
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  await page.goto(BASE, {waitUntil: 'load'});
  await page.waitForFunction(() => typeof solanaWeb3 !== 'undefined' && !!globalThis.LudoOnline, null, {timeout: 60000});
  await page.click('button:has-text("Sign in")');
  await page.fill('#lfName', name);
  await page.fill('#lfPass', PASS);
  await page.click('#lfSubmit');
  await page.waitForFunction(n => LudoOnline.state.player && LudoOnline.state.player.name === n, name, {timeout: 240000});
  return page;
}
const st = p => p.evaluate(() => { const t = LudoOnline.state.t; return {phase: t && t.phase, winner: t && t.winner, seat: LudoOnline.state.seat, pieces: t && t.seats.map(s => s.pieces)}; });

(async () => {
  const browser = await chromium.launch({args: ARGS});
  try {
    const pages = [await open(browser, P1), await open(browser, P2)];
    for (const p of pages) {
      if (!(await p.evaluate(() => LudoOnline.inMatch))) await p.evaluate(i => LudoOnline.resume(i), TABLE);
      await p.waitForFunction(() => LudoOnline.inMatch, null, {timeout: 60000});
    }
    C('Both players are back at their seats', true, JSON.stringify((await st(pages[0])).pieces));
    const end = Date.now() + 100 * 60000;
    let s = await st(pages[0]), last = 0;
    while (s.phase === 'playing' && Date.now() < end) {
      for (const p of pages) {
        if (await p.isVisible('#roll').catch(() => false)) await p.evaluate(() => document.getElementById('roll')?.click());
        else await p.keyboard.press('Space').catch(() => {});
      }
      await sleep(700);
      if (Date.now() - last > 60000) { last = Date.now(); s = await st(pages[0]); console.log('  board', JSON.stringify(s.pieces)); }
      else s = await st(pages[0]);
    }
    C('The match finished with a winner', s.phase === 'finished' && s.winner !== null, JSON.stringify(s));
    const winner = pages[s.winner];
    // the win reaches the profile on the rollup, then Solana; the page checks every so often
    let r = null;
    for (let i = 0; i < 90; i++) {
      await winner.evaluate(() => globalThis.LudoRelic && LudoRelic.refresh());
      r = await winner.evaluate(() => globalThis.LudoRelic && LudoRelic.state);
      if (r && (r.stage === 'ready' || r.stage === 'have')) break;
      if (i % 5 === 0) console.log('  relic', JSON.stringify(r));
      await sleep(20000);
    }
    C('The winner is offered the relic once the win is on Solana', r && r.stage === 'ready', JSON.stringify(r));
    await winner.evaluate(() => LudoRelic.claim());
    await winner.waitForFunction(() => ['have', 'error'].includes(LudoRelic.state.stage), null, {timeout: 240000});
    r = await winner.evaluate(() => LudoRelic.state);
    C('Claim: Freeflow Winner recorded, relic drawn with VRF, saved', r.stage === 'have', JSON.stringify(r));
    await sleep(30000);
    await winner.evaluate(() => LudoRelic.refresh());
    await winner.waitForFunction(() => LudoRelic.state.stage !== 'checking', null, {timeout: 60000});
    r = await winner.evaluate(() => LudoRelic.state);
    C('The relic reads back from Solana', r.stage === 'have', JSON.stringify(r));
    C('No page errors', pages.every(p => !p.errors.length), pages.map(p => p.errors.join('; ')).join(' / '));
  } catch (e) { C('run', false, e.message); }
  await browser.close();
  console.log(`\n${results.filter(x => x === 'PASS').length} passed, ${results.filter(x => x === 'FAIL').length} failed`);
})();
