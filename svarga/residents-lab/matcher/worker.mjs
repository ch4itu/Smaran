import {openKit} from "./open.mjs";let K;
onmessage=e=>{const d=e.data;if(d.kit!==undefined){try{const s=atob(d.kit),u=new Uint8Array(s.length);for(let i=0;i<u.length;i++)u[i]=s.charCodeAt(i);K=openKit(u.buffer);K.reply("You are A, a calm resident of Svarga.\nJob: baker at Drift Market, level 1.\nNow at: Drift Market.","hello");postMessage({ready:1})}catch(x){postMessage({failed:String(x)})}}
 else{const t=performance.now(),r=K.reply(d.card,d.q,d.prev);postMessage({id:d.id,say:r.say,kind:r.kind,ms:performance.now()-t})}};
