// Adds to every example the note the city would add in play: the same code, so training and play can never differ.
import {note} from "./resident.mjs";import fs from "fs";const [,,i,o]=process.argv,T=JSON.parse(fs.readFileSync(i));let n=0,m=0,lost=0;
for(const t of T)for(const b of t.b){const x=note(t.card,b[2],b[1]);b.push(x);m++;if(x)n++;}
// a place the city could not recognise (a misspelt name) cannot be answered from a note: leave out those the model was never taught
fs.writeFileSync(o,JSON.stringify(T));console.log("examples",m,"with a note",n)
