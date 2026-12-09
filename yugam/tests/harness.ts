// Determinism harness: two copies of one match, different local player and
// different Math.random streams. Any divergence means the sim depends on
// something that is not shared between players.
// Each copy of the match gets its own engine instance, like two browsers.
declare const require: any;
const EA = require('./.engine_a.cjs');
const EB = require('./.engine_b.cjs');
const createSlotsForPreset = EA.createSlotsForPreset;

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function h(s: string, x: number) {
  for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619) >>> 0;
  return x;
}
export function worldDigest(w: any): {total: number; parts: Record<string, number>} {
  const parts: Record<string, number> = {};
  let x = 2166136261;
  const VISK = new Set(['facingRight', 'facingAngle', 'visualAngle', 'bankAngle', 'facingFlipCooldown', 'idlePhase', 'dustTimer', 'animState', 'stridePhase', 'workPhase', 'hitFlashTimer', 'attackAnimTimer', ...(process.env.VISX || '').split(',').filter(Boolean)]);
  for (const u of w.units) x = h(JSON.stringify(u, (k, v) => (VISK.has(k) ? undefined : v)), x);
  parts.units = x; x = 2166136261;
  for (const b of w.buildings) x = h(`${b.id},${b.hp},${b.buildProgress ?? ''},${b.faction};`, x);
  parts.buildings = x; x = 2166136261;
  for (const f of w.factions) x = h(`${f.id},${f.resources.food.toFixed(4)},${f.resources.wood.toFixed(4)},${f.resources.gold.toFixed(4)},${f.resources.stone.toFixed(4)},${f.era},${f.eliminated};`, x);
  parts.factions = x; x = 2166136261;
  for (const r of w.resources) x = h(`${r.id},${r.amount};`, x);
  parts.resources = x;
  parts.ids = w.nextEntityId;
  parts.wild = h(w.wildlife.map((z: any) => `${z.id},${z.gx.toFixed(5)},${z.gy.toFixed(5)},${z.hp ?? ''}`).join(';'), 2166136261);
  const SKIP = new Set(['units', 'buildings', 'factions', 'resources', 'wildlife', 'particles', 'freeParticles', 'camera', 'localFactionId', 'terrainVersion', 'fog', 'fogVersion', 'commandMarkers', 'freeCommandMarkers', 'lastAlertBanner', 'banners', 'floatingTexts', 'minimapPings', 'raidWarningCooldown', 'sovereignWarningCooldown', 'memoryBuildings', 'formation', 'lastPlayerFlare', 'timeline', 'winningTeamKey', 'outcome', 'victoryReason', ...(process.env.SKIPW || '').split(',').filter(Boolean)]);
  for (const k of Object.keys(w)) {
    if (SKIP.has(k)) continue;
    const v = w[k];
    let str: string;
    try { str = ArrayBuffer.isView(v) ? Array.prototype.join.call(v, ',') : JSON.stringify(v, (kk, vv) => (VISK.has(kk) ? undefined : vv)) ?? String(v); } catch { str = String(v); }
    parts['w.' + k] = h(str, 2166136261);
  }
  let total = 2166136261;
  for (const k of Object.keys(parts)) total = h(`${k}=${parts[k]}`, total);
  return {total, parts};
}

