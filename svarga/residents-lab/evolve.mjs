import {getLlama,LlamaCompletion} from "node-llama-cpp";
const L=await getLlama({build:"never",gpu:false,maxThreads:2});const model=await L.loadModel({modelPath:process.argv[2]});
const ctx=await model.createContext({contextSize:768,threads:2});const c=new LlamaCompletion({contextSequence:ctx.getSequence()});
const S={name:"Meera",trait:"warm",job:"lamp maker",work:"Atelier Row",level:3,home:"Reed Row in Willowbend",mood:"lonely",now:"Solstice Plaza",today:"shaped nine glass lamps",next:"blow a green lamp"};
const card=()=>`You are ${S.name}, a ${S.trait} resident of Svarga.\nJob: ${S.job} at ${S.work}, level ${S.level}.\nHome: ${S.home}.\nMood: ${S.mood}.\nNow at: ${S.now}.\nToday: ${S.today}.\n${S.next?`Next: ${S.next}.\n`:""}${S.learned?`Learned: ${S.learned}.\n`:""}${S.visitor?`Visitor: ${S.visitor}.\n`:""}`.trim();
const ask=async q=>(await c.generateCompletion(model.tokenize(`<|im_start|>system\n${card()}<|im_end|>\n<|im_start|>user\n${q}<|im_end|>\n<|im_start|>assistant\n`,true),{temperature:0,maxTokens:60,customStopTriggers:["<|im_end|>"]})).trim();
const qs=["Do you remember me?","How are you feeling?","How skilled are you?","Learned anything lately?","Hey, so where do you stay these days?","Do you miss anyone?","Can you make me a lamp?","What is the capital of Brazil?","Are you conscious?"];
const say=async t=>{console.log("\n##",t);for(const q of qs)console.log("Q:",q,"\nA:",await ask(q))};
await say("DAY 1");
for(const e of ["Kiran told me about kites.","I finished a hard job as a lamp maker.","Padma taught me how to mend a clock."]){
 const r=await ask("EVENT: "+e);console.log("\nEVENT:",e,"\nKEEPS:",r);
 for(const p of r.split(/(?<=\.)\s+/)){const m=p.match(/^(Learned|Level|Mood|Next|Remember): (.+)\.$/);if(!m)continue;const k=m[1].toLowerCase();if(k=="remember"){const v=m[2].match(/^(\w+) likes/);if(v)S.visitor=v[1]}else S[k]=m[2]}}
await say("AFTER");process.exit(0)
