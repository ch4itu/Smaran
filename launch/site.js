'use strict';
// Builds the page set for one network (mainnet, or the rehearsal network) from the Devnet pages in this repository:
// Smaran sign-in (login/) and Ludo Freeflow, each with the network's settings (SMARAN_CONFIG) put first in its <head>,
// and the Devnet wording changed. Only public addresses go in. The pages are otherwise the same files, so a page set
// is rebuilt after every change to the Devnet pages, and checked with --check.
//
// usage: node launch/site.js <network.json> <name> <out dir> [--check]
//   network.json: the file launch/netgen.py reads (launch/mainnet.json); name: mainnet or rehearsal
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const W = require(path.join(ROOT, 'programs/save-fund/refill/node_modules/@solana/web3.js'));
const [file, name, outDir] = process.argv.slice(2);
if (!file || !name || !outDir) { console.error('usage: node launch/site.js <network.json> <name> <out dir> [--check]'); process.exit(2); }
const CHECK = process.argv.includes('--check');
const net = JSON.parse(fs.readFileSync(file, 'utf8'));
const GENESIS = { mainnet: '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d', rehearsal: 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG' }[name];
if (!GENESIS) { console.error('name must be mainnet or rehearsal'); process.exit(2); }
const DELEGATION = new W.PublicKey('DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh');
const feeVault = W.PublicKey.findProgramAddressSync([Buffer.from('magic-fee-vault'), new W.PublicKey(net.PUBLIC_ROLLUP).toBuffer()], DELEGATION)[0].toBase58();
const cfg = {
  network: name, genesis: GENESIS, baseUrl: net.baseUrl, erUrl: net.erUrl,
  registryProgram: net.REGISTRY, erValidator: net.PUBLIC_ROLLUP, erFeeVault: feeVault,
  ludoProgram: net.LUDO, vrfQueue: net.VRF_QUEUE_PUBLIC,
};
// Market Ludo, when the network has it. Its price relay watches one board, so it is off until one runs for this network.
const MARKET = net.VEGAM && net.VEGAM !== 'none';
// Carrom, its page and its card, ships only where its program is: a game still being tested stays off mainnet
const CARROM = net.CARROM && net.CARROM !== 'none';
// the front page lists only the apps this network has: without Market Ludo its card goes and Ludo Freeflow takes the wide place
// the arcade's own icon (the broken ladder: logo.svg, and logo-tab.svg for small sizes) in every page's tab, instead of the gateway's: inline, so each page
// still stands alone; favicon.ico and apple-touch-icon.png beside them for browsers that ask for the files
const ICON_PNG = fs.readFileSync(path.join(__dirname, 'favicon-32.png')).toString('base64');
const ICON_SVG = fs.readFileSync(path.join(__dirname, 'logo-tab.svg'), 'utf8').replace(/"/g, "'").replace(/#/g, '%23');
const LOGO = fs.readFileSync(path.join(__dirname, 'logo.svg'), 'utf8').replace(' xmlns="http://www.w3.org/2000/svg"', ' aria-hidden="true"');
const ICON = `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${ICON_SVG}">\n<link rel="icon" type="image/png" sizes="32x32" href="data:image/png;base64,${ICON_PNG}">\n<link rel="apple-touch-icon" href="UP/apple-touch-icon.png">`;
// the picture a shared link shows (X, Telegram, WhatsApp)
function withCard(s) {
  const end = s.indexOf('</head>'), title = (s.match(/<title>([^<]*)<\/title>/) || [])[1];
  if (!MAINNET || !title || s.includes('property="og:image"')) return s;
  const q = title.replace(/"/g, '&quot;');
  return s.slice(0, end) + `<meta property="og:title" content="${q}"><meta property="og:image" content="https://foreverarcade.ar.io/share.png"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${q}"><meta name="twitter:image" content="https://foreverarcade.ar.io/share.png">\n` + s.slice(end);
}
function withIcon(rel, s) {
  s = withCard(s);
  if (/<link rel="(shortcut )?icon"/.test(s)) return s;
  const end = s.indexOf('</head>');
  if (end < 0) { console.error(`${rel}: no </head> for the icon`); process.exit(1); }
  return s.slice(0, end) + ICON.replace('UP/', '../'.repeat(rel.split('/').length - 1)) + '\n' + s.slice(end);
}
function homePage(html) {
  html = html.replace('NET_LABEL', MAINNET ? 'Solana mainnet' : `Test network: ${name}`);
  // Svarga's card only where Svarga is built (networks with relics and SmaranWorld)
  if (!WORLD) html = html.replace(/  <a class="stage"[\s\S]*?<\/a>\n/, '').replace('<a class="btn" href="svarga/">Walk in the city</a>', '');
  if (!CARROM) {
    const c = /    <a class="app t-carrom pic"[\s\S]*?<\/a>\n/;
    if (!c.test(html)) throw new Error('front page: Carrom card not found');
    html = html.replace(c, '').replace("  .t-carrom .tag { background: #8a4b2c; } .t-carrom .go { color: #8a4b2c; }\n", '').replace('.t-ludo.pic .show, .t-carrom.pic .show { aspect', '.t-ludo.pic .show { aspect').replace('.t-ludo.pic, .t-carrom.pic {', '.t-ludo.pic {').replace('.t-ludo.pic .show, .t-carrom.pic .show { border', '.t-ludo.pic .show { border').replace('.t-ludo.pic .txt, .t-carrom.pic .txt {', '.t-ludo.pic .txt {');
  }
  if (MARKET) return html;
  const card = /    <a class="app t-market wide"[\s\S]*?<\/a>\n/;
  if (!card.test(html)) throw new Error('front page: Market Ludo card not found');
  return html.replace(card, '').replace('<a class="app t-ludo pic"', '<a class="app t-ludo pic wide"');
}
if (MARKET) Object.assign(cfg, { vegamProgram: net.VEGAM, vegamRelay: net.vegamRelay || '' });
// Relics (SMARAN PLAY, on the public rollup on these networks) and SmaranWorld, when the network has them
const WORLD = net.PLAY && net.PLAY !== 'none' && net.CITY && net.CITY !== 'none';
if (WORLD) Object.assign(cfg, { playProgram: net.PLAY, playPublic: true, cityProgram: net.CITY, smaranWorldUrl: '../smaranworld/' });
// Billboards and banners: the ads program, when the network has one (the ads dashboard comes with it)
const ADS = net.ADS && net.ADS !== 'none';
if (ADS) cfg.adsProgram = net.ADS;
if (CARROM) cfg.carromProgram = net.CARROM;
if (net.NANDANA && net.NANDANA !== 'none') cfg.nandanaProgram = net.NANDANA; // the garden quarter of Svarga and Naraka below it
if (net.ADS_AUTHORITY && net.ADS_AUTHORITY !== 'none') cfg.siteOwner = net.ADS_AUTHORITY; // gives Svarga's offices
for (const [k, v] of Object.entries(cfg)) if (k !== 'vegamRelay' && v !== true && (!v || v === 'none')) { console.error(`network file has no ${k}`); process.exit(2); }
// The two addresses can be replaced in a browser through network/ (for developers, e.g. a node of their own): a saved
// choice for the same cluster (same genesis) is applied here, before any app reads the settings. Sign-in still checks
// the cluster's genesis and the rollup's validator before it sends anything.
if (net.baseBackups && net.baseBackups.length) cfg.baseBackups = net.baseBackups;
const BACKUP = fs.readFileSync(path.join(__dirname, 'backup-rpc.js'), 'utf8').split('\n').filter((l) => !l.startsWith('//')).map((l) => l.trim()).join('\n').trim();
cfg.defaults = { baseUrl: cfg.baseUrl, erUrl: cfg.erUrl };
const tag = `<script data-source="network">(() => { const c = ${JSON.stringify(cfg)}; try { const o = JSON.parse(localStorage.getItem('smaran.network') || 'null'); if (o && o.genesis === c.genesis) { if (o.baseUrl) c.baseUrl = o.baseUrl; if (o.erUrl) c.erUrl = o.erUrl; c.customNetwork = !!(o.baseUrl || o.erUrl); } } catch (e) {} globalThis.SMARAN_CONFIG = Object.freeze(c); ${cfg.baseBackups ? `(${BACKUP})(c); ` : ''}})();</script>`;
const MAINNET = name === 'mainnet';

// each replacement must match exactly the stated number of times ('all': at least once), so a changed page stops
// the build instead of being half changed
function edit(text, rel, pairs) {
  for (const [from, to, want = 1] of pairs) {
    const n = text.split(from).length - 1;
    if (want === 'all' ? n < 1 : n !== want) { console.error(`${rel}: expected ${want} of ${JSON.stringify(from.slice(0, 70))}, found ${n}`); process.exit(1); }
    text = text.split(from).join(to);
  }
  return text;
}
// the Devnet totals in page headers (public-totals.js) read Devnet accounts: left out of other networks
function noTotals(text, rel) {
  const re = /<script data-source="public-totals\.js">[\s\S]*?<\/script>\n?/g;
  const n = (text.match(re) || []).length;
  if (n > 1) { console.error(`${rel}: ${n} totals blocks`); process.exit(1); }
  return text.replace(re, '');
}
// the site's own pages share the front page's look (launch/site-theme.css); games keep their own art
const NET_LABEL = MAINNET ? 'Live on Solana mainnet' : `Test network: ${name}`;
const THEME = fs.readFileSync(path.join(__dirname, 'site-theme.css'), 'utf8').replace('NET_LABEL', NET_LABEL);
const THEMED = new Set(['status/index.html', 'user/index.html', 'blog/index.html', 'privacy/index.html', 'network/index.html', 'ads/index.html', 'login/index.html', 'login/signin.html']);
function themed(rel, s) {
  if (!THEMED.has(rel)) return s;
  const end = s.lastIndexOf('</head>');
  if (end < 0) { console.error(`${rel}: no </head> for the theme`); process.exit(1); }
  return s.slice(0, end) + '<style data-source="site-theme.css">\n' + THEME + '</style>\n' + s.slice(end);
}
// the front page's menu, fixed at the top of every page of the site (games keep their own screens)
const MENU_PAGES = new Set(['status/index.html', 'user/index.html', 'blog/index.html', 'privacy/index.html', 'network/index.html', 'ads/index.html', 'whitepaper/index.html', 'leaderboard/index.html']);
function menu(rel, s) {
  if (!MENU_PAGES.has(rel)) return s;
  const here = rel.split('/')[0] + '/';
  const links = [['../#play', 'Play'], ...(CARROM ? [['../leaderboard/', 'Leaderboard']] : []), ['../whitepaper/', 'Paper'], ...(WORLD ? [['../svarga/', 'Svarga'], ['../blog/', 'Blog']] : []), ['../status/', 'Fuel'], ['../user/', 'My profile'], ['../privacy/', 'Privacy']];
  const css = `<style data-source="site-menu">
.fa-bar{position:sticky;top:0;z-index:50;background:#f4ecdd;border-bottom:2px solid #ebdfc8;padding:6px max(14px,env(safe-area-inset-left)) 0;margin:0 0 12px;font:700 15px/1.2 ui-rounded,'SF Pro Rounded',system-ui,-apple-system,'Segoe UI',sans-serif;color:#2a2420}
.fa-bar .fa-in{max-width:720px;margin:0 auto}
.fa-bar a{color:#2a2420;text-decoration:none}
.fa-bar .fa-brand{display:inline-flex;align-items:center;gap:8px;font-weight:800;letter-spacing:.02em;font-size:15px}
.fa-bar .fa-brand svg{width:32px;height:32px}
.fa-bar nav{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:8px 0;-webkit-overflow-scrolling:touch}
.fa-bar nav::-webkit-scrollbar{display:none}
.fa-bar nav a{flex:none;font-size:14px;padding:6px 12px;border-radius:999px;background:#ebdfc8;min-height:34px;display:inline-flex;align-items:center}
.fa-bar nav a.on{background:#2a2420;color:#f4ecdd}
</style>`;
  const bar = `<div class="fa-bar"><div class="fa-in"><a class="fa-brand" href="../" aria-label="Forever Arcade, all apps">${LOGO}FOREVER ARCADE</a>
<nav aria-label="Forever Arcade">${links.map(([h, t]) => `<a href="${h}"${h === '../' + here ? ' class="on"' : ''}>${t}</a>`).join('')}</nav></div></div>`;
  const end = s.lastIndexOf('</head>');
  s = s.slice(0, end) + css + '\n' + s.slice(end);
  const m = s.match(/<body[^>]*>/);
  if (!m) { console.error(`${rel}: no <body> for the menu`); process.exit(1); }
  return s.replace(m[0], m[0] + '\n' + bar);
}
function page(rel, pairs = []) {
  let s = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const head = s.indexOf('<head>');
  if (head < 0 || s.includes('data-source="network"')) { console.error(`${rel}: no <head> or settings already there`); process.exit(1); }
  s = s.slice(0, head + 6) + '\n' + tag + s.slice(head + 6);
  return [rel, withIcon(rel, menu(rel, themed(rel, noTotals(edit(s, rel, pairs), rel))))];
}
const words = MAINNET ? [['Solana Devnet', 'Solana', 'all']] : [];
const explorer = MAINNET ? [['?cluster=devnet', '', 'all']] : [];
const files = [
  page('login/signin.html', [...words, ...explorer]),
  // the account showcase lists Devnet apps: mainnet ships only the sign-in window
  ...(MAINNET ? [] : [page('login/index.html', MAINNET ? [['<li><b>Solana Devnet today:</b> a test network, which can be reset.</li>', '<li><b>Solana mainnet.</b></li>'], ...words, ...explorer] : [])]),
  page('ludo-freeflow/index.html', [...words, ...explorer]),
  ...(CARROM ? [page('carrom/index.html', [...words, ...explorer])] : []),
  ...(MARKET ? [page('market-ludo/index.html', [...words, ...explorer])] : []),
  ...(WORLD ? [page('smaranworld/index.html', [...words, ...explorer])] : []),
  ...(WORLD ? [page('svarga/index.html', [...words, ...explorer])] : []),
  ...(ADS ? [page('ads/index.html', [...words, ...explorer])] : []),
  // one leaderboard for all the games, from the addresses of each game's own
  ...(CARROM ? [(() => {
    const at = (seed, program) => [255, 254, 253].map((i) => W.PublicKey.findProgramAddressSync([Buffer.from(seed), Buffer.of(i)], new W.PublicKey(program))[0].toBase58()); // a leaderboard's pages
    const [rel, html] = page('leaderboard/index.html');
    return [rel, html.replace('<head>', '<head>\n<script data-source="boards">globalThis.FA_BOARDS = ' + JSON.stringify({ ludo: at('lf-table', net.LUDO), carroms: at('cr-table', net.CARROM) }) + ';</script>')];
  })()] : []),
  page('network/index.html'),
  // the player page keeps its Market Ludo panel only where the network has Market Ludo
  page('user/index.html', [...words, ...explorer, ...(MARKET ? [] : [['<section class="px-panel card"><h2>Market Ludo</h2>', '<section class="px-panel card" hidden><h2>Market Ludo</h2>']])]),
  // the owner's blog (kept by the city program): the author is the site owner's Smaran account, the ads owner
  ...(WORLD && net.ADS_AUTHORITY && net.ADS_AUTHORITY !== 'none' ? [(() => {
    const [rel, html] = page('blog/index.html', [...words, ...explorer]);
    return [rel, html.replace('<head>', '<head>\n<script data-source="blog">globalThis.FA_BLOG = ' + JSON.stringify({ program: net.CITY, author: net.ADS_AUTHORITY }) + ';</script>')];
  })()] : []),
  page('privacy/index.html'),
  page('whitepaper/index.html'),
  // the fuel page: every account the network keeps, read live (launch/<network>-accounts.json, written at setup)
  ...(fs.existsSync(path.join(__dirname, `${name}-accounts.json`)) ? [(() => {
    const [rel, html] = page('status/index.html');
    const list = fs.readFileSync(path.join(__dirname, `${name}-accounts.json`), 'utf8');
    const pick = {};
    for (const key of ['REGISTRY', 'LUDO', 'PLAY', 'VEGAM', 'SAVE_FUND', 'PUBLIC_ROLLUP', 'baseUrl', 'erUrl']) if (net[key] && net[key] !== 'none') pick[key] = net[key];
    return [rel, html.replace('<head>', '<head>\n<script data-source="accounts">globalThis.FA_ACCOUNTS = ' + JSON.stringify(JSON.parse(list)) + '; globalThis.FA_NET = ' + JSON.stringify(pick) + ';</script>')];
  })()] : []),
  ['login/strength.js', fs.readFileSync(path.join(ROOT, 'login/strength.js'), 'utf8')],
  ['LICENSE', fs.readFileSync(path.join(ROOT, 'LICENSE'), 'utf8')],
  ['THIRD_PARTY_NOTICES.md', fs.readFileSync(path.join(ROOT, 'THIRD_PARTY_NOTICES.md'), 'utf8')],
  ['index.html', withIcon('index.html', homePage(fs.readFileSync(path.join(__dirname, 'site-index.html'), 'utf8')))],
];
// any other address (foreverarcade.ar.io/user/<name> among them) gets the player page: GitHub Pages serves 404.html,
// the operator's admin box on the player page: shown only to ADMIN_PLAYER once signed in. The key itself is never on the
// site: that player picks their sealed key file (launch/seal.js) on their own device. Only public addresses go in.
if (net.ADMIN_PLAYER) {
  const pick = {};
  for (const key of ['ADMIN', 'REGISTRY', 'LUDO', 'PLAY', 'CITY', 'ADS', 'VEGAM', 'SAVE_FUND', 'PUBLIC_ROLLUP', 'baseUrl', 'erUrl']) if (net[key] && net[key] !== 'none') pick[key] = net[key];
  const at = files.findIndex(([rel]) => rel === 'user/index.html');
  files[at] = [files[at][0], files[at][1].replace('<head>', '<head>\n<script data-source="admin">globalThis.FA_ADMIN = ' + JSON.stringify({ player: net.ADMIN_PLAYER, net: pick }) + ';</script>')];
}
// and the Arweave manifest names user/index.html as its fallback
files.push(['404.html', files.find(([rel]) => rel === 'user/index.html')[1]]);
// nothing in the set may still point at Devnet addresses or endpoints
const devnet = JSON.parse(fs.readFileSync(path.join(__dirname, 'devnet.json'), 'utf8'));
const leaks = [];
for (const [rel, text] of files) {
  if (!/\.html$/.test(rel)) continue;
  const settings = text.slice(text.indexOf(tag), text.indexOf(tag) + tag.length);
  const rest = text.replace(settings, '');
  if (MAINNET && /devnet/i.test(settings)) leaks.push(`${rel}: Devnet in the settings`);
  for (const k of ['REGISTRY', 'LUDO', 'VEGAM']) {
    if (!devnet[k]) continue;
    // the Devnet address may appear only alongside its use as the fallback after the network setting (`X.ludoProgram || "..."`, minified or not)
    const field = { LUDO: 'ludoProgram', REGISTRY: 'registryProgram', VEGAM: 'vegamProgram' }[k];
    const uses = rest.split(devnet[k]).length - 1;
    const guarded = (rest.match(new RegExp(`\\.${field}\\s*\\|\\|\\s*['"]${devnet[k]}`, 'g')) || []).length;
    if (uses && !guarded) leaks.push(`${rel}: Devnet ${k} used without the settings`);
  }
}
if (leaks.length) { console.error(leaks.join('\n')); process.exit(1); }
let stale = 0;
for (const [rel, text] of files) {
  const dest = path.join(outDir, rel);
  if (CHECK) { if (!fs.existsSync(dest) || fs.readFileSync(dest, 'utf8') !== text) { console.error('out of date: ' + dest); stale++; } continue; }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, text);
  console.log('wrote', path.relative(ROOT, dest));
}
if (!CHECK) fs.mkdirSync(path.join(outDir, 'preview'), { recursive: true });
for (const f of fs.readdirSync(path.join(__dirname, 'preview'))) fs.copyFileSync(path.join(__dirname, 'preview', f), path.join(outDir, 'preview', f)); // the home page's clips
for (const f of ['favicon.ico', 'apple-touch-icon.png', 'share.png']) { fs.copyFileSync(path.join(__dirname, f), path.join(outDir, f)); console.log('wrote', f); }
if (CHECK) { if (stale) process.exit(1); console.log(`ok ${outDir}`); }
else console.log(`settings: ${JSON.stringify(cfg)}`);
