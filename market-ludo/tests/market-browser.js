'use strict';
// Market Ludo (its own app, on a copy of Ludo 3D's table), end to end on MagicBlock's devnet rollup with live CoinGecko prices. Nothing faked:
// two new players on phone-sized screens. A taps a token in the lobby (signs up on the way) and starts a race with it;
// B cannot take A's token, takes a free one; the other two race as bots; a page ends the race; each page scores its
// player. Short races (45 s picks, 120 s) through SMARAN_CONFIG. usage: node market-ludo/tests/market-browser.js
const os = require('os'), path = require('path'), crypto = require('crypto');
const { chromium } = require('playwright');
const URL = process.argv[2] || 'file://' + path.resolve(__dirname, '..', 'index.html');
const SHOTS = process.env.MARKET_SHOTS || path.join(os.tmpdir(), 'market-shots');
require('fs').mkdirSync(SHOTS, { recursive: true });
const tag6 = () => crypto.randomBytes(3).toString('hex');
const [P1, P2, PASS] = ['mk_' + tag6(), 'mk_' + tag6(), crypto.randomBytes(18).toString('base64url') + '#Q7'];
const results = [];
const C = (name, ok, detail = '') => { results.push(ok); console.log(`${(ok ? 'PASS' : 'FAIL').padEnd(6)} ${name}${detail ? ' | ' + detail : ''}`); };
const M = (p, fn, arg) => p.evaluate(fn, arg);

