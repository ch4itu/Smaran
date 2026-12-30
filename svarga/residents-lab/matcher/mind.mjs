// The small model, in its own file beside the page. Nothing of it is fetched until the player asks to talk freely.
import {readyText,mend} from "./resident.mjs";
export async function wakeMind(url,code,wasm,onPart=()=>{}){
 const r=await fetch(url);if(!r.ok)throw Error("model "+r.status);const size=+r.headers.get("content-length")||65162976,rd=r.body.getReader(),parts=[];let got=0;for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;onPart(Math.min(1,got/size))}
 if(got<6e7)throw Error("model cut short");const M=await import(URL.createObjectURL(new Blob([code],{type:"text/javascript"}))),w=new M.Wllama({default:URL.createObjectURL(new Blob([wasm],{type:"application/wasm"}))},{suppressNativeLog:true});
 await w.loadModel([new Blob(parts)],{n_ctx:768,n_threads:1,n_batch:256});let last=Promise.resolve();
 const think=async(card,q,prev)=>{const z=readyText(card,q,prev),r=await w.createCompletion({prompt:z.text,max_tokens:60,temperature:0,stop:["<|im_end|>"],cache_prompt:true});return mend(z.back(r.choices[0].text.trim()),card)};
 return{think:(...a)=>last=last.catch(()=>{}).then(()=>think(...a)),stop:()=>w.exit()}}
