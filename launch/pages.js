'use strict';
// Builds the page set for another network (the mainnet rehearsal, mainnet) from the Devnet pages in this repository:
// the home page, the login page, the sign-in window and Ludo Freeflow, plus Magic Over when the network file names its
// programs (GAME, BOARD, PLAY; rehearsal only for now). The Devnet pages are not changed.
//
// What it does to each copy:
//   - puts the network's settings (SMARAN_CONFIG) at the top of the page, before Smaran's code reads them
//   - leaves out the apps that are not on this network (their programs are "none" in the network file)
//   - points the public match counter at this network's Ludo tables
//   - for mainnet only: changes the Devnet wording, and stops if any "Devnet" or "test network" is left on a page
// Every text change must find its text exactly where expected, so a page edited later stops the build instead of
// shipping half-changed.
//
// usage: node launch/pages.js <network.json> <output folder> [--offline]
//   network.json: the same file netgen.py and setup.js read (see MAINNET.md), plus:
//     "network": "mainnet" or a name such as "rehearsal" (anything but "mainnet" keeps the Devnet wording)
//     "genesis": the network's genesis hash. It is part of every Smaran account key, so it must be right.
//     "siteUrl": where this page set will be served, ending in "/" (required for mainnet)
//   --offline: skip the live check of the genesis hash and the fee vault
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const web3 = require(require.resolve('@solana/web3.js', { paths: [__dirname, path.join(ROOT, 'programs/save-fund/refill')] }));
const { PublicKey } = web3;

const args = process.argv.slice(2);
if (args.length < 2) { console.error('usage: node launch/pages.js <network.json> <output folder> [--offline]'); process.exit(2); }
const net = JSON.parse(fs.readFileSync(args[0], 'utf8'));
const OUT = path.resolve(args[1]);
const OFFLINE = args.includes('--offline');
const has = k => net[k] && net[k] !== 'none';
for (const k of ['network', 'genesis', 'baseUrl', 'erUrl', 'PUBLIC_ROLLUP', 'VRF_QUEUE_PUBLIC', 'REGISTRY', 'LUDO'])
  if (!has(k)) throw new Error(`${args[0]} has no ${k}`);
const M = net.network === 'mainnet';
if (M && !/^https:\/\/.+\/$/.test(net.siteUrl || '')) throw new Error('mainnet needs "siteUrl": the https address the pages will be served from, ending in /');
if (M && /devnet|testnet/i.test(net.baseUrl + net.erUrl)) throw new Error('mainnet settings point at a test network RPC');
const relOut = path.relative(ROOT, OUT);
if (!relOut.startsWith('..') && !path.isAbsolute(relOut) && !relOut.split(path.sep)[0].startsWith('site-'))
  throw new Error('write the pages outside the repository, or to a site-<name> folder in it (ignored by git)');

const DELEGATION = new PublicKey('DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh');
const pda = (seeds, program) => PublicKey.findProgramAddressSync(seeds, program)[0].toBase58();
const LUDO = new PublicKey(net.LUDO);
const config = {
  network: net.network,
  genesis: net.genesis,
  baseUrl: net.baseUrl,
  erUrl: net.erUrl,
  registryProgram: new PublicKey(net.REGISTRY).toBase58(),
  erValidator: new PublicKey(net.PUBLIC_ROLLUP).toBase58(),
  erFeeVault: pda([Buffer.from('magic-fee-vault'), new PublicKey(net.PUBLIC_ROLLUP).toBuffer()], DELEGATION),
  ludoProgram: LUDO.toBase58(),
  vrfQueue: new PublicKey(net.VRF_QUEUE_PUBLIC).toBase58(),
};
const tables = Array.from({ length: 8 }, (_, i) => pda([Buffer.from('lf-table'), Buffer.from([i])], LUDO));
// Magic Over: its game, leaderboard and relic programs on the private rollup
const MO = ['GAME', 'BOARD', 'PLAY'].every(has);
if (!MO && ['GAME', 'BOARD', 'PLAY'].some(has)) throw new Error('Magic Over needs GAME, BOARD and PLAY together');
if (MO && M) throw new Error("Magic Over's mainnet page is not ready yet (its Devnet wording and other apps' relics). Set GAME, BOARD and PLAY to \"none\" for now.");
let moBoard = null;
if (MO) {
  for (const k of ['PRIVATE_ROLLUP', 'teeUrl']) if (!has(k)) throw new Error(`${args[0]} has no ${k} (needed for Magic Over)`);
  moBoard = pda([Buffer.from('mo-board'), Buffer.from([0])], new PublicKey(net.BOARD));
  Object.assign(config, {
    magicOverProgram: new PublicKey(net.GAME).toBase58(),
    leaderboardProgram: new PublicKey(net.BOARD).toBase58(),
    leaderboardAddress: moBoard,
    playProgram: new PublicKey(net.PLAY).toBase58(),
    teeUrl: net.teeUrl,
    teeValidator: new PublicKey(net.PRIVATE_ROLLUP).toBase58(),
    teeFeeVault: pda([Buffer.from('magic-fee-vault'), new PublicKey(net.PRIVATE_ROLLUP).toBuffer()], DELEGATION),
  });
}

