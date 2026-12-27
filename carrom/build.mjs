// Builds carrom/index.html, one self-contained page, from carrom/src and login/smaran.js: node carrom/build.mjs [--check]
import fs from 'node:fs';import path from 'node:path';import{fileURLToPath}from'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)),r=f=>fs.readFileSync(path.join(here,f),'utf8'),js=(n,s)=>`<script data-source="${n}">\n${s}</script>`;
const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Carroms</title><meta name="description" content="Carroms against the computer, on one phone, or online with a username and a password."><meta name="theme-color" content="#f3ede3">
<script>try{document.documentElement.dataset.theme=(JSON.parse(localStorage.getItem('smaran.carrom.set'))||{}).theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch(e){}</script>
<style>
${r('src/style.css')}</style></head><body>
${r('src/body.html')}
${js('sim.js',r('src/sim.js'))}
${js('games.js',r('src/games.js'))}
${js('art.js',r('src/art.js'))}
${js('sound.js',r('src/sound.js'))}
${js('game.js',r('src/game.js'))}
${js('smaran.js',r('../login/smaran.js'))}
${js('online.js',r('src/online.js'))}
</body></html>
`,out=path.join(here,'index.html');
if(process.argv.includes('--check')){if(fs.readFileSync(out,'utf8')!==html){console.error('carrom/index.html is out of date: node carrom/build.mjs');process.exit(1)}console.log('ok carrom/index.html')}
else{fs.writeFileSync(out,html);console.log('wrote carrom/index.html',html.length)}
