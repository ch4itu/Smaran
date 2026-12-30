// Ludo with three residents in a real browser, from the talk to the end of the match, and what they remember.
// usage: serve the repository on 127.0.0.1:8123, then: node svarga/tests/residents-play-browser.mjs (needs playwright and Chrome)
import {chromium} from "playwright";const b=await chromium.launch({executablePath:"/usr/bin/google-chrome",args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
const cx=await b.newContext({viewport:{width:390,height:780},isMobile:true,hasTouch:true});await cx.route(u=>u.hostname!=="127.0.0.1",r=>r.abort());const p=await cx.newPage(),errs=[];p.on("pageerror",e=>errs.push(e.message));p.on("console",m=>{if(/Residents|Ludo table/.test(m.text()))errs.push(m.text())});
await p.goto("http://127.0.0.1:8123/svarga/index.html",{waitUntil:"commit"});await p.waitForFunction("globalThis.SVARGA_RESIDENTS",null,{timeout:400000});await p.waitForTimeout(3000);
console.log(await p.evaluate(()=>[SVARGA_RESIDENTS.company(),SVARGA_RESIDENTS.rivals().map(r=>r.name+" "+r.skill),!!SVARGA_SMARAN.playWith]));
const id=await p.evaluate(()=>{const L=SVARGA_RESIDENTS.life,t=Date.now()/1000;const s=L.crew.map(r=>L.state(r.id,t)).filter(s=>s.place).at(-1);SVARGA_RESIDENTS.open(s.id);return s.id});
const chips=()=>p.evaluate(()=>[...document.querySelectorAll("#residentPanel .rTalk + .rAsk button")].map(x=>x.textContent)),tap=async re=>{const l=await chips(),i=l.findIndex(x=>re.test(x));if(i<0)return console.log("no",re,l);await p.locator("#residentPanel .rTalk + .rAsk button").nth(i).tap();await p.waitForTimeout(500);return 1};
for(let i=0;i<8&&!(await chips()).some(x=>/play Ludo/.test(x));i++)await tap(/./);await tap(/play Ludo/);console.log(await p.evaluate(()=>[...document.querySelectorAll(".rTalk p")].slice(-2).map(x=>x.textContent)),await chips());await tap(/Go to the table/);
await p.waitForSelector("#ludoGame",{timeout:60000});await p.waitForFunction(()=>/Tap|rolled/.test(document.querySelector("#ludoGame .gSay").textContent),null,{timeout:120000});console.log("seats",await p.evaluate(()=>[...document.querySelectorAll(".gSeats span span")].map(x=>x.textContent)));
await p.evaluate(()=>{const s=globalThis.__said=[];setInterval(()=>{for(const x of document.querySelectorAll("#smaranTags span b")){const l=x.parentElement.textContent;if(s.at(-1)!==l&&x.parentElement.style.display!=="none")s.push(l)}},120)});
await p.getByText("Auto",{exact:true}).click();await p.waitForTimeout(6000);
let done=false;for(let i=0;i<50&&!done;i++){await p.waitForTimeout(6000);done=await p.evaluate(()=>/win/.test(document.querySelector("#ludoGame .gSay").textContent))}
console.log("ended",done,await p.evaluate(()=>[document.querySelector("#ludoGame .gSay").textContent,__said]));await p.waitForTimeout(800);
await p.getByText("Get up").click();await p.waitForTimeout(1500);await p.evaluate(i=>SVARGA_RESIDENTS.open(i),id);await p.waitForTimeout(500);console.log("after",await p.evaluate(()=>document.querySelector(".rTalk p").textContent),await chips());await tap(/Remember our/);console.log(await p.evaluate(()=>[...document.querySelectorAll(".rTalk p")].at(-1).textContent));
console.log(errs);await b.close();
