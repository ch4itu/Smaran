import {apply,card,care,turn,unheard} from "./resident.mjs";
const $=i=>document.getElementById(i),BASE=[{name:"Meera",trait:"warm",job:"boat mechanic",work:"Sunrise Strand",level:3,home:"Reed Row in Willowbend",mood:"lonely",now:"Svarga Forum",today:"repaired a yacht",friend:{name:"Davis",job:"gardener",lately:"argued about the lamps"},next:"test the new rudder"},
{name:"Kabir",trait:"grumpy",job:"baker",work:"Drift Market",level:8,home:"Silk Road in Lotus Ferry",mood:"tired",why:"I started before sunrise",now:"Drift Market",today:"baked sixty loaves",friend:{name:"Iris",job:"teacher",lately:"cooked dinner together"},next:"test a fig pastry"},
{name:"Nila",trait:"curious",job:"librarian",work:"Moonleaf Library",level:5,home:"Lily Lane in Violet Marsh",mood:"excited",why:"the festival is near",now:"Moonleaf Library",today:"found a lost atlas",friend:{},next:"open the night reading room"}];
const KEY="svargaResidentsTestM2",fresh=()=>structuredClone(BASE);let R;try{R=JSON.parse(localStorage[KEY])}catch{}if(!Array.isArray(R)||R.length!=BASE.length)R=fresh();
let k=0,busy=false,prev=null,w=null,state="asleep",n=0;const wait=new Map,save=()=>{try{localStorage[KEY]=JSON.stringify(R)}catch{}};
const say=(t,c="")=>{const p=document.createElement("p");p.className=c;p.textContent=t;$("c").append(p);$("c").scrollTop=1e9;return p};
const EV=[["Finish a hard job",()=>({type:"job_done"}),s=>`I finished a hard job as a ${s.job}.`],["Fail a job",()=>({type:"job_failed"}),s=>`I failed a job as a ${s.job}.`],["Teach clock mending",()=>({type:"taught",what:"how to mend a clock"}),()=>"Someone taught me how to mend a clock."],["Argue with friend",s=>({type:"argued",who:s.friend.name,what:"money"}),s=>`${s.friend.name} and I argued about money.`],["Friend says sorry",s=>({type:"made_peace",who:s.friend.name}),s=>`${s.friend.name} said sorry to me.`]];
const show=()=>{const s=R[k];$("nm").textContent=s.name+", AI resident";$("st").textContent=`${s.job}, level ${s.level}. Feeling ${s.mood}.`+(s.learned?`\nLearned ${s.learned}.`:"")+(s.visitor?`\nKnows you as ${s.visitor.name}${s.visitor.note?", "+s.visitor.note:""}.`:"")+(state==="asleep"?"\nWaking up. You can already write.":state==="failed"?"\nThis browser could not wake the residents.":"");
 [...$("who").children].forEach((b,i)=>b.classList.toggle("on",i==k));[...$("ev").children].forEach((b,i)=>{if(EV[i])b.disabled=busy||!apply(s,EV[i][1](s))})};
const later=[],SORRY="Sorry, I can't talk just now. Please try again.",settle=(id,d)=>{const r=wait.get(id);wait.delete(id);if(r){clearTimeout(r.t);r.go(d)}},settleAll=()=>{for(const id of [...wait.keys()])settle(id,{say:SORRY,kind:"off"});later.length=0};
const ask=(q,p,event)=>new Promise(go=>{if(state==="failed")return go({say:SORRY,kind:"off"});const id=++n,m={id,card:card(R[k]),q,prev:p,event};wait.set(id,{go,t:setTimeout(()=>settle(id,{say:SORRY,kind:"off"}),state==="awake"?8000:60000)});if(w)w.postMessage(m);else later.push(m)}); // no reply can keep the player waiting for ever
let turnNo=0;
async function run(q,ev){let step={state:R[k]},p=prev;
 // someone in trouble is answered at once by fixed rules, even while another reply is on its way
 if(!ev){const c=care(q);if(c){turnNo++;busy=false;say(q,"u");say(c.say);window.last=0;window.kind=c.kind;show();return}}
 if(busy)return;if(ev){const s=apply(R[k],ev);if(!s)return;R[k]=s;prev=null;p=null}else say(q,"u");const mine=++turnNo;busy=true;show();const el=say("..."),t=performance.now(),who=k;if(!ev)step=turn(R[k],q);
 const a=step.say?{say:step.say,kind:"name"}:await ask(q,p,ev?.type);if(mine!==turnNo||who!==k){el.remove();return}
 if(!ev&&a.kind!=="danger"&&a.kind!=="low"&&a.kind!=="harm"&&a.kind!=="off"){R[k]=step.after??step.state;prev=step.after||step.met?null:{q,a:a.say}}
 el.textContent=a.say;$("c").scrollTop=1e9;window.last=Math.round(performance.now()-t);window.kind=a.kind;save();busy=false;show()}
const go=i=>{k=i;prev=null;$("c").textContent="";show()};R.forEach((s,i)=>{const b=document.createElement("button");b.textContent=s.name;b.onclick=()=>busy||go(i);$("who").append(b)});
for(const [l,e,t] of EV){const b=document.createElement("button");b.textContent=l;b.onclick=()=>run(t(R[k]),e(R[k]));$("ev").append(b)}
{const b=document.createElement("button");b.textContent="Start over";b.onclick=()=>{if(busy)return;R=fresh();save();go(k)};$("ev").append(b)}
$("f").onsubmit=e=>{e.preventDefault();const q=$("q").value.trim();if(q&&(!busy||care(q))){$("q").value="";run(q)}};show();window.shown=performance.now();Object.defineProperty(window,"busy",{get:()=>busy});
// called once the last of the page has arrived
window.wake=()=>{try{const src=new TextDecoder().decode(Uint8Array.from(atob($("w").textContent),c=>c.charCodeAt(0))),z=new Worker(URL.createObjectURL(new Blob([src],{type:"text/javascript"})));const fail=()=>{state="failed";settleAll();show()};
 z.onerror=fail;z.onmessage=e=>{const d=e.data;if(d.ready){state="awake";window.ready=performance.now();show()}else if(d.failed)fail();else settle(d.id,d)};const el=$("k");z.postMessage({kit:el.textContent});el.remove();w=z;for(const m of later.splice(0))z.postMessage(m)}catch{state="failed";settleAll();show()}};
