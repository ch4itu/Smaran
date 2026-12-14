// Builds vegam/ludo3d.bundle.js (Three.js + ludo3d.js, minified) for login/build.py to inline into the page.
// usage: node vegam/3d/build.mjs   (uses the esbuild and three packages installed for ludo-freeflow-3d/app)
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const here = path.dirname(new URL(import.meta.url).pathname);
const app = path.join(here, '..', '..', 'ludo-freeflow-3d', 'app');
const require = createRequire(path.join(app, 'package.json'));
const { build } = require('esbuild');
const out = path.join(here, '..', 'ludo3d.bundle.js');
await build({ entryPoints: [path.join(here, 'ludo3d.js')], bundle: true, minify: true, format: 'iife', target: 'es2020', outfile: out,
  nodePaths: [path.join(app, 'node_modules')], legalComments: 'none', logLevel: 'warning',
  banner: { js: '/*! Vegam 3D board. Includes three.js (MIT, https://threejs.org). */' } });
console.log('wrote ludo3d.bundle.js', (fs.statSync(out).size / 1024).toFixed(0), 'KB');
