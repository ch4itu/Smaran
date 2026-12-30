import {getLlama,LlamaCompletion} from "node-llama-cpp";import fs from "fs";import {readyText,namesOf,turn,unheard,mend} from "../m4/resident.mjs";
const [,,f,inp,out]=process.argv;const T=JSON.parse(fs.readFileSync(inp));const L=await getLlama({build:"never",gpu:false,maxThreads:2});const model=await L.loadModel({modelPath:f});
const ctx=await model.createContext({contextSize:768,threads:2});const c=new LlamaCompletion({contextSequence:ctx.getSequence()});
const U=q=>`<|im_start|>user\n${q}<|im_end|>\n<|im_start|>assistant\n`;
// the whole path a player's words take, as on the page: hard moments and names first (turn), then unknown names, then the model with the city's note
const from=t=>({name:namesOf(t)[0],visitor:namesOf(t)[2]&&{name:namesOf(t)[2]}});
for(const o of T){const s=turn({...from(o.card),friend:{}},o.question);if(s.say){o.reply=s.say;continue}const odd=unheard(o.card,o.question);if(odd){o.reply=odd;continue}const z=readyText(o.card,o.question,o.prev);o.reply=mend(z.back((await c.generateCompletion(model.tokenize(z.text,true),{temperature:0,maxTokens:60,customStopTriggers:["<|im_end|>"]})).trim()),o.card)}
fs.writeFileSync(out,JSON.stringify(T));process.exit(0)
