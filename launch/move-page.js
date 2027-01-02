'use strict';
// Makes the owner's launch page: one file that holds the programs and, sealed to the owner's Smaran account, the keys of
// new program addresses (launch/seal.js). The owner signs in, picks their admin key file and presses one button; the page
// (launch/mover.js) does the rest from that browser. It is taken off the site once the launch is done.
//
// usage: node launch/move-page.js <network.json> <mainnet|rehearsal> <folder of .so files> <sealed program keys.json> <out.html> [--gardens=4] [--settings=<built page>]
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..'), W = require(path.join(ROOT, 'programs/save-fund/refill/node_modules/@solana/web3.js'));
function planOf(net, dir, gardens) {
  const pda = (seeds, p) => W.PublicKey.findProgramAddressSync(seeds.map((s) => Buffer.from(s)), new W.PublicKey(p))[0].toBase58(), FF = [255, 255, 255, 255];
  const programs = [['Svarga and SmaranWorld', 'CITY', 'libsmaran_city.so'], ['Nandana and Naraka', 'NANDANA', 'libnandana.so'], ['Carroms', 'CARROM', 'libcarrom.so']].map(([name, key, file]) => {
    const so = fs.readFileSync(path.join(dir, file));
    if (so.readUInt32LE(48) !== 3) throw new Error(file + ' is not an sBPF v3 file');
    return { name, key, id: net[key], so };
  });
  const accounts = [{ label: 'Words the residents carry', program: net.CITY, address: pda(['svarga-words', [0]], net.CITY), size: 10208, reserve: 10000000, init: [0, 9, 0, 'L'], lend: [1, 9, 0, ...FF] }];
  const payer = pda(['nandana-home-payer'], net.NANDANA), more = Array.from({ length: gardens - 1 }, (_, i) => 240 + i);
  for (const i of [255, 254, ...more, 0, 1, 2, 3, 4, 5, 6, 7]) accounts.push({ label: i === 255 ? 'Nandana, garden 1' : i === 254 ? 'Nandana, words' : i >= 240 ? `Nandana, garden ${i - 238}` : `Naraka, party ${i + 1}`,
    program: net.NANDANA, address: pda(['quarter', [i]], net.NANDANA), size: i === 254 ? 5552 : i >= 240 ? 10212 : 640, reserve: (i >= 240 && i !== 254 ? 30000000 : 0) + (i === 255 ? 10000000 : 0), init: [0, i], lend: [1, i], payer });
  for (const i of [...Array(12).keys(), 255]) accounts.push({ label: i === 255 ? 'Carroms leaderboard' : `Carroms table ${i + 1}`, program: net.CARROM, address: pda(['cr-table', [i]], net.CARROM),
    size: i === 255 ? 16 + 160 * 56 : i >= 8 ? 2304 : 2048, reserve: i === 255 ? 25000000 : 0, init: [0, i, 'L'], lend: [1, i, ...FF] });
  return { programs, accounts };
}
module.exports = { planOf };
if (require.main === module) {
  const [file, name, dir, sealedFile, out] = process.argv.slice(2), gardens = Number((process.argv.find((a) => a.startsWith('--gardens=')) || '=4').split('=')[1]);
  const net = JSON.parse(fs.readFileSync(file, 'utf8')), plan = planOf(net, dir, gardens), sealed = JSON.parse(fs.readFileSync(sealedFile, 'utf8'));
  if (sealed.for !== net.ADMIN_PLAYER) throw new Error('the program keys are sealed for ' + sealed.for);
  for (const k of ['NANDANA', 'CARROM']) if (!sealed.items.some((x) => x.address === net[k])) throw new Error('no sealed key for ' + k);
  const user = fs.readFileSync(path.join(ROOT, 'user/index.html'), 'utf8'), smaran = user.match(/<script data-source="smaran\.js">[\s\S]*?<\/script>/)[0], mover = fs.readFileSync(path.join(__dirname, 'mover.js'), 'utf8');
  const data = { net: { ADMIN: net.ADMIN, baseUrl: net.baseUrl, erUrl: net.erUrl }, name: net.ADMIN_NAME || 'chaitu', player: net.ADMIN_PLAYER, sealed, programs: plan.programs.map((p) => ({ name: p.name, id: p.id, so: p.so.toString('base64'), sha: crypto.createHash('sha256').update(p.so).digest('hex') })), accounts: plan.accounts };
  // the site's network settings, copied from a page launch/site.js has built
  const from = (process.argv.find((a) => a.startsWith('--settings=')) || '').slice(11), settings = from ? fs.readFileSync(from, 'utf8').match(/<script data-source="network">[\s\S]*?<\/script>/)[0] : '';
  const html = fs.readFileSync(path.join(__dirname, 'move.html'), 'utf8').replace('<head>', () => '<head>\n' + settings).replace('<!--SMARAN-->', () => smaran).replace('<!--MOVER-->', () => `<script data-source="mover.js">\n${mover}</script>`).replace('"PLAN"', () => JSON.stringify(data));
  fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, html); console.log(out, html.length, 'bytes;', plan.programs.map((p) => `${p.name} ${p.so.length}`).join(', '), ';', plan.accounts.length, 'accounts');
}
