// The residents' lives, without a page. usage: node svarga/tests/residents-life.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'residents'), fresh = () => vm.runInNewContext(fs.readFileSync(dir + '/map.js', 'utf8') + fs.readFileSync(dir + '/life.js', 'utf8') + ';RESIDENT_LIFE(RESIDENT_MAP)', {});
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
for (const s of later) for (const [q, f] of A.ask) if (/undefined|null|NaN/.test(f(s))) { ok(false, q + ' ' + f(s)); }
const s = later[0]; console.log('\n' + s.name, '|', s.job, s.level, '|', s.doing, s.where); for (const [q, f] of A.ask) console.log('  ', q, '->', f(s)); console.log('  ', s.news);
process.exit(failed ? 1 : 0);
