'use strict';
// Makes the owner's launch page: one file that holds the programs and, sealed to the owner's Smaran account, the keys of
// new program addresses (launch/seal.js). The owner signs in, picks their admin key file and presses one button; the page
// (launch/mover.js) does the rest from that browser. It is taken off the site once the launch is done.
//
// usage: node launch/move-page.js <network.json> <mainnet|rehearsal> <folder of .so files> <sealed program keys.json> <out.html> [--settings=<built page>]
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..'), W = require(path.join(ROOT, 'programs/save-fund/refill/node_modules/@solana/web3.js'));
// what this launch puts on the chain. Each launch writes its own list here; what is already there is left alone.
function planOf(net, dir) {
  const pda = (seeds, p) => W.PublicKey.findProgramAddressSync(seeds.map((s) => Buffer.from(s)), new W.PublicKey(p))[0].toBase58(), FF = [255, 255, 255, 255];
  const programs = [['Ludo Freeflow', 'LUDO', 'libludo_freeflow.so'], ['Carroms', 'CARROM', 'libcarrom.so'], ['Svarga and SmaranWorld', 'CITY', 'libsmaran_city.so'], ['Relics', 'PLAY', 'libsmaran_play.so']].map(([name, key, file]) => {
    const so = fs.readFileSync(path.join(dir, file));
    if (so.readUInt32LE(48) !== 3) throw new Error(file + ' is not an sBPF v3 file');
    return { name, key, id: net[key], so };
  });
  // the leaderboards' second and third pages: 480 players a game, more than there are names
  const accounts = [];
  for (const i of [254, 253]) for (const [name, key, seed] of [['Ludo', 'LUDO', 'lf-table'], ['Carroms', 'CARROM', 'cr-table']])
    accounts.push({ label: `${name} leaderboard, page ${256 - i}`, program: net[key], address: pda([seed, [i]], net[key]), size: 16 + 160 * 56, reserve: 15000000, init: [0, i, 'L'], lend: [1, i, ...FF] });
  return { programs, accounts };
}
module.exports = { planOf };
if (require.main === module) {
  const [file, name, dir, sealedFile, out] = process.argv.slice(2);
  const net = JSON.parse(fs.readFileSync(file, 'utf8')), plan = planOf(net, dir), sealed = JSON.parse(fs.readFileSync(sealedFile, 'utf8'));
  if (sealed.for !== net.ADMIN_PLAYER) throw new Error('the program keys are sealed for ' + sealed.for);
  
  const user = fs.readFileSync(path.join(ROOT, 'user/index.html'), 'utf8'), smaran = user.match(/<script data-source="smaran\.js">[\s\S]*?<\/script>/)[0], mover = fs.readFileSync(path.join(__dirname, 'mover.js'), 'utf8');
  const data = { net: { ADMIN: net.ADMIN, baseUrl: net.baseUrl, erUrl: net.erUrl }, name: net.ADMIN_NAME || 'chaitu', player: net.ADMIN_PLAYER, sealed, programs: plan.programs.map((p) => ({ name: p.name, id: p.id, so: p.so.toString('base64'), sha: crypto.createHash('sha256').update(p.so).digest('hex') })), accounts: plan.accounts };
  // the site's network settings, copied from a page launch/site.js has built
  const from = (process.argv.find((a) => a.startsWith('--settings=')) || '').slice(11), settings = from ? fs.readFileSync(from, 'utf8').match(/<script data-source="network">[\s\S]*?<\/script>/)[0] : '';
  const html = fs.readFileSync(path.join(__dirname, 'move.html'), 'utf8').replace('<head>', () => '<head>\n' + settings).replace('<!--SMARAN-->', () => smaran).replace('<!--MOVER-->', () => `<script data-source="mover.js">\n${mover}</script>`).replace('"PLAN"', () => JSON.stringify(data));
  fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, html); console.log(out, html.length, 'bytes;', plan.programs.map((p) => `${p.name} ${p.so.length}`).join(', '), ';', plan.accounts.length, 'accounts');
}
