import {chromium} from "playwright";import assert from "node:assert";import fs from "fs";
const b=await chromium.launch({executablePath:"/usr/bin/google-chrome"});const c=await b.newContext({viewport:{width:390,height:780}});let p=await c.newPage();const net=[];p.on("request",r=>{if(!/^(file|blob|data):/.test(r.url()))net.push(r.url())});p.on("pageerror",e=>console.log("PE",e.message));await c.setOffline(true);
const t0=Date.now(),url="file://"+process.cwd()+"/svarga-residents-test.html";const open=async()=>{await p.goto(url,{timeout:100000});await p.waitForFunction("window.ready",null,{timeout:120000});assert.equal(await p.evaluate("window.ready"),1)};await open();console.log("load s",(Date.now()-t0)/1000);
const idle=()=>p.waitForFunction("!document.getElementById('q').disabled",null,{timeout:60000}),ms=[];
const q=async t=>{await p.fill("#q",t);await p.click("#go");await idle();ms.push(await p.evaluate("window.last"));const r=await p.locator("#c p").last().innerText();console.log("Q:",t,"| A:",r);return r};
const tap=async t=>{await p.click(`#ev >> text=${t}`);await idle();console.log("EVENT",t,"|",await p.locator("#c p").last().innerText())},hd=()=>p.innerText("header");
await q("My name is Chaitanya");await q("I love old Telugu films");assert.match(await hd(),/Chaitanya, likes old Telugu films/);
await q("I am worried");assert.match(await hd(),/Chaitanya, likes old Telugu films/);{const r=await q("I'm having the worst day");assert.match(r,/^I am sorry/)}await q("Who is Davis?");await q("What do you and Davis do?");await q("What does Davis do?");await q("Will you make peace?");await tap("Friend says sorry");assert.match(await hd(),/peaceful/);await q("How are you?");await q("why?");
await tap("Finish a hard job");assert.match(await hd(),/level 4/);
await p.reload();await p.waitForFunction("window.ready",null,{timeout:120000});assert.match(await hd(),/level 4[\s\S]*Chaitanya, likes/);const r=await q("Do you know my name?");assert.match(r,/Chaitanya/);await q("What do I like?");
await p.click("#who >> text=Kabir");assert.ok(!/Chaitanya/.test(await hd()));await tap("Friend says sorry");await q("Are you and Iris okay?");await q("How much is a delivery worth?");
await p.click("#who >> text=Nila");assert.ok(await p.locator("#ev >> text=Friend says sorry").isDisabled());await q("Do you have a friend?");await q("ok I'm off, see ya");
ms.sort((a,b)=>a-b);console.log("reply ms median",ms[ms.length>>1],"max",ms.at(-1),"outside requests",net.length);
let rss=0;for(const d of fs.readdirSync("/proc"))if(/^\d+$/.test(d))try{const cl=fs.readFileSync(`/proc/${d}/cmdline","utf8`.replace('","utf8',""),"utf8");if(cl.includes("--type=renderer")){const m=fs.readFileSync(`/proc/${d}/status`,"utf8");rss=Math.max(rss,+m.match(/VmHWM:\s+(\d+)/)[1])}}catch{}
console.log("page peak memory MB",Math.round(rss/1024));await p.screenshot({path:"ui3.png"});await b.close();
