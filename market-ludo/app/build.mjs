// Builds Market Ludo (src/, a copy of Ludo 3D's table) into one HTML file, ../index.html, then fills in the shared Smaran sign-in and profile
// scripts with login/build.py. usage: node build.mjs
import {build} from 'esbuild';
import {execSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const here = path.dirname(new URL(import.meta.url).pathname);
execSync('npx tailwindcss -i src/tw.css -o src/tw.out.css --minify', {cwd: here, stdio: 'ignore'});
const out = await build({entryPoints: [path.join(here, 'src', 'index.tsx')], bundle: true, minify: true, format: 'iife', target: 'es2020',
  jsx: 'automatic', write: false, outdir: 'out', legalComments: 'none', loader: {'.woff2': 'dataurl', '.woff': 'dataurl', '.mp3': 'dataurl'},
  define: {'process.env.NODE_ENV': '"production"'}, logLevel: 'warning'});
const js = out.outputFiles.find(f => f.path.endsWith('.js')).text.replace(/<\/script/gi, '<\\/script');
const css = out.outputFiles.find(f => f.path.endsWith('.css')).text;
const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<meta name="theme-color" content="#22120c">
<title>Market Ludo</title>
<meta name="description" content="Ludo moved by live prices. Four trending Solana tokens race round a 3D board, prices from CoinGecko. Pick one, no money, no wallet.">
<script>window.__PLAYGROUND_PREVIEW__=true;</script>
<style>${css}</style></head>
<body><div id="root"></div>
<script data-source="smaran.js"></script>
<script data-source="profile.js"></script>
<script data-source="ads.js"></script>
<script>${js}</script></body></html>`;
fs.writeFileSync(path.join(here, '..', 'index.html'), html);
execSync('python3 login/build.py', {cwd: path.join(here, '..', '..'), stdio: 'ignore'});
console.log(`wrote index.html (${(fs.statSync(path.join(here, '..', 'index.html')).size / 1048576).toFixed(2)} MB)`);
