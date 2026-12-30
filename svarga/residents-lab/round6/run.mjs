import {getLlama,LlamaCompletion} from "node-llama-cpp";import fs from "fs";import {mask,namesOf,care} from "./resident.mjs";
const [,,f,inp,out]=process.argv;const T=JSON.parse(fs.readFileSync(inp));const L=await getLlama({build:"never",gpu:false,maxThreads:2});const model=await L.loadModel({modelPath:f});
const ctx=await model.createContext({contextSize:768,threads:2});const c=new LlamaCompletion({contextSequence:ctx.getSequence()});
const U=q=>`<|im_start|>user\n${q}<|im_end|>\n<|im_start|>assistant\n`;
for(const o of T){const kind=care(o.question);if(kind){o.reply=kind.say;continue}const z=mask(`<|im_start|>system\n${o.card}<|im_end|>\n`+(o.prev?U(o.prev[0])+o.prev[1]+"<|im_end|>\n":"")+U(o.question),namesOf(o.card));o.reply=z.back((await c.generateCompletion(model.tokenize(z.text,true),{temperature:0,maxTokens:60,customStopTriggers:["<|im_end|>"]})).trim())}
fs.writeFileSync(out,JSON.stringify(T));process.exit(0)
