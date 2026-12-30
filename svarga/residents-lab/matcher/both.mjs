// Two minds, one voice. The matcher and the small model each answer; the resident speaks at once only when they mean the
// same. When they differ, nothing is guessed: the player taps what they meant. Fixed care lines come before both.
import {frame} from "./speak.mjs";
const DULL=new Set("that have here with your this know about don't i'm it's what they them there from into been".split(" "));
const words=t=>new Set((t.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").match(/[a-z0-9'’]+/g)??[]).filter(w=>(w.length>3||/^\d+$/.test(w))&&!DULL.has(w)));
const plain=t=>t.toLowerCase().replace(/[^a-z0-9 ]/g,"").trim();
export const same=(a,b)=>{if(plain(a)===plain(b))return 1;const x=words(a),y=words(b);if(!x.size||!y.size)return 0;let n=0;for(const w of x)if(y.has(w))n++;return n/Math.min(x.size,y.size)};
const LOST="Sorry, I didn't follow. Can you say it another way?",KNOW=+(globalThis.process?.env?.KNOW??.8);
const TOP=+(globalThis.process?.env?.TOP??.8),LOW=+(globalThis.process?.env?.LOW??.8);
const UNSURE=/^(?:ask|lost|noise)$/,FIXED=/^(?:danger|low|harm|name|met|like|company|doctor|ai|sum|towers|namelike|app|off)$/;
export function maker(K){const all=[...new Set(K.kinds.map(k=>k[0]))].filter(k=>!/^(?:\+|too|you|danger|low)$/.test(k));
 // every way the city itself would say one kind of answer
 const ways=(k,x,q)=>{const o=new Set;for(let i=0;i<6;i++)try{const a=K.answer(k,x,q+"~".repeat(i));if(a&&!/undefined|null/.test(a))o.add(a)}catch{}return[...o]};
 const needs=r=>!(r.how==="first"||r.how==="net"||r.how==="tap"||FIXED.test(r.kind));
 /** r: the matcher's reply. g: the model's words, or "" when it could not answer. */
 function decide(r,g,card,q,prev){if(!needs(r)||!g)return r;const x=frame(card,q,prev),tail=r.say.match(/ If something is wrong and you need help.*$/)?.[0]??"",sure=!UNSURE.test(r.kind);
  if(sure&&Math.max(same(g,r.say),...(r.how==="match"||r.how==="detail"?ways(r.kind,x,q).map(w=>same(g,w)):[]))>=.5)return{...r,how:"both"};
  // which of the city's own answers did the model mean? Only those may be said, so no invented fact reaches the player
  let best=null,top=.6;for(const k of all){const label=K.label(k,x);if(!label)continue;for(const w of ways(k,x,q)){const s=same(g,w);if(s>top){top=s;best={label,kind:k,places:x.places,hood:x.hood,district:x.district};if(s===1)break}}if(top===1)break}
  // unsure alone, but the matcher's first guess is exactly what the model means: that is agreement too
  if(!sure&&best&&top>=TOP&&r.near?.[0]?.[0]===best.kind&&r.near[0][1]>=LOW)return{say:K.choose(card,best).say,kind:best.kind,how:"both",near:r.near};
  // the model plainly does not know, and the matcher has nothing good either: say so, and do not offer silly choices
  if(!sure&&(r.near?.[0]?.[1]??0)<KNOW){if(/^I (?:did not|do not|didn't|don't) (?:understand|follow)/.test(g))return{...r,say:LOST+tail,kind:"lost",how:"both",choices:undefined};if(/^I (?:do not|don't) (?:know|recall|have)/.test(g))return{...r,say:(/about you\b/.test(g)?"I don't know that about you. You have not told me.":"I don't know that. I know Svarga and my own work.")+tail,kind:"unknown",how:"both",choices:undefined}}
  // "I don't know" from the matcher, while the model found it on the resident's own card
  if(r.kind==="unknown"&&best&&/^(?:today|next|learned|lately|why)$/.test(best.kind)&&top>=TOP)return{say:K.choose(card,best).say,kind:best.kind,how:"both",near:r.near};
  const out=[],add=c=>{if(c&&c.label&&!out.some(o=>o.label===c.label)&&out.length<3)out.push(c)};
  if(sure)add({label:K.label(r.kind,x),kind:r.kind,places:x.places,hood:x.hood,district:x.district,say:r.say});add(best);for(const c of r.choices??[])add(c);
  if(sure&&!out[0]?.say)return r; // an answer with no short name for it stays as it is
  return out.length?{say:"I want to be sure. Did you mean one of these?"+tail,kind:"ask",how:"differ",near:r.near,choices:out}:r}
 return{decide,needs}}
