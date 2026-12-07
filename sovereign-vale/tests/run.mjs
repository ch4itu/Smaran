// The quick tests: node tests/run.mjs (also: npm test)
//   1. orders and settings survive the trip through bytes (codec)
//   2. determinism: two copies of the same match, each with its own engine, a different local player and different
//      looks-only randomness, must stay identical turn after turn (the property every shared match depends on)
// Long runs: node tests/run.mjs --long (several presets and maps, 30 minutes of match time each)
import {execFileSync, spawn} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '.out');
fs.mkdirSync(OUT, {recursive: true});
const esbuild = path.join(HERE, '..', 'node_modules', '.bin', 'esbuild');
const bundle = (entry, out, extra = []) =>
  execFileSync(esbuild, [entry, '--bundle', '--platform=node', '--format=cjs', `--outfile=${out}`, '--log-level=error', '--define:global=globalThis', '--define:__SV_PLAIN__=true', '--define:__SV_BUILD__="test"', ...extra], {stdio: 'inherit'});

bundle(path.join(HERE, 'codec.test.ts'), path.join(OUT, 'codec.cjs'));
execFileSync(process.execPath, [path.join(OUT, 'codec.cjs')], {stdio: 'inherit'});

bundle(path.join(HERE, 'engine_entry.ts'), path.join(OUT, '.engine_a.cjs'));
fs.copyFileSync(path.join(OUT, '.engine_a.cjs'), path.join(OUT, '.engine_b.cjs'));
bundle(path.join(HERE, 'harness.ts'), path.join(OUT, 'harness.cjs'), ['--external:./.engine_a.cjs', '--external:./.engine_b.cjs']);

const LONG = process.argv.includes('--long');
const runs = LONG
  ? [
      ['2v2', 'highland_steppe', 1, 2, 4242],
      ['4p_ffa', 'archipelago_isles', 2, 3, 77],
      ['6p_ffa', 'inland_sound', 3, 5, 9],
      ['1v1', 'walled_courtyard', 1, 0, 5],
      ['4p_ffa', 'twin_fords', 0, 3, 11],
      ['3v3', 'deepwood_pass', 2, 1, 13],
    ]
  : [['2v2', 'highland_steppe', 1, 2, 4242]];
const steps = LONG ? 21600 : 7200; // 6 minutes of match time each (long), or 2
// SV_RUNS=0,2,5 picks some of the long runs (this machine may have few cores)
const pick = process.env.SV_RUNS ? process.env.SV_RUNS.split(',').map(Number) : null;
let failed = 0;
await Promise.all(
  runs.filter((_, i) => !pick || pick.includes(i)).map(
    ([preset, map, la, lb, seed]) =>
      new Promise((res) => {
        const p = spawn(process.execPath, [path.join(OUT, 'harness.cjs'), preset, String(steps)], {env: {...process.env, LOCALA: la, LOCALB: lb, SEED: seed, MAPT: map}});
        let out = '';
        p.stdout.on('data', (d) => (out += d));
        p.stderr.on('data', (d) => (out += d));
        p.on('close', () => {
          const ok = !/DIVERGED/.test(out);
          if (!ok) failed++;
          console.log(`${ok ? 'PASS' : 'FAIL'}  determinism ${preset} on ${map}: ${out.split('\n').filter((l) => /^(OK|DIVERGED|one screen)/.test(l)).join(' / ')}`);
          res();
        });
      }),
  ),
);
process.exit(failed ? 1 : 0);
