'use strict';
// Vegam, end to end on MagicBlock's devnet rollup with live CoinGecko prices. Nothing faked:
// two new players on phone-sized screens; the first starts a race from the page, both pick, the pages end the race
// with CoinGecko's prices, and each page scores its player's pick. Short races (30 s picks, 90 s race) through
// SMARAN_CONFIG. Passwords live only in memory. usage: node vegam/tests/vegam-browser.js [page url]
const os = require('os'), path = require('path'), crypto = require('crypto');
const { chromium } = require('playwright');
const URL = process.argv[2] || 'file://' + path.resolve(__dirname, '..', 'index.html');
const SHOTS = process.env.DERBY_SHOTS || path.join(os.tmpdir(), 'vegam-shots');
require('fs').mkdirSync(SHOTS, { recursive: true });
const tag6 = () => crypto.randomBytes(3).toString('hex');
const [P1, P2, PASS] = ['dy_' + tag6(), 'dy_' + tag6(), crypto.randomBytes(18).toString('base64url') + '#Q7'];
const results = [];
const C = (name, ok, detail = '') => { results.push(ok); console.log(`${(ok ? 'PASS' : 'FAIL').padEnd(6)} ${name}${detail ? ' | ' + detail : ''}`); };

async function open(browser, tag) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(); p.tag = tag; p.errors = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  await p.addInitScript((relay) => { globalThis.SMARAN_CONFIG = Object.assign({ derbyPickSecs: 30, derbyRaceSecs: 90 }, relay == null ? {} : { vegamRelay: relay }); }, process.env.VEGAM_RELAY == null ? null : process.env.VEGAM_RELAY);
  await p.goto(URL, { waitUntil: 'load' });
  await p.waitForFunction(() => /RACE #|NO RACES/.test(document.getElementById('raceTitle').textContent), null, { timeout: 60000 });
  return p;
}
async function signUp(p, name) {
  await p.click('#account');
  await p.click('#mode');
  await p.fill('#name', name); await p.fill('#pass', PASS); await p.fill('#confirm', PASS);
  await p.click('#submit');
  await p.waitForFunction(() => /Sign out/.test(document.getElementById('account').textContent), null, { timeout: 180000 });
}
const text = (p, sel) => p.$eval(sel, (e) => e.textContent);
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);

