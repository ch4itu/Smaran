'use strict';
// The armory (programs/armory) and won items in the siege program, in a real browser on MagicBlock's devnet rollup.
//   1. Against a throwaway copy of the armory built with --features test-points (every pilot gets 8 free points, so a
//      claim needs no matches first): a new pilot signs in from the Hangar, claims Titan and the railgun, cannot claim a
//      third item or the same one twice, and the Hangar shows Titan as theirs.
//   2. Against the real armory: the same pilot has no wins, so a claim is refused; a room opened with Titan is refused
//      by the siege program (24), which read the pilot's armory shard and found the item not owned; with Vanguard the
//      room opens. Nothing is written anywhere but the rollup; the test pilot's password lives only in memory.
// usage: SS_TEST_ARMORY=<test copy address> node armory-browser.js [page url]
const path = require('path'), crypto = require('crypto');
const { chromium } = require('playwright');
const URL = process.argv[2] || 'file://' + path.resolve(__dirname, '..', 'index.html');
const TEST_ARMORY = process.env.SS_TEST_ARMORY;
if (!TEST_ARMORY) { console.error('set SS_TEST_ARMORY to the test-points copy of programs/armory'); process.exit(2); }
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const NAME = 'ar_' + crypto.randomBytes(3).toString('hex'), PASS = crypto.randomBytes(18).toString('base64url') + '#Q7';
const results = [];
const C = (name, ok, detail = '') => { results.push(ok); console.log(`${(ok ? 'PASS' : 'FAIL').padEnd(6)} ${name}${detail ? ' | ' + detail : ''}`); };

async function page(browser, armory) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const p = await ctx.newPage(); p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  await p.addInitScript(a => { localStorage.setItem('ss-menu-v1', '1'); if (a) globalThis.SIEGE_CONFIG = { armory: a }; }, armory);
  await p.goto(URL, { waitUntil: 'load' });
  await p.waitForFunction(() => globalThis.SiegeChain && globalThis.SS_ARMORY && document.querySelector('#ssHome [data-act=hangar]'), null, { timeout: 60000 });
  return p;
}
async function signInFromHangar(p, create) {
  await p.click('#ssHome [data-act=hangar]');
  await p.click('#ssHome [data-act=hsign]');
  await p.waitForSelector('#ssSmaran[open]');
  if (create) await p.click('#ssTabNew');
  await p.fill('#ssName', NAME); await p.fill('#ssPass', PASS);
  if (create) await p.fill('#ssConfirm', PASS);
  await p.click('#ssGo');
  await p.waitForFunction(() => SiegeChain.player, null, { timeout: 240000 });
  // the profile is made at sign-in; the armory needs its group and record
  return p.waitForFunction(async () => { const s = await SiegeChain.armory.read(); return s && s.group !== null; }, null, { timeout: 90000, polling: 2000 }).then(() => true, () => false);
}
const claim = (p, id) => p.evaluate(id => SiegeChain.armory.claim(id).then(s => ({ ok: true, owned: s.owned }), e => ({ ok: false, msg: e.message })), id);

