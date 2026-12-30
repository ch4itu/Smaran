import base64,re,sys
b=lambda f:base64.b64encode(open(f,'rb').read()).decode()
W='../node_modules/@wllama/wllama/esm/';js=open(W+'index.min.js').read().split('//# sourceMappingURL')[0];assert '{type:"module"}' in js
js=js.replace('{type:"module"}','{}') # lets the saved file start its worker without a server
rules=re.sub(r'^(?:export |import .*$)','',open('places.mjs').read()+open('resident.mjs').read(),flags=re.M);old=open('../ui.py').read();css=re.search(r'<style>.*?</style>',old,re.S)[0]
H='''<!DOCTYPE html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Svarga residents test</title>
'''+css+'''<header><b id=nm>Waking the city</b><div id=st role=status>Loading. This can take a while on a phone.</div></header><div class=row id=who></div><div id=c aria-live=polite></div>
<div class=row id=ev></div><form id=f><input id=q placeholder="Say something" aria-label="Say something" maxlength=160 autocomplete=off disabled><button id=go disabled>Send</button></form>
'''+''.join(f'<script type="text/plain" id={i}>{d}</script>' for i,d in [('j',base64.b64encode(js.encode()).decode()),('w',b(W+'wasm/wllama.wasm')),('m',b(sys.argv[1]))])+'''
<script type=module>
'''+rules+'''
const $=i=>document.getElementById(i),un=(id,t)=>{const e=$(id),s=e.textContent;e.remove();const p=[];for(let i=0;i<s.length;i+=4194304)p.push(Uint8Array.from(atob(s.slice(i,i+4194304)),c=>c.charCodeAt(0)));return new Blob(p,{type:t})};
const BASE=[{name:"Meera",trait:"warm",job:"boat mechanic",work:"Sunrise Strand",level:3,home:"Reed Row in Willowbend",mood:"lonely",now:"Svarga Forum",today:"repaired a yacht",friend:{name:"Davis",job:"gardener",lately:"argued about the lamps"},next:"test the new rudder"},
{name:"Kabir",trait:"grumpy",job:"baker",work:"Drift Market",level:8,home:"Silk Road in Lotus Ferry",mood:"tired",why:"I started before sunrise",now:"Drift Market",today:"baked sixty loaves",friend:{name:"Iris",job:"teacher",lately:"cooked dinner together"},next:"test a fig pastry"},
{name:"Nila",trait:"curious",job:"librarian",work:"Moonleaf Library",level:5,home:"Lily Lane in Violet Marsh",mood:"excited",why:"the festival is near",now:"Moonleaf Library",today:"found a lost atlas",friend:{},next:"open the night reading room"}];
const KEY="svargaResidentsTest7",fresh=()=>structuredClone(BASE);let R;try{R=JSON.parse(localStorage[KEY])}catch{}if(!Array.isArray(R)||R.length!=BASE.length)R=fresh();
let k=0,w,busy=true,prev=null;const save=()=>{try{localStorage[KEY]=JSON.stringify(R)}catch{}};
const say=(t,c="")=>{const p=document.createElement("p");p.className=c;p.textContent=t;$("c").append(p);$("c").scrollTop=1e9;return p};
const EV=[["Finish a hard job",()=>({type:"job_done"}),s=>`I finished a hard job as a ${s.job}.`],["Fail a job",()=>({type:"job_failed"}),s=>`I failed a job as a ${s.job}.`],["Teach clock mending",()=>({type:"taught",what:"how to mend a clock"}),()=>"Someone taught me how to mend a clock."],
["Argue with friend",s=>({type:"argued",who:s.friend.name,what:"money"}),s=>`${s.friend.name} and I argued about money.`],["Friend says sorry",s=>({type:"made_peace",who:s.friend.name}),s=>`${s.friend.name} said sorry to me.`]];
const show=()=>{const s=R[k];$("nm").textContent=s.name+", AI resident";$("st").textContent=`${s.job}, level ${s.level}. Feeling ${s.mood}.`+(s.learned?`\\nLearned ${s.learned}.`:"")+(s.visitor?`\\nKnows you as ${s.visitor.name}${s.visitor.note?", "+s.visitor.note:""}.`:"");
[...$("who").children].forEach((b,i)=>b.classList.toggle("on",i==k));for(const e of document.querySelectorAll("button,input"))e.disabled=busy;[...$("ev").children].forEach((b,i)=>{if(EV[i]&&!busy)b.disabled=!apply(s,EV[i][1](s))})};
const ask=async(q,p)=>{const z=ready(R[k],q,p);return z.back((await w.createCompletion({prompt:z.text,max_tokens:60,temperature:0,stop:["<|im_end|>"]})).choices[0].text.trim())};
const run=async(q,ev)=>{if(busy)return;let keep;if(ev){const n=apply(R[k],ev);if(!n)return;R[k]=n;prev=null}else{keep=hear(q);say(q,"u");if(keep?.type==="visitor_name"){R[k]=apply(R[k],keep)??R[k];keep=null}}busy=true;show();const p=say("...");
try{const t=performance.now(),kind=ev?null:care(q),odd=ev||kind?"":unheard(card(R[k]),q),r=kind?kind.say:odd?odd:await ask(ev?"EVENT: "+q:q,prev);p.textContent=r;window.last=Math.round(performance.now()-t);if(!ev){prev={q,a:r};if(keep){const n=apply(R[k],keep);if(n){R[k]=n;prev=null}}}save()}catch(e){p.textContent="This resident could not answer: "+e.message}busy=false;show()};
const go=i=>{k=i;prev=null;$("c").textContent="";show()};R.forEach((s,i)=>{const b=document.createElement("button");b.textContent=s.name;b.onclick=()=>go(i);$("who").append(b)});
for(const [l,e,t] of EV){const b=document.createElement("button");b.textContent=l;b.onclick=()=>run(t(R[k]),e(R[k]));$("ev").append(b)}
const rs=document.createElement("button");rs.textContent="Start over";rs.onclick=()=>{R=fresh();save();go(k)};$("ev").append(rs);
$("f").onsubmit=e=>{e.preventDefault();const q=$("q").value.trim();if(q&&!busy){$("q").value="";run(q)}};
for(const e of document.querySelectorAll("button,input"))e.disabled=true;
try{const M=await import(URL.createObjectURL(un("j","text/javascript")));w=new M.Wllama({default:URL.createObjectURL(un("w","application/wasm"))});await w.loadModel([un("m","application/octet-stream")],{n_ctx:768,n_threads:1});busy=false;show();window.ready=1}catch(e){$("nm").textContent="Could not start here";$("st").textContent="This browser could not run the model: "+(e.message||e);window.ready=2}
</script></html>'''
open('svarga-residents-test.html','w').write(H);print(len(H)/1e6,'MB')
