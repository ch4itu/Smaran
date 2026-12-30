// One set of rules for the page, the tests and the city. No model needed here: code updates the card, the model only talks.
export const card=s=>[`You are ${s.name}, a ${s.trait} resident of Svarga.`,`Job: ${s.job} at ${s.work}, level ${s.level}.`,
 s.home&&`Home: ${s.home}.`,s.mood&&`Mood: ${s.mood}${s.why?`, because ${s.why}`:""}.`,`Now at: ${s.now}.`,s.today&&`Today: ${s.today}.`,
 s.friend&&(s.friend.name?`Friend: ${s.friend.name}, ${/^[aeiou]/.test(s.friend.job)?"an":"a"} ${s.friend.job}. Lately: ${s.friend.lately}.`:"Friend: none yet."),
 s.next&&`Next: ${s.next}.`,s.learned&&`Learned: ${s.learned}.`,s.visitor?.name&&`Visitor: ${s.visitor.name}${s.visitor.note?`, ${s.visitor.note}`:""}.`].filter(Boolean).join("\n");
const mood=(s,m,w)=>{s.mood=m;s.why=w};
// Returns a new state, or null when the event does not fit this resident.
export function apply(state,e){const s=structuredClone(state);
 switch(e.type){
 case"job_done":s.level=Math.min(9,s.level+1);if(e.what)s.today=e.what;mood(s,"happy","I finished a hard job");break;
 case"job_failed":mood(s,"sad","a job went wrong");s.next="try the job again";break;
 case"taught":if(!e.what)return null;s.learned=e.what;break;
 case"argued":if(!e.who||e.who!==s.friend?.name)return null;s.friend.lately=`argued about ${e.what}`;mood(s,"sad",`${e.who} and I argued`);break;
 case"made_peace":if(!e.who||e.who!==s.friend?.name)return null;s.friend.lately="made peace with each other";mood(s,"peaceful",`${e.who} and I made peace`);break;
 case"visitor_name":if(!e.name)return null;if(s.visitor?.name!==e.name)s.visitor={name:e.name};break;
 case"visitor_likes":if(!s.visitor?.name)return null;s.visitor.note=`likes ${e.what}`;break;
 default:return null}
 return s}
// What a player's own words let a resident keep. Only plain statements count.
const NOT=/^(a|an|the|not|so|very|just|here|new|from|in|at|sad|happy|tired|fine|ok|okay|good|bad|bored|lost|sorry|lonely|angry|back|going|leaving|looking|feeling|sick|busy|ready|done|sure|your|also|really|glad|hungry)$/i;
export function hear(text){const t=text.trim();let m=t.match(/^(?:hi,? |hello,? |hey,? )?(?:my name is|my name's|call me|you can call me)\s+([\p{L}]{2,15})\b/iu)||t.match(/^(?:hi,? |hello,? |hey,? )?(?:i am|i'm|im)\s+([\p{L}]{2,15})[.!]?(?:,? by the way[.!]?)?$/iu);
 if(m&&!NOT.test(m[1])&&!/ing$/i.test(m[1]))return{type:"visitor_name",name:m[1][0].toUpperCase()+m[1].slice(1)};
 m=t.match(/^i (?:really )?(?:like|love) ([\p{L} ]{3,30})[.!]?$/iu);if(m&&!/^(you|this|it|that|him|her|them|to)\b/i.test(m[1]))return{type:"visitor_likes",what:m[1].trim()};return null}
const clean=t=>String(t).replace(/<\|/g,"").replace(/\s+/g," ").trim().slice(0,240);
export const prompt=(s,q,prev)=>`<|im_start|>system\n${card(s)}<|im_end|>\n`+(prev?`<|im_start|>user\n${clean(prev.q)}<|im_end|>\n<|im_start|>assistant\n${clean(prev.a)}<|im_end|>\n`:"")+`<|im_start|>user\n${clean(q)}<|im_end|>\n<|im_start|>assistant\n`;
// The model never spells a real name. It works with short stand-in names, and code puts the real ones back.
const STAND=["Max","Paula","Oscar","Sara","Leo","Maya","Ivan","Rosa"],esc=x=>x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),swap=(t,map)=>map.length?t.replace(new RegExp(`(?<![\\p{L}\\p{M}])(${map.map(m=>esc(m[0])).join("|")})(?![\\p{L}\\p{M}])`,"giu"),x=>map.find(m=>m[0].toLowerCase()===x.toLowerCase())[1]):t;
export function mask(text,names){const real=[...new Set(names.filter(Boolean))],pool=STAND.filter(n=>!new RegExp(`(?<!\\p{L})${n}(?!\\p{L})`,"iu").test(text)),map=real.slice(0,pool.length).map((n,i)=>[n,pool[i]]);return{text:swap(text,map),back:r=>swap(r,map.map(([a,b])=>[b,a]))}}
export const namesOf=t=>[/^You are ([\p{L}]+),/mu,/^Friend: ([\p{L}]+), /mu,/^Visitor: ([\p{L}]+)/mu].map(r=>t.match(r)?.[1]);
export const ready=(s,q,prev)=>{const p=prompt(s,q,prev);return mask(p,namesOf(card(s)))};
