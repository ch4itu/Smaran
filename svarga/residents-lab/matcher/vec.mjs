// lines of the bank -> numbers, with the page's own reader. usage: node vec.mjs model.bin bank.json out.i8
import fs from "fs";import {reader} from "./bert.mjs";import {Worker,isMainThread,workerData,parentPort} from "worker_threads";
const [,,m,b,o]=process.argv,load=m=>{const f=fs.readFileSync(m);return reader(f.buffer.slice(f.byteOffset,f.byteOffset+f.length))};
if(isMainThread){const Q=JSON.parse(fs.readFileSync(b)).map(x=>x[0].replace(/^\+/,"")),seen=new Map;const file=o+".cache.json";if(fs.existsSync(file))for(const [q,v] of JSON.parse(fs.readFileSync(file)))seen.set(q,v);const todo=[...new Set(Q)].filter(q=>!seen.has(q));
 await Promise.all([0,1].map(i=>new Promise(r=>{const w=new Worker(new URL(import.meta.url),{argv:[m],workerData:todo.filter((_,j)=>j%2===i)});w.on("message",l=>{for(const [q,v] of l)seen.set(q,v);r()})})));
 fs.writeFileSync(file,JSON.stringify([...seen]));const out=new Int8Array(Q.length*384);Q.forEach((q,i)=>out.set(seen.get(q),i*384));fs.writeFileSync(o,out);console.log("lines",Q.length,"new",todo.length)}
else{const R=load(process.argv[2]);parentPort.postMessage(workerData.map(q=>[q,[...R.read(q)].map(x=>Math.max(-127,Math.min(127,Math.round(x*300))))]))}