(async () => {
  const browser = await chromium.launch({ args: ARGS });
  // ---- 1. the test copy: free points
  const a = await page(browser, TEST_ARMORY);
  C('a new pilot signs in from the Hangar and gets a profile', await signInFromHangar(a, true), NAME);
  let r = await claim(a, 'titan');
  C('claims Titan', r.ok && r.owned.includes('titan'), JSON.stringify(r));
  r = await claim(a, 'railgun');
  C('claims the railgun', r.ok && r.owned.includes('railgun') && r.owned.includes('titan'), JSON.stringify(r));
  r = await claim(a, 'spectre');
  C('8 points are two items: a third is refused', !r.ok && /Not enough wins/.test(r.msg), r.msg);
  r = await claim(a, 'titan');
  C('an owned item cannot be claimed again', !r.ok && /already own/.test(r.msg), r.msg);
  await a.waitForTimeout(800);
  const h = await a.evaluate(() => ({ chain: SS_ARMORY.chain, titan: SS_ARMORY.owns('titan'), spectre: SS_ARMORY.owns('spectre'), lock: !!document.querySelector('#ssHome .chip[data-v=titan] em'), prim: SS_ARMORY.primaries() }));
  C('the Hangar shows Titan and the railgun as owned', h.titan && !h.spectre && !h.lock && h.prim.includes('railgun'), JSON.stringify(h));
  await a.click('#ssHome [data-v=titan]'); await a.click('#ssHome [data-act=usemech]');
  C('Titan can be used', await a.evaluate(() => SS_ARMORY.mine) === 'titan');
  await a.screenshot({ path: '/tmp/armory-claimed.png' });
  C('no page errors (test copy)', a.errors.length === 0, a.errors.join(' | '));
  await a.context().close();

  // ---- 2. the real armory: no wins, nothing owned; the siege program refuses a won item
  const b = await page(browser, null);
  await signInFromHangar(b, false);
  const st = await b.evaluate(() => SiegeChain.armory.read());
  C('the real armory: a new pilot owns nothing', st && st.owned.length === 0 && st.points === 0, JSON.stringify(st));
  r = await claim(b, 'titan');
  C('the real armory: a claim without wins is refused', !r.ok && /Not enough wins/.test(r.msg), r.msg);
  // what the siege program says to a seat with Titan: simulate Open with this pilot's real armory shard
  const sim = await b.evaluate(async ([shardOk]) => {
    const W = solanaWeb3, conn = new W.Connection('https://devnet-as.magicblock.app', 'confirmed');
    const prog = new W.PublicKey(SiegeChain.program), armory = new W.PublicKey('GDJRPvRNp1tgbsWbzRp7HGDG8YSjjCrMibTfihprQrq2');
    const st = await SiegeChain.armory.read();
    const shard = W.PublicKey.findProgramAddressSync([new TextEncoder().encode('ss-armory'), Uint8Array.of(st.group)], armory)[0];
    const out = {};
    for (const [tag, b0, extra] of [['titan', 1 << 4, shardOk ? shard : null], ['titan, no shard', 1 << 4, null], ['vanguard', 0, null]]) {
      const kp = W.Keypair.generate(), arena = SiegeChain.arenas[7];
      const name = new TextEncoder().encode('t');
      const data = Uint8Array.of(2, 7, ...new TextEncoder().encode('ZZT9Q1'), 0, 0, 1, 1, 0, b0, 0, 0, ...kp.publicKey.toBytes(), name.length, ...name);
      const keys = [{ pubkey: kp.publicKey, isSigner: true, isWritable: true }, { pubkey: new W.PublicKey(arena), isSigner: false, isWritable: true }];
      if (extra) keys.push({ pubkey: extra, isSigner: false, isWritable: false });
      const tx = new W.Transaction().add(new W.TransactionInstruction({ programId: prog, keys, data }));
      tx.feePayer = kp.publicKey; tx.recentBlockhash = (await conn.getLatestBlockhash()).blockhash; tx.sign(kp);
      const res = await conn.simulateTransaction(tx);
      out[tag] = { err: JSON.stringify(res.value.err), logs: (res.value.logs || []).filter(l => /siege:/.test(l)).join(' / ') };
    }
    return out;
  }, [true]);
  C('the siege program reads the shard and refuses Titan the pilot has not won (24)', /Custom":24/.test(sim.titan.err) && /item not owned/.test(sim.titan.logs), JSON.stringify(sim.titan));
  C('without the shard Titan is refused too', /Custom":24/.test(sim['titan, no shard'].err) && /no armory shard/.test(sim['titan, no shard'].logs), JSON.stringify(sim['titan, no shard']));
  C('Vanguard needs nothing: the arena opens (simulated, nothing kept)', sim.vanguard.err === 'null' || /Custom":17/.test(sim.vanguard.err), JSON.stringify(sim.vanguard));
  C('no page errors (real armory)', b.errors.length === 0, b.errors.join(' | '));
  await browser.close();
  console.log(`\n${results.filter(Boolean).length} of ${results.length} passed.`);
  process.exit(results.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
