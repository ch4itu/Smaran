// The residents' lives, without a page. usage: node svarga/tests/residents-life.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'residents'), fresh = () => vm.runInNewContext(fs.readFileSync(dir + '/map.js', 'utf8') + fs.readFileSync(dir + '/life.js', 'utf8') + ';RESIDENT_LIFE(RESIDENT_MAP)', { performance });
let failed = 0; const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) failed++; };
const A = fresh(), B = fresh(), T = A.START, all = (L, t) => L.crew.map((r) => L.state(r.id, t));
const late = T + 86400 * 20 + 4321;
ok(JSON.stringify(all(A, late)) === JSON.stringify(all(B, late)), 'two browsers see the same city');
all(B, T + 86400 * 40); ok(JSON.stringify(all(B, late)) === JSON.stringify(all(A, late)), 'and looking ahead first changes nothing');
let jump = 0, near = 0, out = [], asleep = 0, wrong = [], empty = 0;
for (let id = 0; id < A.count; id++) { let was = null; for (let t = T + 86400 * 3; t < T + 86400 * 3 + A.DAY * 6; t++) { const s = A.state(id, t); if (!s.place) { asleep++; was = null; continue; } if (was) { const d = Math.hypot(s.place.x - was.x, s.place.z - was.z); if (d > jump) { jump = d; wrong = [s.name, s.doing, t]; } } was = s.place; if (!isFinite(s.place.x + s.place.z + s.place.yaw)) empty++; } }
ok(jump < 1.2, `nobody jumps: the longest step in a second is ${jump.toFixed(2)} ${wrong}`); ok(!empty, 'every place is a real place');
let least = 99, plaza = 99; for (let t = T + 86400; t < T + 86400 * 2; t += 60) { const s = all(A, t).filter((x) => x.place); least = Math.min(least, s.length); plaza = Math.min(plaza, s.filter((x) => Math.hypot(x.place.x, x.place.z) < 160).length); }
ok(least >= 8, `at any minute of a day at least ${least} of ${A.count} are out in the city, ${plaza} of them within a short walk of the plaza`);
let rushed = 0; for (let n = 0; n < 12 * 90; n++) for (const s of all(A, T + n * A.DAY)) if (s.late) rushed++; ok(!rushed, `everyone gets to work and home in time, on every one of 1,080 days (${rushed} late)`);
let rows = 0, peace = 0, apart = 0, pairs = 0;
for (let t = T; t < T + 86400 * 10; t += 300) for (let id = 0; id < A.count; id += 2) { const a = A.state(id, t), b = A.state(id + 1, t); if (a.friend.lately !== b.friend.lately || a.friend.apart !== b.friend.apart) wrong.push('x'); if (a.talk) { pairs++; if (a.talk.event === 'row') rows++; if (a.talk.event === 'peace') peace++; if (!b.talk || Math.hypot(a.place.x - b.place.x, a.place.z - b.place.z) > 1.1) out.push(a.name); } if (a.friend.apart) apart++; }
ok(!out.length && wrong.length === 3, 'friends agree on what happened, and stand together when they talk'); ok(rows && peace && apart, `they argue (${rows}), stay apart and make up (${peace}), in ${pairs} moments looked at`);
const one = all(A, T + 3000), later = all(A, T + 86400 * 30 + 3000); ok(later.filter((s, i) => s.level !== one[i].level || s.job !== one[i].job).length > 15, 'a month later most have grown'); ok(all(A, T + 86400 * 60).some((s, i) => s.job !== one[i].job), 'some have taken up a new trade');
const five = Date.now(); fresh().state(0, T + 86400 * 365 * 5); const C = fresh(); const t5 = Date.now(); all(C, T + 86400 * 365 * 5); ok(Date.now() - t5 < 4000, `five unseen years are caught up in ${Date.now() - t5} ms`);
// what the review of 29 December found
{ const L = fresh(); let frames = 0, worst = 0; while (true) { const a = performance.now(), done = L.ready(T + 86400 * 365 * 10, 4); worst = Math.max(worst, performance.now() - a); frames++; if (done) break; } const a = performance.now(), t = T + 86400 * 365 * 10; all(L, t); const first = performance.now() - a;
  ok(frames > 3 && worst < 60, `ten unseen years are lived through in small steps (${frames} frames, longest ${worst.toFixed(0)} ms)`); ok(JSON.stringify(all(L, t)) === JSON.stringify(all(fresh(), t)), 'and give the same city as one long step');
  const b = performance.now(); all(L, t - 7300); ok(performance.now() - b < 200, 'a clock that steps back a day costs little'); ok(JSON.stringify(all(L, t - 7300)) === JSON.stringify(all(fresh(), t - 7300)), 'and shows the right day'); }
{ let early = 0; for (let id = 0; id < A.count; id++) { let was = -1; for (let t = T; t < T + 9000; t += 100) { const s = A.state(id, t); if (s.day === 1 && s.news.length < was) early++; was = s.day === 1 ? s.news.length : -1; } } ok(!early, 'no first day runs backwards'); const s = A.state(2, T + 100); ok(s.doing === 'asleep' && !s.news.length && s.today === null, 'before their first morning they are asleep, with no news'); }
{ let wait = 0, far = 0; for (let t = T; t < T + 86400 * 4; t += 45) for (let id = 0; id < A.count; id++) { const a = A.state(id, t); if (/^waiting for/.test(a.doing)) wait++; if (/^with /.test(a.doing)) { const b = A.state(a.friend.id, t); if (!b.place || Math.hypot(a.place.x - b.place.x, a.place.z - b.place.z) > 1.1) far++; } } ok(wait && !far, `whoever comes first waits (${wait} moments), and "with" is said only side by side`); }
{ let wrong = 0, changes = 0; for (let id = 0; id < A.count; id++) { let was = null; for (let d = 1; d < 1600; d++) { const s = A.state(id, T + d * A.DAY + ((id >> 1) % 3) * 2400 + 2750); if (was && s.job !== was.job) { changes++; if (s.level > 1) wrong++; } was = s; } } ok(changes > 5 && !wrong, `a new trade starts at level 1 (${changes} changes)`); }
for (const s of later) for (const [q, f] of A.ask) if (/undefined|null|NaN/.test(f(s))) { ok(false, q + ' ' + f(s)); }
const s = later[0]; console.log('\n' + s.name, '|', s.job, s.level, '|', s.doing, s.where); for (const [q, f] of A.ask) console.log('  ', q, '->', f(s)); console.log('  ', s.news);
process.exit(failed ? 1 : 0);
