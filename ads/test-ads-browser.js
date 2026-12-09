'use strict';
// The ads dashboard and the game, end to end on Devnet, against a throwaway copy of programs/ads whose owner is a test
// account (built with --features test-owner): the real program only lets the owner's own account change the ads.
// usage: ADS_TEST=<json file with NAME, PASS of the owner> node ads/test-ads-browser.js <test program> <test ads account>
// Checks: the dashboard shows the current ads to anyone; a non-owner can't sign in to edit; the owner edits, sees the
// preview change, saves with no SOL; the account then holds the new ads; Sector Siege draws them on its boards.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { chromium, devices } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../ludo-freeflow/tests'), __dirname] }));
const [PROGRAM, ACCOUNT] = process.argv.slice(2);
const OWNER = JSON.parse(fs.readFileSync(process.env.ADS_TEST, 'utf8'));
const results = [];
const C = (name, ok, detail = '') => { results.push(ok); console.log(`${(ok ? 'PASS' : 'FAIL').padEnd(6)} ${name}${detail ? ' | ' + detail : ''}`); };
const OVR = `globalThis.SMARAN_ADS_CONFIG = ${JSON.stringify({ program: PROGRAM, accounts: { siege: ACCOUNT } })};`;
const TITLE = 'TEST AD ' + crypto.randomBytes(2).toString('hex').toUpperCase();

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  await ctx.addInitScript(OVR);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, 'index.html'));
  await p.waitForFunction(() => /players see|built-in/.test(document.getElementById('state').textContent), null, { timeout: 60000 });
  C('anyone sees the ads as players see them, read-only', await p.evaluate(() => document.querySelectorAll('.ad').length > 0 && document.querySelector('.ad input').disabled), await p.textContent('#state'));
  // a non-owner: a fresh account is refused
  const other = 'adx_' + crypto.randomBytes(3).toString('hex'), opass = crypto.randomBytes(18).toString('base64url') + '#Q7';
  await p.evaluate(async ([n, pw]) => { await Smaran.signUp({ name: n, passphrase: pw }); }, [other, opass]);
  await p.click('#start'); await p.fill('#name', other); await p.fill('#pass', opass); await p.click('#submit');
  await p.waitForFunction(() => /not the ads owner/.test(document.getElementById('signAlert').textContent), null, { timeout: 120000 }).catch(() => {});
  C('a non-owner is refused', /not the ads owner/.test(await p.textContent('#signAlert')) && await p.isVisible('#out'), await p.textContent('#signAlert'));
  await p.click('#cancel');
  // the owner
  await p.click('#start'); await p.fill('#name', OWNER.NAME); await p.fill('#pass', OWNER.PASS); await p.click('#submit');
  await p.waitForFunction(() => !document.getElementById('bar').hidden, null, { timeout: 120000 });
  C('the owner signs in and can edit', await p.evaluate(() => !document.querySelector('.ad input').disabled));
  const before = await p.evaluate(() => document.getElementById('b0').toDataURL());
  await p.fill('#f0title', TITLE); await p.fill('#f0line', 'Saved from the dashboard.');
  C('the preview changes as the owner types', before !== await p.evaluate(() => document.getElementById('b0').toDataURL()));
  C('the page shows unsaved changes', /Not saved yet/.test(await p.textContent('#bytes')), await p.textContent('#bytes'));
  await p.uncheck('#f2on');
  await p.screenshot({ path: '/tmp/ads-dashboard.png' });
  const t0 = Date.now(); await p.click('#save');
  await p.waitForFunction(() => /^Saved/.test(document.getElementById('state').textContent) || document.getElementById('saveAlert').textContent, null, { timeout: 90000 });
  C('saving works with no SOL', /^Saved/.test(await p.textContent('#state')), `${await p.textContent('#state')} ${await p.textContent('#saveAlert')} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  const onchain = await p.evaluate(async () => SmaranAds.decode(await SmaranAds.readAccount(SmaranAds.ACCOUNTS.siege, SmaranAds.ER)));
  C('the account holds the new ads', onchain && onchain.ads[0].title === await p.evaluate(() => document.getElementById('f0title').value) && onchain.ads[2].on === false, JSON.stringify(onchain && onchain.ads.map(a => a.title + (a.on ? '' : ' (off)'))));
  // the game: Sector Siege reads the account and draws the switched-on ads
  const g = await ctx.newPage(); g.on('pageerror', e => errs.push('siege ' + e.message));
  await g.goto('file://' + path.resolve(__dirname, '../sector-siege/index.html'));
  await g.waitForFunction(t => globalThis.SS_BILLBOARDS && SS_BILLBOARDS.ads[0] === t, TITLE, { timeout: 60000 }).catch(() => {});
  const shown = await g.evaluate(() => SS_BILLBOARDS.ads);
  C('Sector Siege shows the new ads, without the switched-off one', shown[0] === TITLE && !shown.includes(onchain.ads[2].title), JSON.stringify(shown));
  C('no page errors', !errs.length, errs.slice(0, 3).join(' / '));
  await b.close();
  const fails = results.filter(r => !r).length;
  console.log(`\n${results.length - fails} of ${results.length} passed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
