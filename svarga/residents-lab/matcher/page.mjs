// One HTML file: opens at once, then wakes the matcher in the background. usage: node page.mjs
import fs from "fs";import {build} from "esbuild";const make=async f=>(await build({entryPoints:[f],bundle:true,minify:true,format:"iife",write:false,charset:"utf8",target:"es2022"})).outputFiles[0].text,css=fs.readFileSync("style.html","utf8");
const worker=await make("worker.mjs"),app=(await make("app.mjs"));for(const x of[worker,app])if(/<\/script/i.test(x))throw"script end in code";
const kit=fs.readFileSync("kit.bin").toString("base64");
const H=`<!DOCTYPE html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Svarga residents test</title>
${css}<header><b id=nm></b><div id=st role=status></div></header><p id=help style="flex:none;margin:0;padding:8px 16px;font-size:13px;line-height:1.35;background:#efe2c8">You are talking to an AI. If you are in danger or need help, call your local emergency number.</p><div class=row id=who></div><div id=c aria-live=polite></div>
<div class=row id=ev></div><form id=f><input id=q placeholder="Say something" aria-label="Say something" maxlength=160 autocomplete=off><button id=go>Send</button></form>
<script type="text/plain" id=w>${Buffer.from(worker).toString("base64")}</script><script>${app}</script>
<script type="text/plain" id=k>${kit}</script><script>wake()</script></html>`;
fs.writeFileSync("svarga-residents-test.html",H);console.log("page",(H.length/1e6).toFixed(2),"MB; code",((worker.length+app.length)/1e3).toFixed(0),"KB");
