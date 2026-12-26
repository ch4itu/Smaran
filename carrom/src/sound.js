/* Every sound is made here: wood, net, chalk, a room and an evening outside. Nothing is loaded. */
const Sound=(()=>{'use strict';
let ac=null,out=null,wet=null,noise=null,slideG=null,room=null,on=()=>true;const R=Math.random,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function ready(){if(!on())return null;try{if(!ac){ac=new(window.AudioContext||window.webkitAudioContext)();const sr=ac.sampleRate,c=ac.createDynamicsCompressor();c.threshold.value=-14;c.ratio.value=5;c.attack.value=.002;c.release.value=.12;out=ac.createGain();out.gain.value=.9;out.connect(c).connect(ac.destination);
  noise=ac.createBuffer(1,sr*2,sr);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=R()*2-1;
  const ir=ac.createBuffer(2,sr*.5|0,sr);for(let q=0;q<2;q++){const a=ir.getChannelData(q);let l=0;for(let i=0;i<a.length;i++){l+=(R()*2-1-l)*.35;a[i]=l*Math.exp(-i/sr*13)}}const v=ac.createConvolver();v.buffer=ir;wet=ac.createGain();wet.gain.value=.5;wet.connect(v).connect(out);
  // discs sliding on powder: one steady hiss, opened and closed as they move
  const s=ac.createBufferSource(),f=ac.createBiquadFilter();s.buffer=noise;s.loop=true;f.type='bandpass';f.frequency.value=1500;f.Q.value=.5;slideG=ac.createGain();slideG.gain.value=0;s.connect(f).connect(slideG).connect(out);s.start()}
 if(ac.state==='suspended')ac.resume();return ac}catch(e){return null}}
function tone(f,dur,vol,type='sine',at=0,to,rev=.3){const a=ready();if(!a||vol<.002)return;const o=a.createOscillator(),g=a.createGain(),t=a.currentTime+at;o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+dur);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.0015);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(out);if(rev){const w=a.createGain();w.gain.value=rev;g.connect(w).connect(wet)}o.start(t);o.stop(t+dur+.02)}
function hiss(f,q,dur,vol,at=0,rev=.25){const a=ready();if(!a||vol<.002)return;const s=a.createBufferSource(),b=a.createBiquadFilter(),g=a.createGain(),t=a.currentTime+at;s.buffer=noise;b.type='bandpass';b.frequency.value=f;b.Q.value=q;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(b).connect(g);g.connect(out);if(rev){const w=a.createGain();w.gain.value=rev;g.connect(w).connect(wet)}s.start(t,R()*1.5,dur+.05)}
let last=0;
const snd={
 flick(p){hiss(2600,.8,.03,.25+.3*p);tone(240,.05,.2+.25*p,'triangle',0,150);tone(95,.09,.25*p)},
 // two discs: a hard tick with three wooden overtones; the striker is heavier and lower
 clack(v,striker){const n=performance.now();if(n-last<11)return;last=n;v=clamp(v,.03,1);const f=(striker?1480:1980)*(1+(R()-.5)*.1);tone(f,.05,.26*v,'triangle');tone(f*1.63,.032,.15*v);tone(f*2.71,.018,.1*v);hiss(4600,1,.014,.5*v);if(v>.45)tone(striker?170:210,.07,.3*(v-.3),'sine',0,120)},
 wall(v){v=clamp(v,.03,1);tone(165+R()*20,.12,.42*v,'sine',0,95);tone(410,.05,.16*v,'triangle');hiss(900,.9,.045,.34*v)},
 pot(){tone(130,.2,.5,'sine',.01,62);hiss(420,.8,.14,.55);for(let i=0;i<4;i++){const t=.1+i*.055+R()*.02;tone(900-120*i+R()*80,.03,.13-.025*i,'triangle',t);hiss(2600,1,.018,.13-.025*i,t)}},
 queen(){[587,740,880,1175].forEach((f,i)=>{tone(f,.5,.12,'triangle',i*.085);tone(f*2,.3,.04,'sine',i*.085)});snd.claps(14,.5)},
 foul(){tone(196,.28,.2,'triangle',0,130);tone(147,.42,.2,'triangle',.16,92)},
 claps(n=60,v=1){for(let i=0;i<n;i++){const t=.15+R()*R()*2.2;hiss(1100+R()*1100,1.6,.05+R()*.03,(.05+R()*.09)*v,t,.6)}},
 win(){[523,659,784,1047,1319].forEach((f,i)=>{tone(f,.55,.13,'triangle',i*.1);tone(f/2,.6,.08,'sine',i*.1)});snd.claps(90)},
 lose(){[392,349,294,262].forEach((f,i)=>tone(f,.42,.1,'triangle',i*.16))},turn(){tone(660,.1,.07,'triangle');tone(990,.12,.05,'triangle',.07)},tick(){tone(1200,.03,.06,'triangle')},open(){[659,880,1175].forEach((f,i)=>tone(f,.35,.1,'triangle',i*.08))},
 slide(v){if(slideG&&ac)slideG.gain.setTargetAtTime(on()?clamp(v,0,1)*.075:0,ac.currentTime,.03)},
 // the evening: warm air, and crickets now and then
 room(play){if(!play){if(room){clearInterval(room.t);room.g.gain.setTargetAtTime(0,ac.currentTime,.2);const s=room.s;setTimeout(()=>{try{s.stop()}catch(e){}},900);room=null}return}
  const a=ready();if(!a||room)return;const s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();s.buffer=noise;s.loop=true;f.type='lowpass';f.frequency.value=260;g.gain.value=0;g.gain.setTargetAtTime(.035,a.currentTime,1.2);s.connect(f).connect(g).connect(out);s.start();
  const chirp=()=>{if(document.hidden||!on()||R()<.45)return;const f=4100+R()*500,n=3+R()*3|0,v=.006+R()*.008;for(let i=0;i<n;i++)for(let q=0;q<3;q++)tone(f,.018,v,'sine',i*.13+q*.026,0,0)};room={s,g,t:setInterval(chirp,1700)}}};
return{snd,ready,when(f){on=f}}})();
