// Orders and settings through bytes and back (src/chain/codec.ts)
import {BUILDING_DEFS, DEFAULT_MATCH_SETTINGS, TECH_DEFS, createSlotsForPreset} from '../src/constants';
import {decodeOrder, decodeSettings, encodeOrder, encodeSettings, encodeSlots} from '../src/chain/codec';
import type {MpCommand} from '../src/multiplayer';

let fails = 0;
const ok = (name: string, cond: boolean, detail = '') => {
  if (!cond) fails++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? ' | ' + detail : ''}`);
};
const q = (v: number) => Math.round(v * 64) / 64;
const cmds: MpCommand[] = [
  {kind: 'smart', unitIds: ['u_1', 'u_22', 'u_4000'], gx: 12.34, gy: 300.99, append: true, isTouch: false},
  {kind: 'attackMove', unitIds: ['u_9'], gx: 0.5, gy: 0.25, append: false},
  {kind: 'patrol', unitIds: [], gx: 7, gy: 8, append: false},
  {kind: 'garrison', unitIds: ['u_3'], append: true},
  {kind: 'garrison', unitIds: ['u_3'], gx: 4, gy: 5, append: false},
  {kind: 'build', bType: Object.keys(BUILDING_DEFS)[1] as any, tx: 40, ty: 41, builderIds: ['u_2', 'u_3'], append: false},
  {kind: 'wallLine', bType: Object.keys(BUILDING_DEFS).find((k) => /wall/i.test(k)) as any, tiles: [{tx: 1, ty: 2, valid: true}, {tx: 2, ty: 2, valid: false}], builderIds: ['u_7'], append: true},
  {kind: 'queueUnit', buildingIds: ['b_5', 'b_6'], unitType: 'settler'},
  {kind: 'queueTech', buildingId: 'b_10', techId: Object.keys(TECH_DEFS)[3] as any},
  {kind: 'queueEra', buildingId: 'b_1'},
  {kind: 'setRally', buildingIds: ['b_2'], gx: 99.9, gy: 1.01},
  {kind: 'trade', res: 'stone', mode: 'sell'},
  {kind: 'rallyHorn', buildingId: 'b_1'},
  {kind: 'ungarrisonBld', buildingId: 'b_8'},
  {kind: 'ungarrisonRam', unitId: 'u_77'},
  {kind: 'unloadTransport', unitId: 'u_78'},
  {kind: 'detonate', unitIds: ['u_5']},
  {kind: 'gateLock', buildingIds: ['b_3']},
  {kind: 'stance', unitIds: ['u_1'], stance: 'hold'},
  {kind: 'formation', unitIds: ['u_1', 'u_2'], formation: 'flank'},
  {kind: 'packCatapult', unitIds: ['u_9']},
  {kind: 'autoScout', unitIds: []},
  {kind: 'scuttle', unitIds: ['u_1'], buildingIds: ['b_2']},
  {kind: 'flare', gx: 10, gy: 20},
  {kind: 'spyNetwork'},
  {kind: 'allyCmd', action: 'sendTribute', res: 'gold'},
  {kind: 'allyCmd', action: 'defend'},
  {kind: 'cheat', rawCmd: 'add gold 500'},
  {kind: 'toggleFullMapReveal'},
  {kind: 'resign'},
];
for (const c of cmds) {
  const bytes = encodeOrder(c);
  const back = decodeOrder(bytes) as any;
  const want: any = JSON.parse(JSON.stringify(c));
  for (const k of ['gx', 'gy']) if (typeof want[k] === 'number') want[k] = q(want[k]);
  if (want.kind === 'smart') want.isTouch = !!want.isTouch;
  const same = JSON.stringify(back, Object.keys(back).sort()) === JSON.stringify(want, Object.keys(want).sort());
  ok(`order ${c.kind}`, same, same ? `${bytes.length} bytes` : `${JSON.stringify(back)} != ${JSON.stringify(want)}`);
}
// a big selection still fits one transaction (8 records of 112 bytes)
const big = encodeOrder({kind: 'smart', unitIds: Array.from({length: 300}, (_, i) => `u_${5000 + i}`), gx: 1, gy: 1, append: false});
ok('300 units in one order', big.length <= 8 * 112, `${big.length} bytes`);
let threw = false;
try {
  decodeOrder(Uint8Array.of(0, 1, 2));
} catch {
  threw = true;
}
ok('a short order is refused', threw);
const s = {...DEFAULT_MATCH_SETTINGS, gameMode: 'total_war' as const, popCap: 300 as const, treatyMinutes: 10 as const, turboMode: true, allowCheats: true};
const enc = encodeSettings(s, 'abc123');
const dec = decodeSettings(enc)!;
ok('settings through bytes', dec.build === 'abc123' && dec.settings.gameMode === 'total_war' && dec.settings.popCap === 300 && dec.settings.turboMode === true && dec.settings.treatyMinutes === 10, `${enc.length} of 256 bytes`);
ok('seats: 6 x 5 bytes', encodeSlots(createSlotsForPreset('6p_ffa')).length === 30);
if (fails) process.exit(1);