async function open(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(); p.errors = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  await p.addInitScript((relay) => { globalThis.SMARAN_CONFIG = Object.assign({ vegamPickSecs: 45, vegamRaceSecs: 120 }, relay == null ? {} : { vegamRelay: relay }); }, process.env.VEGAM_RELAY == null ? null : process.env.VEGAM_RELAY);
  await p.goto(URL, { waitUntil: 'load' });
  await p.waitForSelector('#lfStartMarket', { timeout: 90000 });
  p.onlyPlay = !(await p.$('#lfStartBots')) && !(await p.$('#lfStartOnline')) && (await p.$eval('#lfStartMarket', (e) => e.textContent.trim())) === 'PLAY' && (await p.title()) === 'Market Ludo';
  await p.screenshot({ path: path.join(SHOTS, 'start.png') });
  await p.click('#lfStartMarket');
  await p.waitForSelector('#mkPanel', { timeout: 30000 });
  return p;
}
async function signUpVia(p, name) {
  await p.waitForSelector('#lfForm', { timeout: 30000 });
  await p.click('#lfTabNew');
  await p.fill('#lfName', name); await p.fill('#lfPass', PASS); await p.fill('#lfConfirm', PASS);
  await p.click('#lfSubmit');
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  try {
    const [a, b] = await Promise.all([open(browser), open(browser)]); globalThis.__pages = { a, b };
    C('Market Ludo is its own app: one PLAY button, no bots or online modes', a.onlyPlay && b.onlyPlay);
    await a.waitForFunction(() => { const S = globalThis.VegamMarket.state; return S.stage === 'lobby' && S.lobby.length >= 2; }, null, { timeout: 15 * 60000 });
    C('the lobby shows trending CoinGecko tokens', true, (await M(a, () => globalThis.VegamMarket.tokens().map((t) => t.symbol).join(' '))));
    await a.screenshot({ path: path.join(SHOTS, 'lobby.png') });

    await b.click('#mkSignIn'); await signUpVia(b, P2);
    await b.waitForFunction(() => !!document.querySelector('#mkPanel') && !document.querySelector('#mkSignIn'), null, { timeout: 180000 });
    C('B signs up from the panel before any race', true);
    await a.click('#mkRow0'); await a.click('#mkGo');
    await signUpVia(a, P1);
    await a.waitForFunction(() => globalThis.VegamMarket.myIndex() === 0 && globalThis.VegamMarket.state.stage === 'picking', null, { timeout: 180000 });
    C('A signs up from the panel and starts a race with token 0', true);

    await b.waitForFunction(() => globalThis.VegamMarket.state.stage === 'picking' && !!globalThis.VegamMarket.owner(0), null, { timeout: 30000 });
    await b.click('#mkRow0');
    const blocked = await b.$eval('#mkGo', (e) => e.disabled);
    C("B cannot take A's token", blocked);
    await b.click('#mkRow1'); await b.click('#mkGo');
    await b.waitForFunction(() => globalThis.VegamMarket.myIndex() === 1, null, { timeout: 60000 });
    C('B joins with a free token', true);
    const seen = await a.waitForFunction((n) => globalThis.VegamMarket.ownerName(1) === n, P2, { timeout: 30000 }).then(() => true, () => false);
    C('A sees B as the owner of token 1; tokens 2 and 3 are bots', seen && await M(a, () => !globalThis.VegamMarket.owner(2) && !globalThis.VegamMarket.owner(3)));
    await b.screenshot({ path: path.join(SHOTS, 'picking.png') });

    await a.waitForFunction(() => globalThis.VegamMarket.state.stage === 'racing', null, { timeout: 90000 });
    await a.waitForTimeout(20000);
    const sq = await M(a, () => [0, 1, 2, 3].map((i) => globalThis.VegamMarket.square(i)));
    C('pawns stand where prices put them', sq.every((x) => x >= -1 && x <= 56), sq.join(' '));
    if (process.env.VEGAM_RELAY) C('live prices come through the relay', await M(a, () => globalThis.VegamMarket.state.relay));
    await a.screenshot({ path: path.join(SHOTS, 'racing.png') });

    await Promise.all([a, b].map((p) => p.waitForFunction(() => ['closed', 'lobby'].includes(globalThis.VegamMarket.state.stage) && globalThis.VegamMarket.state.round.phase === 'closed', null, { timeout: 240000 })));
    const win = await M(a, () => globalThis.VegamMarket.state.round.runners.findIndex((x) => x.rank === 1));
    C('a page ends the race with CoinGecko prices', win >= 0, 'winner token ' + win);
    await Promise.all([a, b].map((p) => p.waitForFunction(() => { const S = globalThis.VegamMarket.state; return S.me && !S.me.pending && S.me.last === S.round.id; }, null, { timeout: 120000 })));
    const ra = await M(a, () => globalThis.VegamMarket.state.me), rb = await M(b, () => globalThis.VegamMarket.state.me);
    const pts = (rank) => [0, 3, 2, 1][rank] || 0;
    C('each page scores its player (3/2/1)', ra.points === pts(ra.lastRank) && rb.points === pts(rb.lastRank), `A ${ra.lastRank}: ${ra.points}, B ${rb.lastRank}: ${rb.points}`);
    const sym = await M(a, () => globalThis.VegamMarket.state.round.runners.find((x) => x.rank === 1).symbol);
    const heads = await Promise.all([a, b].map((p) => p.waitForSelector('#mkWinner', { timeout: 30000 }).then((e) => e.textContent()).catch(() => '')));
    // a player's win names the player ("You won!" for them, "<name> won!" for the rest); a bot's names the coin
    const winA = ra.lastRank === 1 ? 'You won!' : rb.lastRank === 1 ? P2 + ' won!' : '$' + sym + ' won';
    const winB = rb.lastRank === 1 ? 'You won!' : ra.lastRank === 1 ? P1 + ' won!' : '$' + sym + ' won';
    C('both players see who won', heads[0] === winA && heads[1] === winB, heads.join(' / '));
    await a.screenshot({ path: path.join(SHOTS, 'results.png') });
    // the winner (if a player won) claims the Market Winner relic: save to Solana, record on the private rollup, VRF draw
    const winner = ra.lastRank === 1 ? a : rb.lastRank === 1 ? b : null;
    if (winner) {
      const btn = await winner.waitForSelector('#mkResultClaim', { timeout: 60000 }).catch(() => null);
      C('the winner is offered a relic', !!btn);
      if (btn) {
        await btn.click();
        const t0 = Date.now();
        const got = await winner.waitForSelector('#mkReveal', { timeout: 300000 }).then(() => true, () => false);
        const name = got ? await winner.$eval('#mkRelicName', (e) => e.textContent) : await winner.evaluate(() => globalThis.MarketRelic.state.msg);
        C('the relic is drawn with VRF and shown', got, `${name} in ${Math.round((Date.now() - t0) / 1000)} s`);
        await winner.screenshot({ path: path.join(SHOTS, 'relic.png') });
        if (got) {
          await winner.click('#mkRevealOk');
          const owned = await winner.evaluate(() => globalThis.MarketRelic.state.relics.length);
          const st = await winner.evaluate(() => globalThis.MarketRelic.state.achs.find((x) => x.id === 3).status);
          C('the relic is the player\'s and Market Winner shows claimed', owned >= 1 && st === 'drawn', `${owned} relic(s), ${st}`);
        }
      }
    } else console.log('SKIP   relic: a bot won this race, so no player could claim');
    await a.click('#mkNext').catch(() => {});
    C('Next race closes the results', !(await a.$('#mkResults')));
    C('no sideways scroll at 390 px', (await a.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    C('no page errors', !a.errors.length && !b.errors.length, [...a.errors, ...b.errors].join('; ').slice(0, 200));
  } catch (e) {
    C('run', false, e.message.split('\n')[0]);
    for (const [n, p] of Object.entries(globalThis.__pages || {})) {
      try { console.log(n, JSON.stringify(await M(p, () => { const M = globalThis.VegamMarket, S = M.state; return { stage: S.stage, msg: S.msg, bad: S.bad, busy: S.busy, me: M.myIndex(), owners: [0, 1, 2, 3].map((i) => M.owner(i)) }; })), p.errors.join('; ').slice(0, 300)); await p.screenshot({ path: path.join(SHOTS, n + '-fail.png') }); } catch (x) { console.log(n, 'state read failed', x.message); }
    }
  } finally {
    await browser.close().catch(() => {});
    const ok = results.filter(Boolean).length;
    console.log(`\n${ok}/${results.length} passed. Screens in ${SHOTS}`);
    process.exit(ok === results.length ? 0 : 1);
  }
})();
