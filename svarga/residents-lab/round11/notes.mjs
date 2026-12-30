// Gives every training example exactly what the model gets in play: the city's note. Questions that code answers by itself (hard moments, unknown names) are mostly left out.
import {note,care,unheard} from "../m4/resident.mjs";import fs from "fs";const [,,i,o]=process.argv,T=JSON.parse(fs.readFileSync(i));let n=0,m=0,cut=0,h=0;
for(const t of T){t.b=t.b.filter(b=>{h=(h*31+7)%101;if(b[0]!=="react"&&(care(b[2])||unheard(t.card,b[2]))&&h>25){cut++;return false}return true});for(const b of t.b){const x=b[0]==="react"?"":note(t.card,b[2],b[1]);b.push(x);m++;if(x)n++}}
fs.writeFileSync(o,JSON.stringify(T.filter(t=>t.b.length)));console.log("examples",m,"with a note",n,"left to code",cut)
