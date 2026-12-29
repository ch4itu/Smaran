// usage: node run.mjs kit.bin questions.json out.json     the whole path a player's words take, as on the page
import fs from "fs";import {openKit} from "./open.mjs";const [,,k,i,o]=process.argv,b=fs.readFileSync(k),K=openKit(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)),T=JSON.parse(fs.readFileSync(i));
for(const x of T){const r=K.reply(x.card,x.question,x.prev);x.reply=r.say;x.k=r.kind;x.how=r.how;x.score=r.score}fs.writeFileSync(o,JSON.stringify(T));
