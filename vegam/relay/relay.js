'use strict';
// Vegam price relay: live CoinGecko prices for the race that is running, shared by every player's page.
//
// Why: CoinGecko's free feed moves about once a minute; a paid key moves every few seconds, but a key must never
// sit in a web page. This relay keeps the key on the server, asks CoinGecko once every few seconds while a race is
// running (and not at all otherwise), and answers players' pages from that one copy.
// It only ever answers for the tokens of the race on the Vegam board, so it is not a general price feed
// (CoinGecko's API terms 4.1.6: no re-distributing access). Vegam's page falls back to the free feed whenever this
// relay is down, so the game never depends on it.
//
// No packages needed: Node 18 or newer.
//   CG_KEY_FILE=/etc/vegam/coingecko.key PORT=8790 node relay.js
// Settings (environment):
//   CG_KEY_FILE   file holding the CoinGecko key (or CG_KEY with the key itself)
//   PORT          default 8790 (listen on 127.0.0.1; put Caddy in front)
//   ORIGINS       pages allowed to read it, comma separated (default https://ch4itu.github.io,https://foreverarcade.ar.io)
//   BOARD         Vegam board account (default the devnet board)
//   ER            MagicBlock rollup RPC (default https://devnet-as.magicblock.app)
//   EVERY_MS      how often to ask CoinGecko during a race (default 1000: its prices change about every 3 s, sometimes every 1 s)
const http = require('http');
const fs = require('fs');
const path = require('path');

const KEY = (process.env.CG_KEY || (process.env.CG_KEY_FILE ? fs.readFileSync(process.env.CG_KEY_FILE, 'utf8') : '')).trim();
if (!KEY) { console.error('no CoinGecko key: set CG_KEY_FILE'); process.exit(2); }
const PORT = Number(process.env.PORT || 8790);
const HOST = process.env.HOST || '127.0.0.1';
const ORIGINS = (process.env.ORIGINS || 'https://ch4itu.github.io,https://foreverarcade.ar.io').split(',').map((s) => s.trim()).filter(Boolean);
const BOARD = process.env.BOARD || '3ZAVMZcXHg5Rsa62nmQ9ZJSJuNFsoteas3SbBMpHfyfD';
const ER = process.env.ER || 'https://devnet-as.magicblock.app';
const EVERY = Math.max(1000, Number(process.env.EVERY_MS || 1000));
const CG = 'https://pro-api.coingecko.com/api/v3/onchain';

// vegam-core reads the board; it needs only a tiny stand-in for solanaWeb3's PublicKey (base58 out)
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function b58(bytes) {
  let n = 0n; for (const b of bytes) n = n * 256n + BigInt(b);
  let s = ''; while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; }
  for (const b of bytes) { if (b) break; s = '1' + s; }
  return s;
}
const W = { PublicKey: class { constructor(b) { this.b = Uint8Array.from(b); } toBase58() { return b58(this.b); } toBytes() { return this.b; } } };
const D = require(path.join(__dirname, '..', 'vegam-core.js'));

const log = (...a) => console.log(new Date().toISOString().slice(0, 19), ...a);
let current = { round: 0, at: 0, prices: {} }; // what pages get
let calls = 0, fails = 0;

async function readBoard() {
  const res = await fetch(ER, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getAccountInfo', params: [BOARD, { encoding: 'base64' }] }) });
  const j = await res.json();
  const v = j && j.result && j.result.value;
  if (!v) throw new Error('board not found');
  return D.readBoard(W, Buffer.from(v.data[0], 'base64'));
}
async function cgPrices(mints) {
  calls++;
  const res = await fetch(CG + '/simple/networks/solana/token_price/' + mints.join(','), { headers: { 'x-cg-pro-api-key': KEY, accept: 'application/json' } });
  if (!res.ok) throw new Error('CoinGecko ' + res.status);
  const j = await res.json();
  return (((j || {}).data || {}).attributes || {}).token_prices || {};
}

async function tick() {
  try {
    const b = await readBoard(), r = b.latest, st = D.stage(r, Math.floor(Date.now() / 1000));
    if (!r || !(st === 'picking' || st === 'racing' || st === 'ending')) {
      if (current.round) log('no race running; resting');
      current = { round: 0, at: 0, prices: {} };
      return 3000; // nothing to do: look at the board again in 3 s (no CoinGecko call)
    }
    const p = await cgPrices(r.runners.map((x) => x.mint));
    const prices = {};
    for (const x of r.runners) if (p[x.mint] != null) prices[x.mint] = String(p[x.mint]);
    if (current.round !== r.id) log('race', r.id, r.runners.map((x) => x.symbol).join(' '));
    current = { round: r.id, at: Date.now(), prices };
    fails = 0;
  } catch (e) {
    fails++;
    if (fails <= 3 || fails % 20 === 0) log('error:', e.message);
    if (Date.now() - current.at > 30000) current = { round: 0, at: 0, prices: {} }; // stale: pages use the free feed
  }
  return EVERY;
}
(async function loop() { for (;;) { const wait = await tick(); await new Promise((r) => setTimeout(r, wait)); } })();

http.createServer((req, res) => {
  const origin = req.headers.origin || '';
  const ok = ORIGINS.includes(origin);
  const head = { 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'Origin' };
  if (ok) head['access-control-allow-origin'] = origin;
  const url = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') { res.writeHead(204, Object.assign(head, { 'access-control-allow-methods': 'GET' })); return res.end(); }
  if (url.pathname.endsWith('/health')) { res.writeHead(200, head); return res.end(JSON.stringify({ ok: true, round: current.round, age_ms: current.at ? Date.now() - current.at : null, calls })); }
  if (!url.pathname.endsWith('/prices')) { res.writeHead(404, head); return res.end('{}'); }
  if (!ok) { res.writeHead(403, head); return res.end(JSON.stringify({ error: 'origin not allowed' })); }
  res.writeHead(200, head);
  res.end(JSON.stringify({ round: current.round, at: current.at, prices: current.prices, source: 'CoinGecko API' }));
}).listen(PORT, HOST, () => log(`Vegam relay on ${HOST}:${PORT}, board ${BOARD}, pages from ${ORIGINS.join(' ')}`));