const preset = (process.argv[2] as any) || '4p_ffa';
const steps = Number(process.argv[3] || 6000);
// slot 0 is a scripted player giving orders through the same path as a real one (executeMultiplayerCommand)
const slots = createSlotsForPreset(preset).map((s: any, i: number) => ({...s, isHuman: i === 0, difficulty: 'hard'}));
const settings: any = {slots, peaceTreaty: 0, ...(process.env.MAPT ? {mapType: process.env.MAPT} : {})};
const realRandom = Math.random;
const rA = mulberry(1), rB = mulberry(999);
Math.random = rA;
const A = EA.createWorld(settings, Number(process.env.LOCALA ?? 0), Number(process.env.SEED ?? 4242));
Math.random = rB;
const B = EB.createWorld(settings, Number(process.env.LOCALB ?? 1), Number(process.env.SEED ?? 4242));
A.lockstep = true;
B.lockstep = true;
const DT = Number(process.env.DT ?? 1 / 60); // the shared match's step: 100 ms turns, 6 steps
let first = -1;
const orderRng = mulberry(31337);
function scriptedOrder(w: any): any | null {
  const mine = w.units.filter((u: any) => u.faction === 0 && !u.dying);
  const blds = w.buildings.filter((b: any) => b.faction === 0 && b.built);
  const r = orderRng();
  const pt = {gx: 2 + orderRng() * (w.mapWidth - 4), gy: 2 + orderRng() * (w.mapHeight - 4)};
  const some = mine.filter(() => orderRng() < 0.5).map((u: any) => u.id);
  if (r < 0.35 && some.length) return {kind: 'smart', unitIds: some, gx: pt.gx, gy: pt.gy, append: orderRng() < 0.2};
  if (r < 0.55 && blds.length) return {kind: 'queueUnit', buildingIds: [blds[Math.floor(orderRng() * blds.length)].id], unitType: orderRng() < 0.5 ? 'settler' : 'swordsman'};
  if (r < 0.65 && some.length) return {kind: 'formation', unitIds: some, formation: ['line', 'box', 'staggered', 'flank'][Math.floor(orderRng() * 4)]};
  if (r < 0.72 && some.length) return {kind: 'stance', unitIds: some, stance: ['aggressive', 'defensive', 'hold'][Math.floor(orderRng() * 3)]};
  if (r < 0.8 && blds.length) return {kind: 'setRally', buildingIds: [blds[0].id], gx: pt.gx, gy: pt.gy};
  if (r < 0.85) return {kind: 'flare', gx: pt.gx, gy: pt.gy};
  if (r < 0.9) return {kind: 'allyCmd', action: ['attack', 'defend', 'trade', 'sendTribute'][Math.floor(orderRng() * 4)], res: 'wood'};
  if (r < 0.96 && some.length) return {kind: 'attackMove', unitIds: some, gx: pt.gx, gy: pt.gy, append: false};
  return {kind: 'trade', res: 'wood', mode: orderRng() < 0.5 ? 'buy' : 'sell'};
}
let orders = 0;
let ended = false;
let ran = 0;
for (let i = 1; i <= steps; i++) {
  if (i % 120 === 0) {
    const cmd = scriptedOrder(A);
    if (cmd) {
      orders++;
      Math.random = rA; EA.executeMultiplayerCommand(A, 0, JSON.parse(JSON.stringify(cmd)));
      Math.random = rB; EB.executeMultiplayerCommand(B, 0, JSON.parse(JSON.stringify(cmd)));
    }
  }
  ran = i;
  if (process.env.PROGRESS && i % 3600 === 0) console.error(`progress ${i}`);
  Math.random = rA; EA.updateWorld(A, DT, false, 1);
  Math.random = rB; EB.updateWorld(B, DT, false, 1);
  // victory and defeat are each screen's own view; keep both copies running so the whole match is compared
  if (A.outcome !== 'playing' || B.outcome !== 'playing') {
    if (!ended) console.log(`one screen's match ended at step ${i} (${(i * DT / 60).toFixed(1)} min): A=${A.outcome} B=${B.outcome}; comparing on`);
    ended = true;
    A.outcome = 'playing';
    B.outcome = 'playing';
  }
  const da = worldDigest(A), db = worldDigest(B);
  if (da.total !== db.total) {
    const diff = Object.keys(da.parts).filter((k) => da.parts[k] !== db.parts[k]);
    console.log(`DIVERGED at step ${i} (t=${(i * DT).toFixed(2)}s): ${diff.join(', ')}`);
    first = i;
    break;
  }
}
Math.random = realRandom;
if (first < 0) console.log(`OK ${ran} steps (${(ran * DT / 60).toFixed(1)} min of match) compared, ${orders} scripted orders, units=${A.units.length} buildings=${A.buildings.length}`);
(globalThis as any).__A = A; (globalThis as any).__B = B;

if (first > 0) {
  const ua = new Map<string, any>(A.units.map((u: any) => [u.id, u]));
  let shown = 0;
  for (const ub of B.units as any[]) {
    const u = ua.get(ub.id);
    if (!u) { console.log('only in B', ub.id); continue; }
    const diffs: string[] = [];
    for (const k of Object.keys(u)) {
      const va = JSON.stringify(u[k]), vb = JSON.stringify(ub[k]);
      if (va !== vb) diffs.push(`${k}: ${va?.slice(0, 120)} | ${vb?.slice(0, 120)}`);
    }
    const VIS = /^(facingRight|facingAngle|visualAngle|bankAngle|facingFlipCooldown|idlePhase|dustTimer|animState|stridePhase|workPhase|hitFlashTimer|attackAnimTimer)/;
    const real = diffs.filter((d) => !VIS.test(d));
    if (real.length && shown++ < 4) console.log(ub.id, ub.type, 'faction', ub.faction, '\n  ' + real.join('\n  '));
    if (false) console.log(ub.id, ub.type, 'faction', ub.faction, '\n  ' + diffs.join('\n  '));
  }
}
