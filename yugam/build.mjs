// Builds yugam/index.html: Yugam with online rooms through Smaran and MagicBlock, as one file
// that opens from disk (file://) or any static host, with no server.
//
//   node yugam/build.mjs                 the public page: index.html (plain wording, rooms on MagicBlock only)
//   node yugam/build.mjs --full --out F  the full copy: also the game's own browser-to-browser rooms
//                                                 (PeerJS), with the original Smaran / MagicBlock wording
//
// Inputs:
//   src/                               the game's TypeScript (the original game plus the shared-match code)
//   source/yugam-original.html the original published game, the only copy of its painted sprites and
//                                      music: they are read out of it into src/generated_assets.ts (not committed)
//   ../login/smaran.js                 Smaran sign-in and the Solana libraries, inlined
//   ../profile/profile.js              Smaran profiles (results and the leaderboard), inlined
// Needs: npm install (in this folder).
import {execFileSync} from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as esbuild from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const FULL = args.includes('--full');
const outArg = args.indexOf('--out');
const OUT = outArg >= 0 ? path.resolve(args[outArg + 1]) : path.join(HERE, 'index.html');
const TMP = path.join(HERE, '.build_tmp');
fs.mkdirSync(TMP, {recursive: true});

// 1. The art and music, from the original page (the raw files are not in any repository)
const assetsTs = path.join(HERE, 'src', 'generated_assets.ts');
const original = path.join(HERE, 'source', 'yugam-original.html');
if (!fs.existsSync(assetsTs) || fs.statSync(assetsTs).mtimeMs < fs.statSync(original).mtimeMs) {
  const html = fs.readFileSync(original, 'utf8');
  const pairs = [...html.matchAll(/([A-Za-z_$][\w$]*):"(data:image\/[^"]+)"/g)];
  const bgm = html.match(/"(data:audio\/mpeg;base64,[^"]+)"/);
  if (pairs.length !== 94 || !bgm) throw new Error(`expected 94 sprites and the music in ${original}, found ${pairs.length}`);
  let ts = '// Read out of source/yugam-original.html by build.mjs. Do not edit.\n';
  ts += 'export const INLINE_ASSETS_MANIFEST: Record<string, string> = {\n';
  for (const [, k, v] of pairs) ts += `  ${k}: ${JSON.stringify(v)},\n`;
  ts += '};\n';
  ts += `export const INLINE_BGM_URL = ${JSON.stringify(bgm[1])};\n`;
  fs.writeFileSync(assetsTs, ts);
  console.log(`[1/4] sprites and music: ${pairs.length} images from the original page`);
} else {
  console.log('[1/4] sprites and music: up to date');
}

// 2. Tailwind
const tailwind = path.join(HERE, 'node_modules', 'tailwindcss', 'lib', 'cli.js');
const cssOut = path.join(TMP, 'tailwind.css');
execFileSync(process.execPath, [tailwind, '-c', path.join(HERE, 'tailwind.config.cjs'), '-i', path.join(HERE, 'src', 'styles.css'), '-o', cssOut, '--minify'], {cwd: HERE, stdio: 'pipe'});
const css = fs.readFileSync(cssOut, 'utf8');
console.log(`[2/4] Tailwind CSS: ${(css.length / 1024).toFixed(1)} KB`);

// 3. The game. BUILD is a fingerprint of the game's code: a room records its host's, and a page with a different one
// is asked to reload instead of joining (two versions of the simulation would play two different matches).
const srcFiles = [];
const walk = (d) => {
  for (const f of fs.readdirSync(d).sort()) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (/\.(ts|tsx)$/.test(f) && f !== 'generated_assets.ts') srcFiles.push(p);
  }
};
walk(path.join(HERE, 'src'));
const sha = crypto.createHash('sha256');
for (const p of srcFiles) sha.update(path.relative(HERE, p)).update(fs.readFileSync(p));
const BUILD = sha.digest('hex').slice(0, 10);
const result = await esbuild.build({
  entryPoints: [path.join(HERE, 'src', 'index.tsx')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  jsx: 'automatic',
  write: false,
  define: {
    'process.env.NODE_ENV': '"production"',
    global: 'globalThis',
    __SV_PLAIN__: FULL ? 'false' : 'true',
    __SV_BUILD__: JSON.stringify(BUILD),
  },
  logLevel: 'warning',
});
const js = result.outputFiles[0].text.replace(/<\/script>/gi, '<\\/script>');
console.log(`[3/4] game: ${(js.length / 1024 / 1024).toFixed(2)} MB${FULL ? ' (full copy)' : ''}, build ${BUILD}`);

// 4. One file
const smaran = fs.readFileSync(path.join(HERE, '..', 'login', 'smaran.js'), 'utf8').replace(/<\/script>/gi, '<\\/script>');
const profile = fs.readFileSync(path.join(HERE, '..', 'profile', 'profile.js'), 'utf8').replace(/<\/script>/gi, '<\\/script>');
const title = FULL ? 'Yugam: Medieval RTS (Smaran + MagicBlock)' : 'Yugam: Medieval RTS';
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="mobile-web-app-capable" content="yes" />
<meta name="description" content="A medieval real-time strategy game for phone and desktop. Play alone against the AI, or online with up to six players." />
<title>${title}</title>
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='12' fill='%230E131B'/><path d='M12 46L18 22L32 32L46 22L52 46Z' fill='%23EAB308' stroke='%23FEF08A' stroke-width='3' stroke-linejoin='round'/><circle cx='18' cy='18' r='4' fill='%23FDE047'/><circle cx='32' cy='14' r='4.5' fill='%23FDE047'/><circle cx='46' cy='18' r='4' fill='%23FDE047'/></svg>" />
<style>${css}</style>
</head>
<body>
<div id="smLoad" style="position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:#0e131b;color:#eab308;font:600 15px system-ui,-apple-system,Segoe UI,Roboto,sans-serif;letter-spacing:.08em"><div style="font:900 clamp(34px,9vw,64px)/1 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;letter-spacing:.12em">YUGAM</div><div style="width:min(240px,60vw);height:4px;background:rgba(255,255,255,.14);overflow:hidden"><i style="display:block;width:40%;height:100%;background:#eab308;animation:smLd 1.2s ease-in-out infinite alternate"></i></div><div>LOADING</div></div><style>@keyframes smLd{from{transform:translateX(-100%)}to{transform:translateX(250%)}}@media (prefers-reduced-motion:reduce){#smLoad i{animation:none;width:100%}}</style><script>(function(){var t=Date.now(),e=document.getElementById("smLoad");function ok(){var r=document.getElementById("root");return !!(r&&r.childElementCount)}var i=setInterval(function(){if(ok()||Date.now()-t>40000){clearInterval(i);if(e&&e.parentNode)e.parentNode.removeChild(e)}},120)})()</script>
<div id="root"></div>
<script>${smaran}</script>
<script>${profile}</script>
<script>${js}</script>
</body>
</html>
`;
fs.writeFileSync(OUT, html);
console.log(`[4/4] wrote ${path.relative(process.cwd(), OUT)} (${(fs.statSync(OUT).size / 1024 / 1024).toFixed(2)} MB)`);
