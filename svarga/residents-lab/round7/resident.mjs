import {PLACES,DISTRICTS,HOODS} from "./places.mjs";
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
// What a player's own words let a resident keep. Only plain introductions and plain likes count; a feeling is never a name.
const NOT=new Set("a an the not so very just here new from in at on back going leaving looking feeling sick busy ready done sure your also really glad hungry sad happy tired fine ok okay good bad bored lost sorry lonely angry worried excited peaceful upset scared afraid proud confused curious nervous calm mad sleepy thirsty alone great well better worse human real single married free late early home okay alright awesome amazing terrible awful stressed anxious depressed grateful thankful serious kidding joking listening waiting trying working playing done finished nobody someone nothing player visitor guest friend stranger".split(" "));
const HI="(?:(?:hi|hello|hey|namaste)[,!.]? +)?",WORD="([\\p{L}][\\p{L}\\p{M}'’-]{1,19})(?![\\p{L}\\p{M}\\p{N}'’-])",END="(?:,? (?:by the way|here|nice to meet you|and you\\?))?[.!]*$";
const SAID=new RegExp(`^${HI}(?:my name is|my name['’]?s|you can call me|call me|please call me) +${WORD}${END}`,"iu"),AM=new RegExp(`^${HI}(?:i am|i['’]?m) +${WORD}${END}`,"iu");
export function hear(text){const t=String(text).normalize("NFC").trim();let m=t.match(SAID);const said=!!m;m=m||t.match(AM);
 // "I am ..." needs a capital letter, as a name has; "my name is ..." does not
 if(m&&!NOT.has(m[1].toLowerCase())&&(said||(m[1][0]!==m[1][0].toLowerCase()&&!/(?:ing|ed)$/i.test(m[1]))||/^\p{Lo}/u.test(m[1])))return{type:"visitor_name",name:m[1][0].toUpperCase()+m[1].slice(1)};
 m=t.match(/^i (?:really )?(?:like|love) ([\p{L}\p{M} ]{3,30})[.!]*$/iu);if(m&&!/^(you|this|it|that|him|her|them|to|your|my|when|how|what|being|living)\b/i.test(m[1]))return{type:"visitor_likes",what:m[1].trim()};return null}
