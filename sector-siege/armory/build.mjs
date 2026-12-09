// Builds armory.js (inlined into the game by ../build.py). Run: node sector-siege/armory/build.mjs
// react, @react-three/fiber and three come from the game itself at run time (globalThis.SS_RT, SS_THREE).
import * as esbuild from 'esbuild';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url));
const shim = (n) => path.join(here, 'shims', n);
const map = {'react': shim('react.js'), 'react/jsx-runtime': shim('jsx-runtime.js'), '@react-three/fiber': shim('fiber.js'), 'three': shim('three.js')};
const plugin = {
  name: 'game-runtime',
  setup(b) {
    b.onResolve({filter: /^(react|react\/jsx-runtime|@react-three\/fiber|three)$/}, (a) => ({path: map[a.path]}));
    b.onLoad({filter: /armory[\\/][^\\/]+\.tsx?$/}, async (a) => ({
      contents: (await readFile(a.path, 'utf8')).replace(/import \* as THREE from 'three';/g, "import THREE from 'three';"),
      loader: a.path.endsWith('x') ? 'tsx' : 'ts',
    }));
  },
};
await esbuild.build({
  entryPoints: [path.join(here, 'index.tsx')],
  bundle: true, format: 'iife', target: 'es2020', jsx: 'automatic', minify: true, legalComments: 'none',
  outfile: path.join(here, 'armory.js'), plugins: [plugin], logLevel: 'warning',
});
console.log('wrote armory.js');
