'use strict';
// Market Ludo relics, end to end, nothing faked: two new players race (45 s picks, 120 s races) until one of them wins
// (at most 4 races), then the winner claims Market Winner: the page saves the player's group to Solana, the relic
// program on MagicBlock's private rollup records the achievement from that saved copy, MagicBlock VRF draws the relic,
// and the page reveals it. usage: VEGAM_RELAY=... node market-ludo/tests/market-relic.js [url]
const os = require('os'), path = require('path'), crypto = require('crypto');
const { chromium } = require('playwright');
const URL = process.argv[2] || 'file://' + path.resolve(__dirname, '..', 'index.html');
const SHOTS = process.env.MARKET_SHOTS || path.join(os.tmpdir(), 'market-relic-shots');
require('fs').mkdirSync(SHOTS, { recursive: true });
const tag6 = () => crypto.randomBytes(3).toString('hex');
const [P1, P2, PASS] = ['mr_' + tag6(), 'mr_' + tag6(), crypto.randomBytes(18).toString('base64url') + '#Q7'];
const results = [];
const C = (name, ok, detail = '') => { results.push(ok); console.log(`${(ok ? 'PASS' : 'FAIL').padEnd(6)} ${name}${detail ? ' | ' + detail : ''}`); };
const M = (p, fn, arg) => p.evaluate(fn, arg);
async function open(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(); p.errors = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  await p.addInitScript((relay) => { globalThis.SMARAN_CONFIG = Object.assign({ vegamPickSecs: 45, vegamRaceSecs: 120 }, relay == null ? {} : { vegamRelay: relay }); }, process.env.VEGAM_RELAY == null ? null : process.env.VEGAM_RELAY);
  await p.goto(URL, { waitUntil: 'load' });
  await p.waitForSelector('#lfStartMarket', { timeout: 90000 });
  await p.click('#lfStartMarket');
  await p.waitForSelector('#mkPanel', { timeout: 30000 });
  return p;
}
async function signUp(p, name) {
  await p.click('#mkSignIn');
  await p.waitForSelector('#lfForm', { timeout: 30000 });
  await p.click('#lfTabNew');
  await p.fill('#lfName', name); await p.fill('#lfPass', PASS); await p.fill('#lfConfirm', PASS);
  await p.click('#lfSubmit');
  await p.waitForFunction(() => !document.querySelector('#mkSignIn'), null, { timeout: 180000 });
}
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  try {
    const [a, b] = await Promise.all([open(browser), open(browser)]); globalThis.__pages = { a, b };
    await signUp(a, P1); await signUp(b, P2);
    C('two new players signed in', true);
    let winner = null;
    for (let race = 1; race <= 4 && !winner; race++) {
      const [opener, joiner] = race % 2 ? [a, b] : [b, a];
      globalThis.__step = 'lobby'; await opener.waitForFunction(() => { const S = globalThis.VegamMarket.state; return S.stage === 'lobby' && S.lobby.length >= 2 && !S.busy; }, null, { timeout: 15 * 60000 });
      { const n = await opener.$('#mkNext'); if (n) await n.click().catch(() => {}); }
      globalThis.__step = 'open'; await opener.click('#mkRow0'); await opener.click('#mkGo');
      globalThis.__step = 'opener-owns'; await opener.waitForFunction(() => globalThis.VegamMarket.myIndex() === 0, null, { timeout: 120000 });
      globalThis.__step = 'joiner-sees'; await joiner.waitForFunction(() => globalThis.VegamMarket.state.stage === 'picking' && !!globalThis.VegamMarket.owner(0), null, { timeout: 60000 });
      { const n = await joiner.$('#mkNext'); if (n) await n.click().catch(() => {}); }
      globalThis.__step = 'join'; await joiner.click('#mkRow1'); await joiner.click('#mkGo');
      globalThis.__step = 'joiner-owns'; await joiner.waitForFunction(() => globalThis.VegamMarket.myIndex() === 1, null, { timeout: 60000 });
      await Promise.all([a, b].map((p) => p.waitForFunction(() => { const S = globalThis.VegamMarket.state; return S.round && S.round.phase === 'closed' && S.me && !S.me.pending && S.me.last === S.round.id; }, null, { timeout: 420000 })));
      const ranks = await Promise.all([a, b].map((p) => M(p, () => globalThis.VegamMarket.state.me.lastRank)));
      console.log(`race ${race}: A ${ranks[0]}, B ${ranks[1]}`);
      winner = ranks[0] === 1 ? a : ranks[1] === 1 ? b : null;
    }
    C('a player won a race', !!winner);
    if (winner) {
      const loser = winner === a ? b : a;
      await loser.waitForSelector('#mkResults', { timeout: 60000 }).catch(() => null);
      C('the player who did not win is not offered a relic on the results card', !(await loser.$('#mkResultClaim')));
    }
    if (winner) {
      const btn = await winner.waitForSelector('#mkResultClaim', { timeout: 60000 }).catch(() => null);
      C('the winner is offered a relic on the results card', !!btn);
      await winner.screenshot({ path: path.join(SHOTS, 'offer.png') });
      if (btn) {
        const t0 = Date.now();
        await btn.click();
        const got = await winner.waitForSelector('#mkReveal', { timeout: 360000 }).then(() => true, () => false);
        const name = got ? await winner.$eval('#mkRelicName', (e) => e.textContent) : await M(winner, () => globalThis.MarketRelic.state.msg);
        C('the relic is drawn with MagicBlock VRF and shown', got, `${name} in ${Math.round((Date.now() - t0) / 1000)} s`);
        await winner.screenshot({ path: path.join(SHOTS, 'relic.png') });
        if (got) {
          await winner.click('#mkRevealOk');
          const s = await M(winner, () => ({ n: globalThis.MarketRelic.state.relics.length, st: globalThis.MarketRelic.state.achs.find((x) => x.id === 3).status }));
          C('the relic belongs to the player and Market Winner shows claimed', s.n >= 1 && s.st === 'drawn', `${s.n} relic(s), ${s.st}`);
          await winner.click('#mkRelicBtn');
          await winner.waitForSelector('#mkRelics');
          await winner.screenshot({ path: path.join(SHOTS, 'shelf.png') });
          // a fresh page (no memory of the claim, and signed out: keys are never kept in the browser) signs in again and
          // reads the relic back from Solana
          const name = winner === a ? P1 : P2;
          await winner.reload(); await winner.waitForSelector('#lfStartMarket', { timeout: 90000 }); await winner.click('#lfStartMarket');
          await winner.waitForSelector('#mkSignIn', { timeout: 30000 }); await winner.click('#mkSignIn');
          await winner.waitForSelector('#lfForm', { timeout: 30000 }); await winner.click('#lfTabIn');
          await winner.fill('#lfName', name); await winner.fill('#lfPass', PASS); await winner.click('#lfSubmit');
          const back = await winner.waitForFunction(() => globalThis.MarketRelic && globalThis.MarketRelic.state.relics.length > 0, null, { timeout: 240000 }).then(() => true, () => false);
          C('after a reload the relic is read back from Solana', back);
        }
      }
    }
    C('no page errors', !a.errors.length && !b.errors.length, [...a.errors, ...b.errors].join('; ').slice(0, 200));
  } catch (e) {
    C('run', false, e.message.split('\n')[0] + ' at ' + (globalThis.__step || '?'));
    for (const [n, p] of Object.entries(globalThis.__pages || {})) {
      try { console.log(n, JSON.stringify(await M(p, () => { const M = globalThis.VegamMarket, S = M.state; return { stage: S.stage, msg: S.msg, bad: S.bad, busy: S.busy, me: M.myIndex(), lobby: S.lobby.length, owners: [0, 1, 2, 3].map((i) => M.owner(i)) }; }))); await p.screenshot({ path: path.join(SHOTS, n + '-fail.png') }); } catch (x) { console.log(n, 'state read failed', x.message); }
    }
  } finally {
    await browser.close().catch(() => {});
    const ok = results.filter(Boolean).length;
    console.log(`\n${ok}/${results.length} passed. Screens in ${SHOTS}`);
    process.exit(ok === results.length ? 0 : 1);
  }
})();
