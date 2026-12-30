import {getLlama,LlamaCompletion} from "node-llama-cpp";import fs from "fs";
const [,,f,out,lim,card2]=process.argv;const T=JSON.parse(fs.readFileSync(card2||"test.json")).slice(0,+lim||9999);
const L=await getLlama({build:"never",gpu:false,maxThreads:2});const model=await L.loadModel({modelPath:f});
const ctx=await model.createContext({contextSize:768,threads:2});const seq=ctx.getSequence();const c=new LlamaCompletion({contextSequence:seq});
const R=[];const t0=Date.now();
for(const s of T){const h=[];let p=`<|im_start|>system\n${s.card}<|im_end|>\n`;
 for(const [k,q,a,m] of s.qa){p+=`<|im_start|>user\n${q}<|im_end|>\n<|im_start|>assistant\n`;
  const r=(await c.generateCompletion(model.tokenize(p,true),{temperature:0,maxTokens:60,customStopTriggers:["<|im_end|>"]})).trim();
  p+=r+"<|im_end|>\n";R.push({k,q,r,a,m,card:s.card})}}
fs.writeFileSync(out,JSON.stringify(R));console.log(f,"n",R.length,"s/reply",((Date.now()-t0)/1000/R.length).toFixed(2));process.exit(0)
