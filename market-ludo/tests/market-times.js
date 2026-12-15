'use strict';
// Advanced race times, end to end on the devnet rollup: a new player sets 15 s to join and 30 s of racing with the
// Advanced buttons, starts a race, and the race on chain uses those times, finishes and is scored.
// usage: VEGAM_RELAY=... node market-ludo/tests/market-times.js [url]
const path = require('path'), crypto = require('crypto');
const { chromium } = require('playwright');
const URL = process.argv[2] || 'file://' + path.resolve(__dirname, '..', 'index.html');
const NAME = 'mt_' + crypto.randomBytes(3).toString('hex'), PASS = crypto.randomBytes(18).toString('base64url') + '#Q7';
const results = [];
const C = (name, ok, detail = '') => { results.push(ok); console.log(`${(ok ? 'PASS' : 'FAIL').padEnd(6)} ${name}${detail ? ' | ' + detail : ''}`); };
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  try {
    const p = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
    const errors = []; p.on('pageerror', (e) => errors.push(e.message));
    if (process.env.VEGAM_RELAY) await p.addInitScript((r) => { globalThis.SMARAN_CONFIG = { vegamRelay: r }; }, process.env.VEGAM_RELAY);
    await p.goto(URL); await p.waitForSelector('#lfStartMarket', { timeout: 90000 }); await p.click('#lfStartMarket');
    await p.waitForSelector('#mkSignIn', { timeout: 60000 }); await p.click('#mkSignIn');
    await p.waitForSelector('#lfForm'); await p.click('#lfTabNew');
    await p.fill('#lfName', NAME); await p.fill('#lfPass', PASS); await p.fill('#lfConfirm', PASS); await p.click('#lfSubmit');
    await p.waitForFunction(() => !document.querySelector('#mkSignIn'), null, { timeout: 180000 });
    await p.waitForFunction(() => { const S = globalThis.VegamMarket.state; return S.stage === 'lobby' && S.lobby.length >= 2 && !S.busy; }, null, { timeout: 15 * 60000 });
    { const n = await p.$('#mkNext'); if (n) await n.click().catch(() => {}); }
    await p.click('#mkAdvBtn');
    const tap = async (sel, n) => { for (let i = 0; i < n; i++) { if (await p.$eval(sel, (b) => b.disabled)) break; await p.click(sel); } };
    await tap('[data-time="join-"]', 8); await tap('[data-time="join+"]', 1); // 10 s, then 15 s
    await tap('[data-time="race-"]', 8); await tap('[data-time="race+"]', 1); // 20 s, then 30 s
    const shown = await p.$eval('#mkAdvanced', (e) => e.textContent);
    C('Advanced sets 15 s to join and 30 s of racing', /15 s/.test(shown) && /30 s/.test(shown), shown.replace(/\s+/g, ' ').slice(0, 80));
    await p.click('#mkRow0'); await p.click('#mkGo');
    await p.waitForFunction(() => globalThis.VegamMarket.myIndex() === 0, null, { timeout: 120000 });
    const r = await p.evaluate(() => { const r = globalThis.VegamMarket.state.round; return { join: r.lock - r.open, race: r.end - r.lock }; });
    C('the race on chain uses those times', r.join === 15 && r.race === 30, JSON.stringify(r));
    const t0 = Date.now();
    await p.waitForFunction(() => { const S = globalThis.VegamMarket.state; return S.me && !S.me.pending && S.round && S.round.phase === 'closed' && S.me.last === S.round.id; }, null, { timeout: 300000 });
    C('the quick race finishes and is scored', true, `${Math.round((Date.now() - t0) / 1000)} s after the start`);
    C('the results card shows', !!(await p.waitForSelector('#mkResults', { timeout: 60000 }).catch(() => null)));
    await p.screenshot({ path: '/tmp/market-times.png' });
    C('no page errors', !errors.length, errors.join('; ').slice(0, 200));
  } catch (e) { C('run', false, e.message.split('\n')[0]); }
  finally { await browser.close().catch(() => {}); const ok = results.filter(Boolean).length; console.log(`\n${ok}/${results.length} passed`); process.exit(ok === results.length ? 0 : 1); }
})();