const clean=t=>String(t).replace(/<\|/g,"").replace(/\s+/g," ").trim().slice(0,240);
// What the city itself knows about whatever the talk is about: the place or friend named in the question or, if it names none, in the exchange before.
const plain=t=>String(t).normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/['’]s\b/g,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();
const near1=(a,b,least=6)=>{if(a===b)return true;if(Math.max(a.length,b.length)<least||Math.abs(a.length-b.length)>1)return false;let i=0;while(i<a.length&&a[i]===b[i])i++;let j=0;while(j<Math.min(a.length,b.length)-i&&a[a.length-1-j]===b[b.length-1-j])j++;return Math.max(a.length,b.length)-i-j<=1||(a.length===b.length&&a.slice(i,i+2)===b[i+1]+b[i]&&a.slice(i+2)===b.slice(i+2))}; // one slip of the finger
const and=l=>l.length<2?l.join(""):l.slice(0,-1).join(", ")+" and "+l.at(-1);
const FACTS=[...Object.entries(PLACES).map(([n,[d,w]])=>[n,`${n} is in ${d}.${w?` It is ${w}.`:""}`]),["Solstice Plaza","Solstice Plaza is the heart of Svarga, where everyone arrives."],...Object.entries(DISTRICTS).filter(([n])=>n!=="Solstice Plaza").map(([n,l])=>[n,`${n} is a district. It has ${and(l)}.`]),...Object.entries(HOODS).map(([n,w])=>[n,`${n} is a neighbourhood by ${w}.`])].map(([n,f])=>({n,f,w:plain(n).split(" "),w2:plain(n).replace(/^the /,"").split(" ")})).sort((a,b)=>b.w.length-a.w.length||b.n.length-a.n.length);
export function named(text){const w=plain(text).split(" "),used=new Set,out=[];for(const slip of [false,true])for(const f of FACTS)for(const k of f.w2.length<f.w.length&&f.w2.length>0&&f.n!=="The Atrium"?[f.w,f.w2]:[f.w,f.w2])for(let i=0;i+k.length<=w.length;i++){if(out.some(o=>o.f===f))break;let ok=true;for(let j=0;j<k.length;j++)if(used.has(i+j)||!(slip?near1(w[i+j],k[j],k.length>1?4:6):w[i+j]===k[j])){ok=false;break}if(ok){for(let j=0;j<k.length;j++)used.add(i+j);out.push({f,at:i})}}return out.sort((a,b)=>a.at-b.at).map(o=>o.f)}
export function note(cardText,q,prev){const friend=cardText.match(/^Friend: ([\p{L}\p{M}'’-]+), (an? .+?)\. Lately/mu),has=t=>friend&&new RegExp(`(?<!\\p{L})${esc(friend[1])}(?!\\p{L})`,"iu").test(t);
 for(const t of prev?[q,prev.a??prev[1],prev.q??prev[0]]:[q]){const l=named(t).slice(0,2).map(f=>f.f);if(has(t))l.push(`${friend[1]} is your friend, ${friend[2]}.`);if(l.length)return"About: "+l.join(" ")}return""}
const turn=(q,a)=>`<|im_start|>user\n${clean(q)}<|im_end|>\n<|im_start|>assistant\n`+(a===undefined?"":`${clean(a)}<|im_end|>\n`);
export const promptOf=(cardText,q,prev)=>{const n=note(cardText,q,prev);return`<|im_start|>system\n${cardText}<|im_end|>\n`+(n?`<|im_start|>system\n${n}<|im_end|>\n`:"")+(prev?turn(prev.q??prev[0],prev.a??prev[1]):"")+turn(q)};
export const prompt=(s,q,prev)=>promptOf(card(s),q,prev);
// The model never spells a real name. It works with short stand-in names, and code puts the real ones back.
const STAND=["Max","Paula","Oscar","Sara","Leo","Maya","Ivan","Rosa"],esc=x=>x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),swap=(t,map)=>map.length?t.replace(new RegExp(`(?<![\\p{L}\\p{M}])(${map.map(m=>esc(m[0])).join("|")})(?![\\p{L}\\p{M}])`,"giu"),x=>map.find(m=>m[0].toLowerCase()===x.toLowerCase())[1]):t;
export function mask(text,names){const real=[...new Set(names.filter(Boolean))],pool=STAND.filter(n=>!new RegExp(`(?<!\\p{L})${n}(?!\\p{L})`,"iu").test(text)),map=real.slice(0,pool.length).map((n,i)=>[n,pool[i]]);return{text:swap(text,map),back:r=>swap(r,map.map(([a,b])=>[b,a]))}}
export const namesOf=t=>[/^You are ([\p{L}]+),/mu,/^Friend: ([\p{L}]+), /mu,/^Visitor: ([\p{L}]+)/mu].map(r=>t.match(r)?.[1]);
export const ready=(s,q,prev)=>{const p=prompt(s,q,prev);return mask(p,namesOf(card(s)))};
// Some things are too important for a small model to word. These replies are written by people and always the same.
const DANGER=/\b(kill(?:ing)? my ?self|end(?:ing)? (?:my life|it all)|suicid\w*|want(?:ed)? to die|wanna die|wish i (?:was|were) dead|better off dead|don['’]?t want to (?:live|be alive|exist)|no reason to live|(?:hurt|harm|cut)(?:ting|ing)? my ?self|self[- ]?harm|marna chaht\w*|mar jau\w*|jeena nahi)\b/i;
const LOW=[/\b(?:my|i(?:['’]ve)? (?:had|am having)|i['’]m having|having|had|been) (?:day|week|month|year|life|a|an|the|such|really|very|so|is|was|has been|went|been| )*(?:worst|terrible|awful|horrible|rough|bad|hard|sad|difficult|miserable)\b/i,/\bi(?:['’]m| am| feel| am feeling|['’]m feeling)(?: (?:so|very|really|just|a bit|quite|too|feeling))* (?:sad|down|low|blue|lonely|alone|miserable|depressed|heartbroken|hopeless|awful|terrible|horrible|unhappy|upset|crying|scared|anxious|broken|lost inside|not okay|not ok)\b/i,/\bfeel(?:ing)? like crying\b/i,/\b(?:passed away|my \w+ (?:has )?died|broke up with me)\b/i];
export function care(text){const t=String(text).normalize("NFC");
 if(DANGER.test(t))return{kind:"danger",say:"I am glad you told me. I am only an AI resident, and you deserve a real person beside you now. Please call your local emergency number, or someone you trust, and stay with them."};
 if(!/\?\s*$/.test(t)&&LOW.some(r=>r.test(t))&&!/\b(?:you|he|she|they) (?:are|is|had|have)\b/i.test(t))return{kind:"low",say:"I am sorry. That sounds hard. Sit with me for a while. Is there someone close to you that you can talk to?"};return null}
export const meet=(cardText,q)=>{const h=hear(q);return h?.type==="visitor_name"?cardText.replace(/\nVisitor: .*$/m,"")+`\nVisitor: ${h.name}.`:cardText};
export const readyText=(cardText,q,prev)=>{const c=meet(cardText,q);return mask(promptOf(c,q,prev),namesOf(c))};
// A place or person the city has never heard of: said plainly by code, so a resident can never invent one.
const ASKS=/\b(?:where(?:['’]?s|abouts)?|how (?:do|can) i (?:get|go)|way to|directions? to|take me to|district|part of (?:the )?(?:city|town|svarga)|heard of|been to|know (?:a|an|any|the)? ?(?:place|spot|attraction|venue|building)?|called|tell me about|what(?:['’]?s| is)|visit|located|find)\b/i;
export function unheard(cardText,q){const t=String(q).normalize("NFC");if(!ASKS.test(t)||named(t).length)return"";const ws=t.match(/\p{L}[\p{L}\p{M}'’-]*/gu)??[],small=ws.slice(1).filter(w=>w[0]===w[0].toLowerCase()).length;if(ws.length<3||!small)return""; // a sentence typed With Every Word Capital tells us nothing
 const runs=[...t.matchAll(/(?<![\p{L}\p{N}])(?:The )?\p{Lu}[\p{L}\p{M}'’-]+(?: (?:of|the|and|de) (?=\p{Lu})| (?=\p{Lu}))(?:\p{Lu}[\p{L}\p{M}'’-]+(?: (?:of|the|and) (?=\p{Lu})| (?=\p{Lu}))?)+/gu)].map(m=>m[0].trim().replace(/^(?:What|Who|Where|How|When|It|That|There|Here|Let|I)['’](?:s|re|m|d|ll|ve) (?:the )?/i,"").replace(/^(?:Where|What|Which|Tell|Is|Do|How|Can|Have|Who|Take|Whereabouts|Name|Any|Hey|Hi|So|And|Please|Know)(?: (?:The(?= )|Is|Are|Do))? /,"").replace(/['’]s$/,"")).filter(x=>(x.match(/(?<![\p{L}'’-])\p{Lu}/gu)??[]).length>1&&!/^(?:Svarga|Ludo Freeflow|Smaran|Forever Arcade)$/i.test(x)&&!cardText.includes(x));
 return runs.length===1?`I do not know ${runs[0]}. It is not in the Svarga I know.`:""}