// Apps that need programs this network does not have. Their links and cards are left out.
const OTHER_APPS = ['eternalbliss', 'smaranworld', 'streaks', ...(MO ? [] : ['magic-over'])];
const APP_NAMES = MO ? 'Magic Over and Ludo Freeflow' : 'Ludo Freeflow';
const NET = M ? 'Solana' : 'Solana Devnet';

// One exact change: `find` must occur `times` times (default once), or the build stops.
function swap(text, find, repl, label, times = 1) {
  const n = text.split(find).length - 1;
  if (n !== times) throw new Error(`${label}: expected ${times} of ${JSON.stringify(find.slice(0, 70))}, found ${n}`);
  return text.split(find).join(repl);
}
function dropAppItems(text, prefix, label) {
  let n = 0;
  for (const app of OTHER_APPS) {
    const rx = new RegExp(`\\n\\s*<li><a href="${prefix}${app}/index\\.html">[\\s\\S]*?</li>`, 'g');
    text = text.replace(rx, () => (n++, ''));
  }
  if (n !== OTHER_APPS.length) throw new Error(`${label}: expected ${OTHER_APPS.length} app items to leave out, found ${n}`);
  return text;
}
function injectConfig(text, label) {
  const tag = '<meta charset="utf-8">';
  const block = `${tag}\n<script data-source="network">globalThis.SMARAN_CONFIG = Object.freeze(${JSON.stringify(config)});</script>`;
  return swap(text, tag, block, label);
}
// The public counter: only this network's Ludo tables.
function totals(text, label) {
  const start = text.indexOf('<script data-source="public-totals.js">');
  if (start < 0) throw new Error(`${label}: no public-totals.js block`);
  const end = text.indexOf('</script>', start);
  let js = text.slice(start, end);
  const m = js.match(/const metrics = (\{[\s\S]*?\n\});/);
  if (!m) throw new Error(`${label}: metrics not found`);
  const metrics = JSON.parse(m[1]);
  if (!metrics['ludo-freeflow']) throw new Error(`${label}: no ludo-freeflow metric`);
  const ludo = metrics['ludo-freeflow'];
  ludo[2] = tables;
  const keep = { 'ludo-freeflow': ludo };
  if (MO) { if (!metrics['magic-over']) throw new Error(`${label}: no magic-over metric`); keep['magic-over'] = metrics['magic-over']; keep['magic-over'][2] = [moBoard]; }
  js = js.replace(m[1], JSON.stringify(keep, null, 2));
  js = swap(js, 'latest confirmed Devnet saves', M ? 'latest confirmed saves' : 'latest confirmed Devnet saves', label);
  js = swap(js, "' · Devnet, '", M ? "' · '" : "' · Devnet, '", label);
  return text.slice(0, start) + js + text.slice(end);
}
// Words the Smaran library itself can show, in the copy inlined into a page (mainnet only).
function libraryWords(text, label) {
  if (!M) return text;
  text = swap(text, 'and Solana Devnet could not be reached', 'and Solana could not be reached', label);
  return swap(text, "'Solana devnet (last commit)'", "'Solana (last commit)'", label);
}
const connectUrl = 'https://ch4itu.github.io/Smaran/login/connect.js';

