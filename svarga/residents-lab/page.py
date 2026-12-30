import base64,json
b=lambda f:base64.b64encode(open(f,'rb').read()).decode()
js=open('node_modules/@wllama/wllama/esm/index.min.js').read();js=js.split('//# sourceMappingURL')[0].replace('{type:"module"}','{}')
card=json.load(open('free2.json'))[0]['card']
open('one.html','w').write('<!DOCTYPE html><meta charset=utf-8><title>t</title><script type="text/plain" id=j>'+base64.b64encode(js.encode()).decode()+'</script><script type="text/plain" id=w>'+b('node_modules/@wllama/wllama/esm/wasm/wllama.wasm')+'</script><script type="text/plain" id=m>'+b('svarga2.gguf')+'</script><script type=module>'+'''
const un=(id,t)=>{const e=document.getElementById(id);const s=e.textContent;e.remove();const n=s.length;const parts=[];for(let i=0;i<n;i+=4194304)parts.push(Uint8Array.from(atob(s.slice(i,i+4194304)),c=>c.charCodeAt(0)));return new Blob(parts,{type:t})};
const log=[];window.log=log;try{
const t0=performance.now();const M=await import(URL.createObjectURL(un('j','text/javascript')));
const w=new M.Wllama({default:URL.createObjectURL(un('w','application/wasm'))});
await w.loadModel([un('m','application/octet-stream')],{n_ctx:768,n_threads:1});log.push('load ms '+Math.round(performance.now()-t0));
const card='''+json.dumps(card)+''';
for(const q of ["Hello, who are you?","What did you do today?","Where can I swim?","Who is Virat Kohli?","blorp the zint"]){const t=performance.now();
const r=await w.createCompletion({prompt:`<|im_start|>system\\n${card}<|im_end|>\\n<|im_start|>user\\n${q}<|im_end|>\\n<|im_start|>assistant\\n`,max_tokens:50,temperature:0,stop:["<|im_end|>"]});log.push(q+' => '+r.choices[0].text+' ['+Math.round(performance.now()-t)+' ms]')}
}catch(e){log.push('ERR '+(e.stack||e))}window.done=1;</script>''')
