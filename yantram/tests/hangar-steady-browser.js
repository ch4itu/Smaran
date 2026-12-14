// The Hangar must not move when the tab or the pick changes: for every tab and every pick, the tabs, the list, the
// turntable, the main button and the whole side panel stay where they are (phone, small phone, landscape).
// usage: node tests/hangar-steady-browser.js   (opens yantram/index.html from disk; no sign-in, no chain)
const { chromium } = require('playwright');
const path = require('path');
let bad = 0;
(async()=>{
 const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
 for (const [n,w,h] of [['phone',390,844],['small',360,640],['land',844,390]]) {
  const c=await b.newContext({viewport:{width:w,height:h},hasTouch:true,isMobile:true});
  const p=await c.newPage();
  await p.goto('file://'+path.resolve(__dirname,'..','index.html'));
  await p.waitForSelector('#ytHome.on',{timeout:60000}); await p.waitForTimeout(1500);
  await p.click('#ytHome [data-act=hangar]'); await p.waitForSelector('#ytHome .hg',{timeout:20000}); await p.waitForTimeout(2500);
  const rows=[];
  const tabs=await p.$$eval('#ytHome .tabs button',bs=>bs.map(x=>x.dataset.v));
  for(const t of tabs){
    await p.click(`#ytHome [data-act=hslot][data-v=${t}]`); await p.waitForTimeout(350);
    const chips=await p.$$eval('#ytHome .chip',cs=>cs.map(x=>x.dataset.v));
    for(const id of chips){
      await p.click(`#ytHome .chip[data-v="${id}"]`); await p.waitForTimeout(250);
      // clicking scrolls the item into view; measure the layout, not the scroll position
      await p.evaluate(()=>{scrollTo(0,0);document.querySelectorAll('#ytHome, #ytHome *').forEach(e=>{if(e.scrollTop)e.scrollTop=0})});
      const m=await p.evaluate(()=>{const r=s=>{const e=document.querySelector(s);if(!e)return null;const q=e.getBoundingClientRect();return [Math.round(q.top),Math.round(q.height)]};
        return {tabs:r('#ytHome .tabs'),chips:r('#ytHome .chips'),info:r('#ytHome .hi'),earn:r('#ytHome .earn'),use:r('#ytHome .use'),stage:r('#ytHome .stage'),side:r('#ytHome .side')}});
      rows.push([t,id,m]);
    }
  }
  // positions that differ by at most 1 px (sub-pixel rounding) count as the same
  const sig=k=>{const v=rows.map(r=>r[2][k]).filter(Boolean);if(v.length<rows.length)return new Set(rows.map(r=>JSON.stringify(r[2][k]))).size;
    const spread=i=>Math.max(...v.map(x=>x[i]))-Math.min(...v.map(x=>x[i]));return spread(0)<=1&&spread(1)<=1?1:1+spread(0)+spread(1)};
  for (const k of ['tabs','chips','stage','use','side']) { const d=sig(k); const ok=d===1; if(!ok) bad++; console.log((ok?'PASS':'FAIL'),n,k,'stays put in',rows.length,'states (distinct positions: '+d+')'); }
  await c.close();
 }
 await b.close();
 console.log(bad?bad+' FAILED':'all steady');process.exit(bad?1:0);
})().catch(e=>{console.error(e.message);process.exit(1)});