const PAGES = {
  'index.html': (t, L) => {
    t = injectConfig(t, L);
    t = swap(t, 'One username and password for every app here: four games and a daily habit app.',
      `One username and password for the apps here, starting with ${APP_NAMES}.`, L);
    t = swap(t, 'The Smaran Save Fund helps cover saves to Solana Devnet.">', `The Smaran Save Fund helps cover saves to ${NET}.">`, L);
    t = t.replace(/<p class="lede">Works today in five apps: [\s\S]*?<\/p>/, () => '<p class="lede">Works today in ' +
      (MO ? '<a href="magic-over/index.html">Magic Over</a> and ' : '') + '<a href="ludo-freeflow/index.html">Ludo Freeflow</a>. More apps will follow, and other apps can add it.</p>');
    if (!t.includes('Works today in <a href="' + (MO ? 'magic-over' : 'ludo-freeflow'))) throw new Error(`${L}: the "Works today" line was not found`);
    t = swap(t, 'Play cricket on your laptop, see the relic you won in another game on your phone, or use the same login to keep a daily habit.',
      'Start a match on your laptop and carry on from your phone with the same account.', L);
    t = swap(t, 'in the featured Devnet apps.', M ? 'in the featured apps.' : 'in the featured Devnet apps.', L);
    t = dropAppItems(t, '', L);
    t = swap(t, 'A demo on a test network (Solana Devnet). Relics are earned in play and can be gifted. The featured apps offer no marketplace or betting.',
      M ? 'Running on Solana mainnet. The featured apps offer no marketplace or betting.'
        : 'A rehearsal on a test network (Solana Devnet). The featured apps offer no marketplace or betting.', L);
    return totals(t, L);
  },
  'login/index.html': (t, L) => {
    t = injectConfig(t, L);
    t = swap(t, 'sign you in to Magic Over, EternalBliss, SmaranWorld, Ludo Freeflow and Smaran Streaks, on a phone or a computer.',
      `sign you in to ${APP_NAMES} and to every app that adds Smaran, on a phone or a computer.`, L);
    t = swap(t, 'A relic you win in Magic Over is stored on Solana under that key, so EternalBliss and SmaranWorld show it too.',
      MO ? 'A relic you win in Magic Over is stored on Solana under that key.' : 'Your place on the Ludo leaderboard is kept on Solana under that key.', L);
    t = swap(t, 'helps cover saves to Solana Devnet by', `helps cover saves to ${NET} by`, L);
    t = dropAppItems(t, '../', L);
    if (M) {
      t = swap(t, '<li><b>Solana Devnet today:</b> a test network, which can be reset.</li>',
        '<li><b>Solana mainnet.</b> Accounts made in the earlier free trial version do not carry over: create a new one here.</li>', L);
      t = swap(t, connectUrl, net.siteUrl + 'login/connect.js', L);
    }
    return libraryWords(t, L);
  },
  'login/signin.html': (t, L) => {
    t = injectConfig(t, L);
    t = swap(t, 'helps cover saves to Solana Devnet.</p>', `helps cover saves to ${NET}.</p>`, L);
    return libraryWords(t, L);
  },
  'ludo-freeflow/index.html': (t, L) => {
    t = injectConfig(t, L);
    t = swap(t, " * Program 2i2REZWzDeAqKuJBEypH9fBtVZB6jmZbBRX7YH4fiETp on Solana Devnet, tables delegated to devnet-as.magicblock.app.\n",
      ' * Program and network: SMARAN_CONFIG at the top of this page (written by launch/pages.js).\n', L);
    if (M) {
      t = swap(t, "on Solana's test network, running on MagicBlock", 'on Solana, running on MagicBlock', L);
      t = swap(t, 'Solana Devnet · MagicBlock rollup.', 'Solana · MagicBlock rollup.', L);
    }
    t = libraryWords(t, L);
    return totals(t, L);
  },
};
if (MO) PAGES['magic-over/index.html'] = (t, L) => totals(injectConfig(t, L), L);
const COPY = ['login/connect.js', 'media/apps/ludo-freeflow.gif', 'media/apps/ludo-freeflow.png', ...(MO ? ['media/apps/magic-over.gif', 'media/apps/magic-over.png'] : []), 'LICENSE', 'THIRD_PARTY_NOTICES.md'];

// Visible text: the page without its scripts and styles.
const visible = html => html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ');

async function rpc(url, method, params = []) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  const j = await r.json();
  if (j.error) throw new Error(`${method} on ${url}: ${j.error.message}`);
  return j.result;
}

(async () => {
  if (!OFFLINE) {
    const g = await rpc(net.baseUrl, 'getGenesisHash');
    if (g !== net.genesis) throw new Error(`${net.baseUrl} has genesis ${g}, but the network file says ${net.genesis}`);
    const v = await rpc(net.erUrl, 'getIdentity');
    if (v.identity !== config.erValidator) throw new Error(`${net.erUrl} is validator ${v.identity}, not ${config.erValidator}`);
    const vault = await rpc(net.baseUrl, 'getAccountInfo', [config.erFeeVault, { encoding: 'base64' }]);
    if (!vault.value) console.log(`note: the rollup's fee vault ${config.erFeeVault} does not exist on ${net.baseUrl} yet`);
  }
  fs.mkdirSync(OUT, { recursive: true });
  const problems = [];
  for (const [rel, build] of Object.entries(PAGES)) {
    const out = build(fs.readFileSync(path.join(ROOT, rel), 'utf8'), rel);
    if (M) {
      const left = visible(out).match(/.{0,40}(devnet|test network).{0,40}/ig);
      if (left) problems.push(`${rel}: Devnet wording left: ${left.join(' | ')}`);
    }
    for (const app of OTHER_APPS) if (visible(out).includes(`${app}/index.html`)) problems.push(`${rel}: still links to ${app}`);
    for (const [, ref] of visible(out).matchAll(/(?:href|src|srcset)="([^"#?:]+)"/g)) {
      const target = path.join(path.dirname(rel), ref);
      if (!PAGES[target] && !COPY.includes(target)) problems.push(`${rel}: link to ${ref} is not in this page set`);
    }
    fs.mkdirSync(path.join(OUT, path.dirname(rel)), { recursive: true });
    fs.writeFileSync(path.join(OUT, rel), out);
    console.log(`wrote ${rel}`);
  }
  for (const rel of COPY) {
    fs.mkdirSync(path.join(OUT, path.dirname(rel)), { recursive: true });
    fs.copyFileSync(path.join(ROOT, rel), path.join(OUT, rel));
  }
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  console.log(`\n${net.network} pages in ${OUT}${MO ? ' (with Magic Over)' : ''}\nsettings: ${JSON.stringify(config, null, 2)}\nLudo tables counted: ${tables.length}`);
})().catch(e => { console.error(e.message || e); process.exit(1); });
