import re
s=open('page.py').read();ns={}
pre=s[:s.index("card=json")];exec(pre,ns);b,js=ns['b'],ns['js']
import base64
H='''<!DOCTYPE html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Svarga residents test</title>
<style>*{box-sizing:border-box}body{margin:0;background:#f6eee0;color:#33241a;font:17px/1.45 system-ui,sans-serif;height:100dvh;display:flex;flex-direction:column;max-width:640px;margin:auto}
header{padding:12px 16px;background:#8c3b22;color:#fff6e8}header b{font-size:19px}#st{font-size:14px;margin-top:4px;white-space:pre-line}
.row{display:flex;gap:8px;overflow-x:auto;padding:8px 16px;flex:none}button{flex:none;border:1px solid #b98f63;background:#fffaf0;color:#33241a;border-radius:10px;padding:10px 13px;font:15px system-ui,sans-serif}button.on{background:#8c3b22;color:#fff}button:disabled{opacity:.5}
#c{flex:1;overflow-y:auto;padding:12px 16px}#c p{margin:0 0 10px;padding:10px 13px;border-radius:12px;width:fit-content;max-width:86%;background:#fffaf0;overflow-wrap:anywhere}#c p.u{margin-left:auto;background:#e8c078}#c p.e{background:none;font-size:14px;color:#6e4c33;padding:0 4px}
form{display:flex;gap:8px;padding:10px 16px;flex:none}input{flex:1;min-width:0;font:17px system-ui,sans-serif;padding:11px;border:1px solid #b98f63;border-radius:10px;background:#fff;color:#33241a}</style>
<header><b id=nm>Waking the city</b><div id=st role=status>Loading. This can take a while on a phone.</div></header><div class=row id=who></div><div id=c aria-live=polite></div>
<div class=row id=ev></div><form id=f><input id=q placeholder="Say something" aria-label="Say something" maxlength=160 autocomplete=off disabled><button id=go disabled>Send</button></form>
'''+''.join(f'<script type="text/plain" id={i}>{d}</script>' for i,d in [('j',base64.b64encode(js.encode()).decode()),('w',b('node_modules/@wllama/wllama/esm/wasm/wllama.wasm')),('m',b('svarga2.gguf'))])+'''
<script type=module>
const $=i=>document.getElementById(i),un=(id,t)=>{const e=$(id),s=e.textContent;e.remove();const p=[];for(let i=0;i<s.length;i+=4194304)p.push(Uint8Array.from(atob(s.slice(i,i+4194304)),c=>c.charCodeAt(0)));return new Blob(p,{type:t})};
const BASE=[{name:"Meera",trait:"warm",job:"boat mechanic",work:"Sunrise Strand",level:3,home:"Reed Row in Willowbend",mood:"lonely",now:"Solstice Plaza",today:"repaired a yacht",friend:"Davis, a gardener. Lately: argued about the lamps",next:"test the new rudder"},
{name:"Kabir",trait:"grumpy",job:"baker",work:"Drift Market",level:8,home:"Silk Road in Lotus Ferry",mood:"tired",now:"Drift Market",today:"baked sixty loaves",friend:"Iris, a teacher. Lately: cooked dinner together",next:"test a fig pastry"},
{name:"Nila",trait:"curious",job:"librarian",work:"Moonleaf Library",level:5,home:"Lily Lane in Violet Marsh",mood:"excited",now:"Moonleaf Library",today:"found a lost atlas",next:"open the night reading room"}];
let R;const fresh=()=>JSON.parse(JSON.stringify(BASE));try{R=JSON.parse(localStorage.svargaTest)}catch{}R=R||fresh();
let k=0,w,busy=false;const save=()=>{try{localStorage.svargaTest=JSON.stringify(R)}catch{}};
const card=s=>[`You are ${s.name}, a ${s.trait} resident of Svarga.`,`Job: ${s.job} at ${s.work}, level ${s.level}.`,`Home: ${s.home}.`,`Mood: ${s.mood}.`,`Now at: ${s.now}.`,`Today: ${s.today}.`,s.friend&&`Friend: ${s.friend}.`,s.next&&`Next: ${s.next}.`,s.learned&&`Learned: ${s.learned}.`,s.visitor&&`Visitor: ${s.visitor}.`].filter(Boolean).join("\\n");
const say=(t,c="")=>{const p=document.createElement("p");p.className=c;p.textContent=t;$("c").append(p);$("c").scrollTop=1e9;return p};
const show=()=>{const s=R[k];$("nm").textContent=s.name+", AI resident";$("st").textContent=`${s.job}, level ${s.level}. Feeling ${s.mood}.`+(s.learned?`\\nLearned ${s.learned}.`:"")+(s.visitor?`\\nKnows you as ${s.visitor}.`:"");[...$("who").children].forEach((b,i)=>b.classList.toggle("on",i==k))};
const lock=x=>{busy=x;for(const e of document.querySelectorAll("button,input"))e.disabled=x};
const ask=async q=>(await w.createCompletion({prompt:`<|im_start|>system\\n${card(R[k])}<|im_end|>\\n<|im_start|>user\\n${q.replace(/<\\|/g,"")}<|im_end|>\\n<|im_start|>assistant\\n`,max_tokens:60,temperature:0,stop:["<|im_end|>"]})).choices[0].text.trim();
const run=async(q,ev)=>{if(busy)return;lock(true);const s=R[k];say(ev?"Event: "+q:q,ev?"e":"u");const p=say("...");try{const t=performance.now(),r=await ask(ev?"EVENT: "+q:q);
if(ev){p.className="e";p.textContent=s.name+" keeps: "+r;for(const x of r.split(/(?<=\\.)\\s+/)){const m=x.match(/^(Learned|Level|Mood|Next): (.+)\\.$/);if(m)s[m[1].toLowerCase()]=m[2]}}
else{p.textContent=r;const m=q.match(/(?:my name is|call me|i am|i'm)\\s+([A-Za-z]{2,15})/i);if(m&&r.includes(m[1])&&/remember|know you|Nice to meet/i.test(r))s.visitor=m[1]}
save();show();window.last=Math.round(performance.now()-t)}catch(e){p.textContent="This resident could not answer: "+e.message}lock(false)};
R.forEach((s,i)=>{const b=document.createElement("button");b.textContent=s.name;b.onclick=()=>{k=i;$("c").textContent="";show()};$("who").append(b)});
for(const [l,f] of [["Finish a hard job",s=>`I finished a hard job as a ${s.job}.`],["Fail a job",s=>`I failed a job as a ${s.job}.`],["Teach clock mending",()=>"Iris taught me how to mend a clock."],["Friend says sorry",()=>"Davis said sorry to me."]]){const b=document.createElement("button");b.textContent=l;b.onclick=()=>run(f(R[k]),true);$("ev").append(b)}
const rs=document.createElement("button");rs.textContent="Start over";rs.onclick=()=>{R=fresh();save();$("c").textContent="";show()};$("ev").append(rs);
$("f").onsubmit=e=>{e.preventDefault();const q=$("q").value.trim();if(q){$("q").value="";run(q)}};
lock(true);try{const M=await import(URL.createObjectURL(un("j","text/javascript")));w=new M.Wllama({default:URL.createObjectURL(un("w","application/wasm"))});await w.loadModel([un("m","application/octet-stream")],{n_ctx:768,n_threads:1});lock(false);show();window.ready=1}catch(e){$("nm").textContent="Could not start here";$("st").textContent="This browser could not run the model: "+(e.message||e);window.ready=2}
</script></html>'''
open('svarga-residents-test.html','w').write(H)
