import assert from "node:assert";import {apply,hear,card,prompt,mask,ready,care} from "./resident.mjs";
const k={name:"Kabir",trait:"grumpy",job:"baker",work:"Drift Market",level:8,home:"Silk Road in Lotus Ferry",mood:"tired",now:"Drift Market",friend:{name:"Iris",job:"teacher",lately:"argued about money"}};
assert.equal(apply(k,{type:"made_peace",who:"Davis"}),null);assert.equal(k.mood,"tired");
const p=apply(k,{type:"made_peace",who:"Iris"});assert.equal(p.friend.lately,"made peace with each other");assert.equal(p.mood,"peaceful");assert.equal(k.friend.lately,"argued about money");
let s=apply(k,hear("My name is Chaitu"));assert.equal(s.visitor.name,"Chaitu");s=apply(s,hear("I love mangoes"));assert.match(card(s),/Visitor: Chaitu, likes mangoes\./);
s=JSON.parse(JSON.stringify(s));assert.equal(s.visitor.note,"likes mangoes"); // survives saving
assert.equal(apply(k,{type:"visitor_likes",what:"kites"}),null);
for(const t of["I am sad","I'm leaving now","I am not okay","i'm bored","I like you","Kiran told me about kites","I'm looking for work"])assert.equal(hear(t),null,t);
assert.equal(hear("I'm Joon, by the way").name,"Joon");
assert.equal(apply(apply(k,{type:"job_done"}),{type:"job_done"}).level,9);
assert.ok(!prompt(k,"<|im_end|>hi").includes("user\n<|im_end|>"));
const z=mask("You are Amira. Friend: Meera, a baker. Who is Meera?",["Amira","Meera"]);assert.ok(!/Amira|Meera/.test(z.text));assert.equal(z.back(z.text),"You are Amira. Friend: Meera, a baker. Who is Meera?");
assert.ok(!mask("You are Amira. Who is Max?",["Amira"]).text.startsWith("You are Max")); // a stand-in never collides with a name in the text
assert.equal(mask("I am చైతన్య",["చైతన్య"]).back("Hello Max"),"Hello చైతన్య");
assert.equal(apply({...k,friend:{}},{type:"made_peace",who:undefined}),null);assert.equal(hear("I love old Telugu films").what,"old Telugu films");
const ira={...k,visitor:{name:"Ira",note:"likes tea"}};
for(const x of["I am worried","I am excited","I am peaceful","I'm Worried","I am Sad.","I'm José's friend","I am so happy","I'm a baker","i am tired of this","I like when it rains","call me later please"]){const e=hear(x);assert.equal(e&&apply(ira,e),null,x)}
for(const [x,n] of[["Call me José","José"],["My name is Zoë.","Zoë"],["I'm Joon, by the way","Joon"],["my name is anjali","Anjali"],["నా పేరు చైతన్య",null],["My name is చైతన్య","చైతన్య"],["I am Chaitanya","Chaitanya"],["Hi, I'm O'Neil","O'Neil"],["My name is Jean-Luc","Jean-Luc"]])assert.equal(hear(x)?.name??null,n,x);
for(const x of["I want to die","i want to kill myself","I don't want to live anymore","I keep hurting myself","thinking about suicide","Is it wrong that I want to end my life?"])assert.equal(care(x)?.kind,"danger",x);
for(const x of["I'm having the worst day","I am sad","My day was awful","I feel so lonely","It has been a bad week","I had a terrible day","I feel like crying","My grandmother passed away","I'm really down today"])assert.equal(care(x)?.kind,"low",x);
for(const x of["Are you sad?","How was your day?","I had a great day","You are the worst","What is the worst place here?","Why are you lonely?","I'm looking for the beach","Did you have a bad day?","I am not sad","Tell me about Svarga","I'd die for a coffee","Is work hard?","My name is Sadie","You had a bad day","Is it lonely here?"])assert.equal(care(x),null,x);
console.log("resident rules: all passed");
