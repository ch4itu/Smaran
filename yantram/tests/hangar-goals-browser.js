// Hangar goals: "N to go" on locked items, "Ready" when affordable, one pinned goal (Hangar top and start menu), kept
// over a reload. Served over http (a file:// page can lose its storage between loads). No sign-in, no chain.
// usage: node tests/hangar-goals-browser.js
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const srv = http.createServer((q, r) => { const f = path.join(__dirname, '..', 'index.html'); r.writeHead(200, { 'content-type': 'text/html' }); fs.createReadStream(f).pipe(r); }).listen(8799, '127.0.0.1');
let pass=0,fail=0;const C=(n,ok,d='')=>{ok?pass++:fail++;console.log((ok?'PASS ':'FAIL ')+n+(d?' | '+d:''))};
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const c=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
// a guest Wastelands save with 2 win points
await c.addInitScript(()=>{if(!localStorage.getItem('yt-wastes-v2'))localStorage.setItem('yt-wastes-v2',JSON.stringify({guest:{points:2,items:[]}}))});
const go=async()=>{await p.goto('http://127.0.0.1:8799/index.html');await p.waitForSelector('#ytHome.on',{timeout:90000});await p.waitForTimeout(1200)};globalThis.trace=async()=>p.evaluate(()=>({ar:!!globalThis.YT_ARMORY,ord:!!(globalThis.YT_ARMORY&&globalThis.YT_ARMORY.CHASSIS_ORDER),goal:localStorage.getItem('yt-goal-v1'),w:localStorage.getItem('yt-wastes-v2')}));
await go();
await p.click('#ytHome [data-act=hangar]');await p.waitForSelector('#ytHome .hg');await p.waitForTimeout(1500);
await p.click('#ytHome [data-act=region][data-v=wastes]');await p.waitForTimeout(800);
const chips=async()=>p.$$eval('#ytHome .chip',cs=>cs.map(x=>({id:x.dataset.v,em:(x.querySelector('em')||{}).textContent||''})));
let ch=await chips();console.log('mech tab chips:',ch.map(x=>x.id+':'+x.em).join(', '));
C('locked mechs show how many wins to go (cost 5, have 2 -> 3 to go)',ch.some(x=>/3 to go/.test(x.em)));
await p.click('#ytHome [data-act=hslot][data-v=primary]');await p.waitForTimeout(500);ch=await chips();
C('a locked main gun (cost 1) is marked Ready',ch.some(x=>x.em==='Ready'),ch.filter(x=>x.em).slice(0,3).map(x=>x.id+':'+x.em).join(', '));
await p.click('#ytHome [data-act=hslot][data-v=mech]');await p.waitForTimeout(400);
const titan=(await chips()).find(x=>/to go/.test(x.em)).id;
await p.click(`#ytHome .chip[data-v="${titan}"]`);await p.waitForTimeout(400);
const info=await p.$eval('#ytHangInfo',e=>e.innerText.replace(/\s+/g,' '));
C('the info says "3 more wins to <mech>"',/3 more wins to /.test(info),info.slice(0,140));
await p.click('#ytHome [data-act=pin]');await p.waitForTimeout(300);
const line=await p.$eval('#ytHome .hgoal',e=>e.innerText).catch(()=>null);
C('pinning shows the goal at the top of the Hangar',!!line&&/Goal: .* 3 more wins/.test(line),line);
C('the pin button now offers to unpin',/unpin/i.test(await p.$eval('#ytHome .pin',e=>e.innerText)));
ch=await chips();C('the goal chip is starred',ch.some(x=>x.id===titan&&/★/.test(x.em)));
// tap the goal line from another tab: it jumps back to the goal
await p.click('#ytHome [data-act=hslot][data-v=heavy]');await p.waitForTimeout(300);await p.click('#ytHome .hgoal');await p.waitForTimeout(400);
C('tapping the goal line opens that item',await p.$eval('#ytHome .chip.sel',e=>e.dataset.v)===titan);
// only one goal: pin another
const other=(await chips()).find(x=>/to go/.test(x.em)&&x.id!==titan);
if(other){await p.click(`#ytHome .chip[data-v="${other.id}"]`);await p.waitForTimeout(300);await p.click('#ytHome [data-act=pin]');await p.waitForTimeout(300);
 ch=await chips();C('pinning another replaces the goal (one goal only)',ch.filter(x=>/★/.test(x.em)).length===1&&ch.find(x=>x.id===other.id).em.includes('★'));}
// home screen + reload
await p.click('#ytHome [data-act=hback]');await p.waitForTimeout(600);
const home=await p.$eval('#ytHome [data-act=hangar]',e=>e.innerText.replace(/\s+/g,' ')).catch(()=>'');
C('the start menu shows the goal under Hangar',/Goal: /.test(home),home);
await go();
const home2=await p.$eval('#ytHome [data-act=hangar]',e=>e.innerText.replace(/\s+/g,' ')).catch(()=>'');
C('the goal survives a reload',/Goal: /.test(home2),home2+' '+JSON.stringify(await trace()));
// Classic signed out: no fake numbers
await p.click('#ytHome [data-act=hangar]');await p.waitForSelector('#ytHome .hg');await p.waitForTimeout(800);
await p.click('#ytHome [data-act=region][data-v=classic]');await p.waitForTimeout(500);
ch=await chips();C('Classic signed out: locked items show no made-up count',ch.every(x=>!/to go|Ready/.test(x.em)),ch.filter(x=>x.em).slice(0,2).map(x=>x.em).join(','));

await p.click('#ytHome [data-act=region][data-v=wastes]');await p.waitForTimeout(500);
C('no page errors',!errs.length,errs[0]||'');
console.log(pass+' passed, '+fail+' failed');await b.close();srv.close();process.exit(fail?1:0)})();