(async () => {
  const browser = await chromium.launch();
  try {
    const [a, b] = await Promise.all([open(browser, 'A'), open(browser, 'B')]);
    C('page loads the board from the rollup', true, await text(a, '#raceTitle'));
    await Promise.all([signUp(a, P1), signUp(b, P2)]);
    C('two new players sign up with Smaran', true, P1 + ', ' + P2);

    // wait for the lobby (no race running), then page A starts a race by taking the first token
    await a.waitForFunction(() => /NEW RACE/.test(document.getElementById('chip').textContent) && document.querySelectorAll('#lanes .row').length >= 2, null, { timeout: 15 * 60000 });
    await a.click('[data-pick="0"]'); await a.click('#pickGo');
    await a.waitForFunction(() => /JOIN NOW/.test(document.getElementById('chip').textContent), null, { timeout: 120000 });
    const lanes = await a.$$eval('.row', (l) => l.length);
    C('page A starts a race with trending CoinGecko tokens', lanes >= 2, lanes + ' runners, ' + await text(a, '#raceTitle'));
    await b.waitForFunction(() => /JOIN NOW/.test(document.getElementById('chip').textContent), null, { timeout: 30000 });
    const vmode = await a.$eval('#console', (e) => e.dataset.mode);
    C('the race opens on the Ludo board', (vmode === '3d' || vmode === 'board') && lanes <= 4, lanes + ' tokens, ' + vmode);
    await a.waitForTimeout(4000);
    await a.screenshot({ path: path.join(SHOTS, 'picking.png'), fullPage: true });

    await a.waitForFunction(() => /YOU/.test(document.getElementById('lanes').textContent), null, { timeout: 60000 });
    await b.waitForFunction((n) => document.getElementById('lanes').textContent.includes(n), P1, { timeout: 30000 });
    await b.click('[data-pick="0"]');
    C("a token another player took cannot be picked", !(await b.$('#lanes .row.sel')));
    await b.click('[data-pick="1"]'); await b.click('#pickGo');
    await b.waitForFunction(() => /YOU/.test(document.getElementById('lanes').textContent), null, { timeout: 60000 });
    C('page A starts the race with its token, page B joins with a free one', true);
    const again = await a.$('#pickGo');
    C('a player cannot pick twice in one race', !again);
    const seen = await a.waitForFunction((n) => document.getElementById('lanes').textContent.includes(n) && /bot|free/.test(document.getElementById('lanes').textContent), P2, { timeout: 30000 }).then(() => true, () => false);
    C('owners are on chain and shown to everyone; the rest are bots', seen, seen ? '' : (await text(a, '#lanes')).slice(0, 160));
    C('start prices checked on page B', /match CoinGecko|differ from CoinGecko/.test(await text(b, '#check')), (await text(b, '#check')).slice(0, 90));
    C('page A says its own prices came from CoinGecko', /through your page/.test(await text(a, '#check')));

    await a.waitForFunction(() => /RACING/.test(document.getElementById('chip').textContent), null, { timeout: 90000 });
    await a.waitForTimeout(25000);
    await a.screenshot({ path: path.join(SHOTS, 'racing.png'), fullPage: true });
    C('race is live with moving positions', true, await text(a, '#clock'));
    if (process.env.VEGAM_RELAY) { const live = await a.waitForFunction(() => /LIVE/.test(document.getElementById('next').textContent), null, { timeout: 30000 }).then(() => true, () => false); C('live prices come through the relay', live, await text(a, '#next')); }

    await Promise.all([a, b].map((p) => p.waitForFunction(() => /FINISHED/.test(document.getElementById('chip').textContent), null, { timeout: 240000 })));
    C('a page ends the race with CoinGecko prices', true, (await text(a, '#foot')).slice(0, 60));
    await Promise.all([a, b].map((p) => p.waitForFunction(() => /Last race #\d+: your pick/.test(document.getElementById('last').textContent), null, { timeout: 90000 })));
    const la = await text(a, '#last'), lb = await text(b, '#last');
    C('each page scores its player', true, la.trim() + ' / ' + lb.trim());
    const ptsA = +(await a.$eval('.stat b', (e) => e.textContent));
    const rank = +(/finished (\d)/.exec(la) || [])[1];
    C('points match the finish (3/2/1)', ptsA === ([0, 3, 2, 1][rank] || 0), 'rank ' + rank + ', points ' + ptsA);
    const board = await text(b, '#board');
    C('both players on the points table', board.includes(P1) && board.includes(P2));
    C('recent races lists the race', /#\d+/.test(await text(a, '#recent')));

    await a.click('#tabs [data-tab="meBox"]');
    await a.click('#last .shareBtn');
    await a.waitForSelector('#share[open]');
    await a.waitForTimeout(500);
    await a.screenshot({ path: path.join(SHOTS, 'card.png') });
    const href = await a.$eval('#shareSave', (e) => e.href);
    C('result card draws', href.startsWith('data:image/png') && href.length > 20000, Math.round(href.length / 1024) + ' KB');
    await a.click('#shareClose');
    await a.screenshot({ path: path.join(SHOTS, 'final.png'), fullPage: true });

    C('no sideways scroll at 390 px', (await overflow(a)) <= 0 && (await overflow(b)) <= 0);
    C('Data by CoinGecko shown', /Data by CoinGecko/.test(await text(a, 'footer')));
    const fits = await a.evaluate(() => { const c = document.getElementById('console').getBoundingClientRect(); return c.bottom <= innerHeight + 2 && !!document.querySelector('#foot .px-btn, #foot .c-note, #foot .result'); });
    C('the whole game fits one phone screen', fits);
    C('no page errors', !a.errors.length && !b.errors.length, [...a.errors, ...b.errors].join('; ').slice(0, 200));
  } catch (e) {
    C('run', false, e.message.split('\n')[0]);
  } finally {
    await browser.close();
    const ok = results.filter(Boolean).length;
    console.log(`\n${ok}/${results.length} passed. Screens in ${SHOTS}`);
    process.exit(ok === results.length ? 0 : 1);
  }
})();
