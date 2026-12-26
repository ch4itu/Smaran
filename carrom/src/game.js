/* The board, the strokes, the computer player and the games that need no network. online.js adds online play. */
const CR=(()=>{'use strict';
const C=Carrom,{N,CM,RC,RS,HALF,PC,LINE_Y,LINE_X,S_MIN,S_MAX,WHITE,BLACK,R}=C,$=id=>document.getElementById(id),TICK=1/1920;
const store=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem('smaran.carrom.'+k));localStorage.setItem('smaran.carrom.'+k,JSON.stringify(v))}catch(e){return null}};
const set=Object.assign({level:1,target:1,board:0,aim:3,sound:1,buzz:1,theme:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light',striker:0},store('set')||{});
const mix=(a,b,t)=>a+(b-a)*t,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),sleep=ms=>new Promise(r=>setTimeout(r,ms)),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
// a small seeded generator, for wood grain and the daily puzzle
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};

// ------------------------------------------------------------------ sound: made here, nothing loaded
let ac=null,noise=null;
function audio(){if(!set.sound)return null;try{if(!ac){ac=new(window.AudioContext||window.webkitAudioContext)();noise=ac.createBuffer(1,ac.sampleRate*.3,ac.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}if(ac.state==='suspended')ac.resume();return ac}catch(e){return null}}
function tone(f,dur,vol,type='sine',at=0,to){const a=audio();if(!a)return;const o=a.createOscillator(),g=a.createGain(),t=a.currentTime+at;o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+dur);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.002);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g).connect(a.destination);o.start(t);o.stop(t+dur+.02)}
function hiss(f,q,dur,vol,at=0){const a=audio();if(!a)return;const s=a.createBufferSource(),b=a.createBiquadFilter(),g=a.createGain(),t=a.currentTime+at;s.buffer=noise;b.type='bandpass';b.frequency.value=f;b.Q.value=q;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(b).connect(g).connect(a.destination);s.start(t,Math.random()*.1,dur+.05)}
let lastClack=0;
const snd={
 clack(v,striker){const n=performance.now();if(n-lastClack<14)return;lastClack=n;v=clamp(v,.03,1);const f=(striker?1750:2350)*(1+Math.random()*.08);tone(f,.045,.22*v,'triangle');tone(f*2.4,.02,.1*v);hiss(3600,1.2,.025,.35*v)},
 wall(v){v=clamp(v,.03,1);tone(190,.09,.35*v,'sine',0,110);hiss(700,1,.05,.3*v)},
 pot(){hiss(420,.8,.12,.5);tone(150,.18,.4,'sine',.02,70);tone(620,.05,.12,'triangle',.09);tone(520,.05,.09,'triangle',.16)},
 queen(){[660,880,1175].forEach((f,i)=>tone(f,.3,.13,'triangle',i*.09))},foul(){tone(210,.3,.2,'triangle',0,120)},
 win(){[523,659,784,1047,1319].forEach((f,i)=>tone(f,.45,.13,'triangle',i*.11))},lose(){[392,330,262].forEach((f,i)=>tone(f,.4,.1,'triangle',i*.16))},turn(){tone(740,.09,.08,'triangle')},tick(){tone(1200,.03,.05,'triangle')}};
const buzz=p=>{if(set.buzz&&navigator.vibrate)try{navigator.vibrate(p)}catch(e){}};

// ------------------------------------------------------------------ drawing the wood
const WOODS=[{a:'#ecd0a0',b:'#dfba83',grain:'#b98a4e',frame:['#6b3a22','#43200f','#8a5232'],line:'#3a2417'},{a:'#c98f55',b:'#b67a42',grain:'#7d4c22',frame:['#3d2417','#23130b','#5b3a26'],line:'#2a170c'},{a:'#7f9a6b',b:'#6f8a5c',grain:'#4c653d',frame:['#5a341f','#351b0e','#7b4a2e'],line:'#20301a'}];
const EDGE=2.4,SPAN=56+2*EDGE; // cm: the frame around the 56 cm playing square
function disc(g,x,y,r,f){g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=f;g.fill()}
function ring(g,x,y,r,w,c){g.beginPath();g.arc(x,y,r,0,7);g.lineWidth=w;g.strokeStyle=c;g.stroke()}
function paintBoard(px,kind){
 const c=document.createElement('canvas');c.width=c.height=px;const g=c.getContext('2d'),k=px/SPAN,W=WOODS[kind]||WOODS[0],r=rng(7+kind);
 // frame
 let gr=g.createLinearGradient(0,0,px,px);gr.addColorStop(0,W.frame[2]);gr.addColorStop(.45,W.frame[0]);gr.addColorStop(1,W.frame[1]);g.fillStyle=gr;g.beginPath();g.roundRect(0,0,px,px,3*k);g.fill();
 // each side of the frame is its own plank, mitred at the corners, with the grain along it
 g.save();g.clip();g.translate(px/2,px/2);for(let q=0;q<4;q++){g.save();g.rotate(q*Math.PI/2);const H=px/2,e=EDGE*k;g.beginPath();g.moveTo(-H,-H);g.lineTo(H,-H);g.lineTo(H-e,-H+e);g.lineTo(-H+e,-H+e);g.closePath();g.clip();g.fillStyle=q%2?'#0000001c':'#ffffff0d';g.fillRect(-H,-H,px,e);for(let i=0;i<16;i++){g.globalAlpha=.08+r()*.16;g.strokeStyle=r()<.6?'#1d0a03':'#d59a6a';g.lineWidth=.1*k*(.5+r());const y=-H+r()*e;g.beginPath();g.moveTo(-H,y);g.bezierCurveTo(-H*.3,y+(r()-.5)*k,H*.3,y+(r()-.5)*k,H,y+(r()-.5)*.6*k);g.stroke()}g.restore();g.save();g.rotate(q*Math.PI/2);g.globalAlpha=.35;g.strokeStyle='#160802';g.lineWidth=.12*k;g.beginPath();g.moveTo(-px/2,-px/2);g.lineTo(-px/2+EDGE*k,-px/2+EDGE*k);g.stroke();g.restore()}g.restore();
 g.translate(px/2,px/2);const h=28*k;
 // playing surface
 g.save();g.beginPath();g.rect(-h,-h,2*h,2*h);g.clip();gr=g.createRadialGradient(-h*.25,-h*.35,h*.1,0,0,h*1.5);gr.addColorStop(0,W.a);gr.addColorStop(1,W.b);g.fillStyle=gr;g.fillRect(-h,-h,2*h,2*h);
 for(let i=0;i<150;i++){g.globalAlpha=.05+r()*.11;g.strokeStyle=W.grain;g.lineWidth=(.05+r()*.22)*k;const x=(r()*2-1)*h,a=(r()-.5)*7*k,b=(r()-.5)*7*k;g.beginPath();g.moveTo(x,-h);g.bezierCurveTo(x+a,-h*.3,x+b,h*.3,x+a*.4,h);g.stroke()}
 g.globalAlpha=.16;for(let i=0;i<3;i++){const x=(r()*1.6-.8)*h,y=(r()*1.6-.8)*h;for(let q=1;q<7;q++){g.beginPath();g.ellipse(x,y,q*.35*k,q*1.7*k,0,0,7);g.lineWidth=.1*k;g.strokeStyle=W.grain;g.stroke()}}
 g.globalAlpha=1;
 const L=W.line,red='#b8321f';
 // striker lines on all four sides
 for(let i=0;i<4;i++){g.save();g.rotate(i*Math.PI/2);const x=16.6*k,y0=17.6*k,y1=20.8*k;g.strokeStyle=L;g.lineWidth=.34*k;g.beginPath();g.moveTo(-x,y1);g.lineTo(x,y1);g.stroke();g.lineWidth=.16*k;g.beginPath();g.moveTo(-x,y0);g.lineTo(x,y0);g.stroke();for(const s of[-1,1]){disc(g,s*x,19.2*k,1.6*k,red);ring(g,s*x,19.2*k,1.6*k,.16*k,L);ring(g,s*x,19.2*k,1.02*k,.1*k,'#ffffff55')}
  // corner arrow
  g.rotate(Math.PI/4);g.strokeStyle=L;g.fillStyle=L;g.lineWidth=.16*k;g.beginPath();g.moveTo(0,10.6*k);g.lineTo(0,32.4*k);g.stroke();g.beginPath();g.moveTo(0,33.6*k);g.lineTo(-.7*k,31.7*k);g.lineTo(.7*k,31.7*k);g.fill();g.beginPath();g.arc(0,13.9*k,2.7*k,Math.PI*.62,Math.PI*2.38);g.stroke();for(const s of[-1,1]){g.beginPath();const a=s>0?Math.PI*.38:Math.PI*.62,ex=Math.cos(a)*2.7*k,ey=13.9*k+Math.sin(a)*2.7*k;g.moveTo(ex+s*.1*k,ey+.7*k);g.lineTo(ex-s*.55*k,ey-.35*k);g.lineTo(ex+s*.6*k,ey-.3*k);g.fill()}
  g.restore()}
 // centre
 ring(g,0,0,8.5*k,.34*k,L);ring(g,0,0,7.8*k,.1*k,L);
 for(let i=0;i<8;i++){g.save();g.rotate(i*Math.PI/4);g.beginPath();g.moveTo(0,-1.8*k);g.quadraticCurveTo(2*k,-4.4*k,0,-7.3*k);g.quadraticCurveTo(-2*k,-4.4*k,0,-1.8*k);g.fillStyle=i%2?red:L;g.globalAlpha=i%2?.9:.82;g.fill();g.restore()}
 g.globalAlpha=1;disc(g,0,0,1.75*k,red);ring(g,0,0,1.75*k,.16*k,L);
 // shade from the frame
 for(let i=0;i<4;i++){g.save();g.rotate(i*Math.PI/2);const s=g.createLinearGradient(0,-h,0,-h+1.8*k);s.addColorStop(0,i<2?'#0000004d':'#0000002b');s.addColorStop(1,'#0000');g.fillStyle=s;g.fillRect(-h,-h,2*h,1.8*k);g.restore()}
 g.restore();
 // pockets
 for(const sx of[-1,1])for(const sy of[-1,1]){const x=sx*25.775*k,y=sy*25.775*k,pr=2.225*k;disc(g,x,y,pr*1.13,W.frame[1]);gr=g.createRadialGradient(x,y,pr*.1,x,y,pr);gr.addColorStop(0,'#2a201a');gr.addColorStop(.8,'#0f0a07');gr.addColorStop(1,'#000');disc(g,x,y,pr,gr);g.save();g.beginPath();g.arc(x,y,pr,0,7);g.clip();g.strokeStyle='#d9c6a03d';g.lineWidth=.1*k;for(let i=-5;i<6;i++){g.beginPath();g.moveTo(x+i*.62*k-pr,y-pr);g.lineTo(x+i*.62*k+pr,y+pr);g.moveTo(x+i*.62*k+pr,y-pr);g.lineTo(x+i*.62*k-pr,y+pr);g.stroke()}g.restore();ring(g,x,y,pr*1.05,.16*k,'#c8a15a')}
 g.strokeStyle='#ffffff22';g.lineWidth=.14*k;g.strokeRect(-h-.2*k,-h-.2*k,2*h+.4*k,2*h+.4*k);
 return c}
function paintCoin(px,kind){ // kind w b q
 const c=document.createElement('canvas');c.width=c.height=px;const g=c.getContext('2d'),r=px/2,K={w:['#fff3d3','#e6cd98','#b9975a','#fffaf0'],b:['#4d3b30','#241a14','#0f0906','#8a7363'],q:['#e4503c','#b02318','#6f100a','#ffb3a4']}[kind];
 g.translate(r,r);disc(g,0,0,r*.98,K[2]);let gr=g.createRadialGradient(-r*.3,-r*.35,r*.05,0,0,r*.95);gr.addColorStop(0,K[0]);gr.addColorStop(1,K[1]);disc(g,0,0,r*.92,gr);
 for(const q of[.74,.5,.24]){ring(g,0,r*.02,r*q,r*.045,K[2]+'aa');ring(g,0,-r*.02,r*q,r*.03,K[3]+'88')}
 g.beginPath();g.arc(0,0,r*.85,Math.PI*1.08,Math.PI*1.62);g.lineWidth=r*.07;g.strokeStyle=K[3]+'aa';g.lineCap='round';g.stroke();return c}
// strikers: [name, how it is won, base, edge, pattern colour, pattern]
const STRIKERS=[['Ivory','Yours from the start','#fbf4e2','#cdb98c','#b5462f','rings'],['Rosewood','Cover the queen','#8c4a34','#4d2115','#f0cf9a','rings'],['Marigold','Beat the computer on Easy','#f0a92e','#b36c0c','#7d2413','petals'],['Neem','Beat the computer on Good','#6f9455','#3a5628','#f4ecd0','leaves'],['Peacock','Beat the computer on Master','#1f6a63','#0d3a38','#e8b93e','eyes'],['Brass','Pocket three coins in one stroke','#d9b25a','#8a6620','#5b3c0c','spokes'],['Chilli','Win a board without a foul','#c43a25','#751a0e','#ffe3b8','spokes'],['Slate','Win a game to 25 points','#565b60','#2b2f33','#e9dcc0','star'],['Rangoli','Win an online match','#b8417a','#6b1f45','#ffe9a8','petals'],['Crown','Win five online matches','#3a2a22','#140c08','#f0bc45','crown']];
function paintStriker(px,i){const c=document.createElement('canvas');c.width=c.height=px;const g=c.getContext('2d'),r=px/2,[,,a,b,p,kind]=STRIKERS[i]||STRIKERS[0];g.translate(r,r);disc(g,0,0,r*.98,b);const gr=g.createRadialGradient(-r*.3,-r*.35,r*.05,0,0,r);gr.addColorStop(0,a);gr.addColorStop(.75,a);gr.addColorStop(1,b);disc(g,0,0,r*.92,gr);ring(g,0,0,r*.76,r*.05,p);
 const turns=(n,f)=>{for(let q=0;q<n;q++){g.save();g.rotate(q*2*Math.PI/n);f(q);g.restore()}};g.fillStyle=g.strokeStyle=p;g.lineWidth=r*.05;
 const leaf=(y0,y1,w)=>{g.beginPath();g.moveTo(0,-y0*r);g.quadraticCurveTo(w*r,-(y0+y1)/2*r,0,-y1*r);g.quadraticCurveTo(-w*r,-(y0+y1)/2*r,0,-y0*r);g.fill()};
 if(kind==='rings'){ring(g,0,0,r*.5,r*.05,p);disc(g,0,0,r*.16,p)}
 if(kind==='petals'){turns(8,()=>leaf(.16,.68,.24));disc(g,0,0,r*.13,a);disc(g,0,0,r*.08,p)}
 if(kind==='leaves')turns(5,()=>{leaf(.1,.66,.3);g.beginPath();g.moveTo(0,-.12*r);g.lineTo(0,-.6*r);g.strokeStyle=b;g.lineWidth=r*.03;g.stroke()});
 if(kind==='eyes')turns(6,()=>{g.beginPath();g.ellipse(0,-.46*r,.15*r,.2*r,0,0,7);g.fill();disc(g,0,-.43*r,r*.08,'#123c6b');disc(g,0,-.41*r,r*.035,'#0a1520')});
 if(kind==='spokes'){turns(12,()=>{g.beginPath();g.moveTo(0,-.26*r);g.lineTo(0,-.66*r);g.stroke()});ring(g,0,0,r*.24,r*.06,p)}
 if(kind==='star'){g.beginPath();for(let q=0;q<16;q++){const R=q%2?.3:.66;g.lineTo(Math.sin(q*Math.PI/8)*R*r,-Math.cos(q*Math.PI/8)*R*r)}g.closePath();g.lineWidth=r*.06;g.stroke();disc(g,0,0,r*.12,p)}
 if(kind==='crown'){g.beginPath();g.moveTo(-.46*r,.3*r);g.lineTo(-.52*r,-.24*r);g.lineTo(-.24*r,.02*r);g.lineTo(0,-.42*r);g.lineTo(.24*r,.02*r);g.lineTo(.52*r,-.24*r);g.lineTo(.46*r,.3*r);g.closePath();g.fill();for(const q of[[-.52,-.28],[0,-.47],[.52,-.28]])disc(g,q[0]*r,q[1]*r,r*.07,p)}
 g.beginPath();g.arc(0,0,r*.86,Math.PI*1.08,Math.PI*1.6);g.lineWidth=r*.06;g.strokeStyle='#ffffff88';g.lineCap='round';g.stroke();return c}

// ------------------------------------------------------------------ the game on screen
// seats: 0 plays from the bottom line, 1 from the top. G.view turns the board so the right line is nearest.
const G={mode:null,m:new C.Sim(),queen:255,owed:[0,0],fouls:[0,0],first:0,turn:0,score:[0,0],names:['You','Computer'],phase:'off',x:0,view:0,viewA:0,over:false,aim:null,last:null,online:null,strokes:0,id:0};
const cv=$('cv'),g=cv.getContext('2d');let layer=null,spr={},px=0,K=1,frame=null,falls=[],drops=[],dust=[],dirty=true,oppStriker=0;
const own=s=>s===G.first?WHITE:BLACK,left=s=>C.count(G.m.alive&own(s)),me=()=>G.mode==='two'?G.turn:G.mode==='online'?G.online.seat??0:0;
const human=()=>G.mode==='two'||G.mode==='daily'||(G.turn===me()&&!(G.online&&G.online.watching));
function size(){if($('game').hidden)return;const vw=document.documentElement.clientWidth,vh=innerHeight,wide=vw>=900&&vh>=560,flat=!wide&&vw>vh&&vh<560;const b=Math.floor(wide?Math.min(vw-360,vh-28,820):flat?Math.min(vh-16,vw-240):Math.min(vw-12,vh-232,640));$('game').style.setProperty('--b',Math.max(240,b)+'px');const d=Math.min(devicePixelRatio||1,2.5),n=Math.round(Math.max(240,b)*d);if(n!==px||!layer){px=n;cv.width=cv.height=px;K=px/SPAN/CM;paintAll()}dirty=true}
function paintAll(){layer=paintBoard(px,set.board);const c=Math.ceil(2*RC*K),s=Math.ceil(2*RS*K);spr={w:paintCoin(c*2,'w'),b:paintCoin(c*2,'b'),q:paintCoin(c*2,'q'),s:STRIKERS.map(()=>null),sz:s*2};dirty=true}
const strikerSprite=i=>spr.s[i]||(spr.s[i]=paintStriker(spr.sz,i));
const toPx=(x,y)=>{const a=G.viewA,c=Math.cos(a),s=Math.sin(a);return[px/2+(x*c-y*s)*K,px/2-(x*s+y*c)*K]};
const strikerOf=s=>G.mode==='online'?(s===G.online.seat?set.striker:oppStriker):G.mode==='ai'&&s===1?[1,3,9][G.level]:set.striker;
function put(img,x,y,r,z=1,al=1){const[a,b]=toPx(x,y),q=r*K*z;g.globalAlpha=al;g.drawImage(img,a-q,b-q,2*q,2*q);g.globalAlpha=1}
function shade(x,y,r,lift=1){const[a,b]=toPx(x,y);g.beginPath();g.arc(a+.35*CM*K*lift,b+.5*CM*K*lift,r*K*1.03,0,7);g.fillStyle='#1a0d0445';g.fill()}
const coinSpr=i=>i===1?spr.q:WHITE>>i&1?spr.w:spr.b;
function draw(now){
 g.clearRect(0,0,px,px);g.save();g.translate(px/2,px/2);g.rotate(-G.viewA);g.drawImage(layer,-px/2,-px/2);g.restore();
 const f=frame,X=f?f.x:G.m.x,Y=f?f.y:G.m.y,al=f?f.alive:G.m.alive;
 for(const q of falls){const t=(now-q.t0)/260;if(t>=1)continue;const[a,b]=[q.px,q.py];put(q.i?coinSpr(q.i):strikerSprite(q.sk),mix(q.x,a,Math.min(1,t*1.6)),mix(q.y,b,Math.min(1,t*1.6)),q.i?RC:RS,1-.45*t,1-t*t)}
 falls=falls.filter(q=>now-q.t0<260);
 for(let i=1;i<N;i++)if(al>>i&1&&!drops.some(d=>d.i===i))shade(X[i],Y[i],RC);
 for(let i=1;i<N;i++)if(al>>i&1){const d=drops.find(q=>q.i===i),t=d?clamp((now-d.t0)/320,0,1):1;if(d){if(now<d.t0)continue;put(coinSpr(i),X[i],Y[i],RC,1+(1-t)*1.2,t)}else put(coinSpr(i),X[i],Y[i],RC)}
 drops=drops.filter(d=>now-d.t0<320);
 if(f){if(al&1){shade(X[0],Y[0],RS,1.2);put(strikerSprite(f.sk),X[0],Y[0],RS)}}
 else if(G.phase==='aim'||G.phase==='show'){const y=G.turn?LINE_Y:-LINE_Y,ok=G.m.clear(G.x,y,RS+RC);if(G.aim&&ok)guide(y);if(G.phase==='aim'&&!G.aim&&human()){const[a,b]=toPx(G.x,y),p=calm?.5:(Math.sin(now/260)+1)/2;ring(g,a,b,RS*K*(1.18+.12*p),2.2*px/800,`rgba(181,70,47,${.35+.4*p})`)}shade(G.x,y,RS,1.4);put(strikerSprite(strikerOf(G.turn)),G.x,y,RS,1,ok?1:.45);if(!ok){const[a,b]=toPx(G.x,y);ring(g,a,b,RS*K*1.1,3*px/800,'#c5281c')}}
 for(const p of dust){const t=(now-p.t0)/p.life;if(t>=1||t<0)continue;g.globalAlpha=1-t;g.fillStyle=p.c;const s=p.s*px;g.save();g.translate(p.x*px+p.vx*t*px,p.y*px+p.vy*t*px+.35*t*t*px*p.gr);g.rotate(p.a+t*p.w);g.fillRect(-s/2,-s/4,s,s/2);g.restore()}
 g.globalAlpha=1;dust=dust.filter(p=>now-p.t0<p.life)}
// Aiming help, from none to all: 0 only the pull behind the striker, 1 a short line, 2 the first hit with one rebound,
// 3 the same with whole paths, as in carambole: every rebound of the striker and of the coins it moves, and where they stop.
function guide(y){
 const{ux,uy,p}=G.aim,lv=set.aim,full=lv>1,u=px/800,L=(x0,y0,x1,y1,c,w,dash)=>{const[a,b]=toPx(x0,y0),[d,e]=toPx(x1,y1);g.beginPath();g.moveTo(a,b);g.lineTo(d,e);g.strokeStyle=c;g.lineWidth=w*u;g.setLineDash(dash?dash.map(v=>v*u):[]);g.lineCap='round';g.stroke();g.setLineDash([])};
 L(G.x,y,G.x-ux*(3+8*p)*CM,y-uy*(3+8*p)*CM,`rgba(181,70,47,${.45+.4*p})`,9);if(!lv)return;
 if(lv>2)paths();
 let x=G.x,vx=ux,vy=uy,yy=y;for(let b=0;b<(lv===2?2:1);b++){
  let best=1e12,hit=0;const lim=HALF-RS;for(const[v,q]of[[vx,x],[vy,yy]])if(Math.abs(v)>1e-6){const t=(Math.sign(v)*lim-q)/v;if(t<best)best=t}
  for(let i=1;i<N;i++)if(G.m.alive>>i&1){const dx=G.m.x[i]-x,dy=G.m.y[i]-yy,al=dx*vx+dy*vy;if(al<=0)continue;const c2=dx*dx+dy*dy-al*al,s=RS+RC;if(c2>=s*s)continue;const t=al-Math.sqrt(s*s-c2);if(t<best){best=t;hit=i}}
  const ex=x+vx*best,ey=yy+vy*best;if(lv<3||hit){if(lv<3)L(x,yy,ex,ey,'#fff8e6',3.6,[1,10]);const[a,q]=toPx(ex,ey);ring(g,a,q,RS*K,2.6*u,'#fff8e6')}
  if(hit){const nx=(G.m.x[hit]-ex)/(RS+RC),ny=(G.m.y[hit]-ey)/(RS+RC),c=vx*nx+vy*ny,len=(full?11:4)*CM*(.35+.65*c);L(G.m.x[hit],G.m.y[hit],G.m.x[hit]+nx*len,G.m.y[hit]+ny*len,'#ffd36b',5);if(lv===2){const tx=vx-1.02*c*nx,ty=vy-1.02*c*ny;L(ex,ey,ex+tx*6*CM,ey+ty*6*CM,'#fff8e688',3)}break}
  if(lv!==2)break;const wx=Math.abs(Math.abs(ex)-lim)<40;x=ex;yy=ey;if(wx)vx=-vx;else vy=-vy}}
const strokeOf=a=>[G.x,Math.round(a.ux*16384),Math.round(a.uy*16384),speed(a.p)];
let seen={key:'',at:0,cost:0,d:null};
// the stroke is worked out with the game's own physics, so these lines are what will happen if the finger lifts now
function foresee(){const s=strokeOf(G.aim),key=G.id+'/'+G.strokes+'/'+G.m.alive+'/'+s.join(),now=performance.now();if(seen.key===key)return seen.d;if(seen.d&&seen.cost>7&&now-seen.at<seen.cost*2.5){setTimeout(()=>dirty=true,30);return seen.d}
 const m=G.m.copy(),T=[];m.strike(G.turn,...s);m.ev=[];const add=(i,x,y,f)=>{const t=T[i]||(T[i]=[]),n=t.length;if(f||n<4||Math.hypot(x-t[n-2],y-t[n-1])>CM*.7)t.push(x,y)};for(let i=0;i<N;i++)if(m.alive>>i&1)add(i,m.x[i],m.y[i],1);const pot=[];let first=0;
 m.run(1500,()=>{for(const e of m.ev){if(e[0]==='hit'&&!e[1]&&!first)first=e[2];if(e[0]==='pot'){pot.push([e[1],e[2]]);add(e[1],(e[2]&1?1:-1)*PC,(e[2]&2?1:-1)*PC,1)}else for(const i of e[0]==='hit'?[e[1],e[2]]:[e[1]])if(m.alive>>i&1)add(i,m.x[i],m.y[i],1)}m.ev.length=0;for(let i=0;i<N;i++)if(m.s[i])add(i,m.x[i],m.y[i])});
 for(let i=0;i<N;i++)if(m.alive>>i&1&&T[i])add(i,m.x[i],m.y[i],1);seen={key,at:now,cost:performance.now()-now,d:{T,pot,first,alive:m.alive,m}};return seen.d}
function paths(){const{T,pot,first,alive}=foresee(),u=px/800,far=t=>t&&t.length>4&&Math.hypot(t[0]-t[t.length-2],t[1]-t[t.length-1])>CM*.8||t&&t.length>8;const moved=[];for(let i=1;i<N;i++)if(far(T[i]))moved.push(i);
 const line=(t,c,w,dash)=>{g.beginPath();for(let k=0;k<t.length;k+=2){const[a,b]=toPx(t[k],t[k+1]);k?g.lineTo(a,b):g.moveTo(a,b)}g.strokeStyle=c;g.lineWidth=w*u;g.setLineDash(dash?dash.map(v=>v*u):[]);g.lineCap=g.lineJoin='round';g.stroke();g.setLineDash([])};
 const some=moved.length>5?moved.filter(i=>i===first||pot.some(q=>q[0]===i)):moved;
 for(const i of some){const t=T[i],c=i===1?'#ff8d78':i===first?'#ffd36b':'#f0b44a';line(t,'#3a201066',(i===first?4:3)+2);line(t,c,i===first?4:3);if(alive>>i&1){const[a,b]=toPx(t[t.length-2],t[t.length-1]);ring(g,a,b,RC*K,2.2*u,c)}}
 line(T[0],'#3a201066',5.6);line(T[0],'#fff8e6',3.4,[2,8]);if(alive&1){const t=T[0],[a,b]=toPx(t[t.length-2],t[t.length-1]);g.globalAlpha=.4;disc(g,a,b,RS*K,'#fff8e6');g.globalAlpha=1;ring(g,a,b,RS*K,2.2*u,'#fff8e6')}
 for(const[i,q]of pot){const[a,b]=toPx((q&1?1:-1)*PC,(q&2?1:-1)*PC);ring(g,a,b,C.PR*K*1.25,5*u,i?'#ffd36b':'#ff4b33')}}
let playing=null;
function loop(now){requestAnimationFrame(loop);if($('game').hidden||!layer)return;const want=G.view*Math.PI;if(Math.abs(G.viewA-want)>.001){G.viewA=calm?want:G.viewA+(want-G.viewA)*.14;dirty=true}else if(G.viewA!==want){G.viewA=want;dirty=true}
 if(playing)playing(now);if(dirty||playing||falls.length||drops.length||dust.length||(G.phase==='aim'&&!calm)){dirty=false;draw(now)}}
requestAnimationFrame(loop);
// plays a stroke that has been worked out: frames are the discs after every physics step
function playFrames(rec,slow=1){return new Promise(done=>{const id=G.id,t0=performance.now();let k=0,e=0;const F=rec.frames;let fell=0;
 playing=now=>{if(id!==G.id){playing=null;frame=null;return done(false)}const t=(now-t0)/1000/slow;while(k<F.length-2&&F[k+1].t<=t)k++;
  while(e<rec.ev.length&&rec.ev[e].t<=t){const v=rec.ev[e++],q=v.v/S_MAX;if(v.k==='hit'){snd.clack(Math.sqrt(q)*1.1,!v.i);if(!v.i&&q>.25)buzz(8)}else if(v.k==='wall')snd.wall(Math.sqrt(q)*.8);else{snd.pot();buzz(v.i?22:[30,40,30]);fell|=1<<v.i;falls.push({i:v.i,sk:rec.sk,x:v.x,y:v.y,px:(v.j&1?1:-1)*PC,py:(v.j&2?1:-1)*PC,t0:now})}}
  const A=F[k],B=F[Math.min(k+1,F.length-1)],u=B.t>A.t?clamp((t-A.t)/(B.t-A.t),0,1):1;frame={x:A.x.map((q,i)=>B.alive>>i&1?mix(q,B.x[i],u):q),y:A.y.map((q,i)=>B.alive>>i&1?mix(q,B.y[i],u):q),alive:A.alive&~fell,sk:rec.sk};
  if(t>=F.at(-1).t){playing=null;const end=F.at(-1);frame={x:end.x,y:end.y,alive:end.alive,sk:rec.sk};setTimeout(()=>{frame=null;dirty=true;done(id===G.id)},falls.length?240:60)}}})}
function record(m,seat,x,ux,uy,s,sk){m.strike(seat,x,ux,uy,s);const snap=t=>({t,x:Array.from(m.x),y:Array.from(m.y),alive:m.alive}),frames=[snap(0)],ev=[];let t=0;m.ev=[];m.run(1e6,dt=>{t+=dt*TICK;for(const[k,i,j,v]of m.ev)ev.push({k,i,j,v,t,x:frames.at(-1).x[i],y:frames.at(-1).y[i]});m.ev.length=0;frames.push(snap(t))});m.ev=null;return{frames,ev,sk}}

// one stroke in a game on this phone: work it out, show it, apply the rules
async function stroke(x,ux,uy,s){
 const id=G.id,seat=G.turn;if(G.m.check(seat,x,ux,uy,s))return false;G.phase='run';G.aim=null;G.strokes++;ui();const before=G.m.alive;
 const rec=record(G.m,seat,x,ux,uy,s,strikerOf(seat));G.last=rec;if(!await playFrames(rec))return false;
 if(G.mode==='daily')return dailyAfter(before);
 const st={queen:G.queen,owed:G.owed[seat],white:seat===G.first,seat},alive=G.m.alive,out=C.rules(G.m,before,st);G.queen=st.queen;G.owed[seat]=st.owed;if(out.result&R.FOUL)G.fouls[seat]++;
 returned(alive,G.m.alive);tell(seat,out.potted,out.result);deeds(seat,out);
 if(out.winner<2){G.phase='off';ui();await sleep(900);if(id===G.id)endBoard(out.winner);return true}
 if(!(out.result&R.AGAIN))G.turn=1-seat;G.phase='wait';ui();await sleep(out.result&(R.FOUL|R.QUEEN_BACK|R.EARLY|R.PENDING|R.COVERED)?900:250);if(id===G.id)next();return true}
function returned(was,is){let n=0;for(let i=1;i<N;i++)if(is>>i&1&&!(was>>i&1))drops.push({i,t0:performance.now()+120*n++})}
let toastT=0;function toast(a,b,ms=1500){const t=$('toast');t.innerHTML=esc(a)+(b?'<small>'+esc(b)+'</small>':'');t.classList.remove('on');void t.offsetWidth;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),ms)}
function tell(seat,potted,r){const you=human()||G.turn===me(),mine=C.count(potted&own(seat)),name=G.names[seat],they=G.mode!=='two'&&seat!==me();
 if(r&R.TIMEOUT)return toast('Time',''),snd.foul();
 if(r&R.FOUL){snd.foul();return toast('Foul',(they?name+' pocketed':'You pocketed')+' the striker'+(r&R.PAID?'. A coin comes back.':'. One coin is owed.'),1900)}
 if(r&R.EARLY){snd.foul();return toast('Not yet','The queen must be covered before the last coin.',2200)}
 if(r&R.COVERED){snd.queen();burst('#d8432f');return toast('Queen covered',they?name+' has the queen':'She is yours')}
 if(r&R.PENDING){snd.queen();return toast('The queen!',they?name+' must cover her now':'Now cover her: pocket one of yours',1900)}
 if(r&R.QUEEN_BACK)return toast('Queen returns','She was not covered.');
 if(mine>=2){burst('#e8a317');return toast(['','','Double!','Triple!'][mine]||mine+' at once!','')}}
function burst(c,n=26){if(calm)return;const t=performance.now();for(let i=0;i<n;i++){const a=Math.random()*7,v=.1+Math.random()*.28;dust.push({t0:t,life:700+Math.random()*500,x:.5,y:.5,vx:Math.cos(a)*v,vy:Math.sin(a)*v,s:.008+Math.random()*.01,c:Math.random()<.5?c:'#fff3d3',a,w:6*Math.random(),gr:.4})}}
function confetti(){if(calm)return;const t=performance.now(),cs=['#b5462f','#e8a317','#6f9455','#fff3d3','#d8432f'];for(let i=0;i<110;i++)dust.push({t0:t+Math.random()*500,life:1600+Math.random()*1400,x:Math.random(),y:-.05,vx:(Math.random()-.5)*.3,vy:.5+Math.random()*.5,s:.012+Math.random()*.014,c:cs[i%5],a:Math.random()*7,w:12*Math.random(),gr:.5})}

// ------------------------------------------------------------------ strikers won
const won=()=>store('won')||[0];
function award(i){const w=won();if(w.includes(i))return;w.push(i);store('won',w);G.prizes=(G.prizes||[]).concat(i)}
function deeds(seat,out){if(seat!==0||G.mode!=='ai')return;if(out.result&R.COVERED)award(1);if(C.count(out.potted&own(0))>=3&&!(out.result&R.FOUL))award(5)}
function prizeHtml(){const p=G.prizes||[];G.prizes=[];return p}
function showPrizes(list){const box=$('endPrize');box.innerHTML='';for(const i of list){const d=document.createElement('div');d.className='prize';d.append(paintStriker(160,i));const t=document.createElement('div');t.innerHTML='<b>'+STRIKERS[i][0]+' striker is yours</b><span class="note">'+STRIKERS[i][1]+'</span>';const b=document.createElement('button');b.className='btn slim';b.type='button';b.textContent='Use it';b.style.marginTop='8px';b.onclick=()=>{set.striker=i;save();b.textContent='In use';b.disabled=true;knob()};t.append(b);d.append(t);box.append(d)}}
function shelf(){const w=won();$('shelfList').innerHTML='';STRIKERS.forEach((s,i)=>{const has=w.includes(i),b=document.createElement('button');b.type='button';b.className=has?'':'no';b.setAttribute('aria-pressed',set.striker===i);b.append(paintStriker(180,i));const t=document.createElement('span');t.innerHTML=s[0]+'<small style="display:block">'+(set.striker===i?'In use':has?'Tap to use':s[1])+'</small>';b.append(t);b.onclick=()=>{if(!has)return;set.striker=i;save();shelf()};$('shelfList').append(b)})}

// ------------------------------------------------------------------ the computer player
function plan(m,seat,first,queen,owed,level,rand){
 const mine=seat===first?WHITE:BLACK,y0=seat?LINE_Y:-LINE_Y,A=[],a2=2*53*CM,D=RS+RC;
 const clearPath=(x0,y0,x1,y1,w,skip)=>{const dx=x1-x0,dy=y1-y0,l=Math.hypot(dx,dy)||1;for(let i=1;i<N;i++)if(i!==skip&&m.alive>>i&1){const ex=m.x[i]-x0,ey=m.y[i]-y0,t=(ex*dx+ey*dy)/l;if(t<0||t>l)continue;if(Math.abs(ex*dy-ey*dx)/l<w)return false}return true};
 const shot=(x,vx,vy,cm)=>{const l=Math.hypot(vx,vy);return[Math.round(x),Math.round(vx/l*16384),Math.round(vy/l*16384),Math.round(clamp(cm*8738.13,S_MIN,S_MAX))]};
 for(let i=1;i<N;i++)if(m.alive>>i&1&&(i===1?queen===255:mine>>i&1))for(const sx of[-1,1])for(const sy of[-1,1]){
  const tx=sx*PC,ty=sy*PC,dx=tx-m.x[i],dy=ty-m.y[i],l=Math.hypot(dx,dy),nx=dx/l,ny=dy/l;if(!clearPath(m.x[i],m.y[i],tx,ty,2*RC*.97,i))continue;const gx=m.x[i]-nx*D,gy=m.y[i]-ny*D;if(Math.abs(gx)>HALF-RS||Math.abs(gy)>HALF-RS)continue;
  for(let q=-10;q<=10;q++){const x=q*LINE_X/10,vx=gx-x,vy=gy-y0,d=Math.hypot(vx,vy);const cut=(vx*nx+vy*ny)/d;if(cut<.22||!m.clear(x,y0,D)||!clearPath(x,y0,gx,gy,D*.985,i))continue;
   const vc=Math.sqrt((50*CM)**2+a2*l),vs=vc/(1.39*cut),v=Math.sqrt(vs*vs+a2*d)/CM;if(v>300)continue;A.push({w:cut*cut*3-l/CM/60-d/CM/110+(i===1?.15:0),s:shot(x,vx,vy,v*1.08)})}}
 A.sort((a,b)=>b.w-a.w);const n=[8,30,90][level],list=A.slice(0,n).map(a=>a.s),open=C.count(m.alive&~1)===19;
 for(let k=0;k<(open?14:[10,26,70][level]);k++){let x=0;for(let t=0;t<30;t++){x=(rand()*2-1)*LINE_X*(open?.5:1);if(m.clear(Math.round(x),y0,D))break}const an=open?Math.atan2(-y0,-x)+(rand()-.5)*.08:rand()*Math.PI*2;list.push(shot(x,Math.cos(an),Math.sin(an),open?303:90+rand()*212))}
 const value=s=>{if(m.check(seat,...s))return-1e9;const c=m.copy();c.strike(seat,...s);c.run(20000);const st={queen,owed,white:seat===first,seat},o=C.rules(c,m.alive,st);if(o.winner===seat)return 1000;if(o.winner<2)return-1000;let v=C.count(o.potted&mine)*10*(o.result&R.FOUL?0:1)-C.count(o.potted&(WHITE|BLACK)&~mine)*9;if(o.result&R.COVERED)v+=16;if(o.result&R.PENDING)v+=5;if(o.result&R.FOUL)v-=20;if(o.result&R.EARLY)v-=8;if(o.result&R.QUEEN_BACK)v-=2;
  for(let i=2;i<N;i++)if(c.alive>>i&1)v+=(mine>>i&1?.35:-.25)*(1-Math.min(1,Math.hypot(Math.abs(c.x[i])-PC,Math.abs(c.y[i])-PC)/(22*CM)));return v};
 return{list,value,shot}}
async function think(){const id=G.id,lv=G.level,{list,value}=plan(G.m,G.turn,G.first,G.queen,G.owed[G.turn],lv,Math.random),t0=performance.now(),S=[];
 for(const s of list){S.push([value(s),s]);if(performance.now()-t0>9)await sleep(0);if(id!==G.id)return null;if(performance.now()-t0>1500)break}
 S.sort((a,b)=>b[0]-a[0]);let best=S[0][1];
 if(lv===2){let bv=-1e9;for(const[,s]of S.slice(0,6)){let v=0;for(const e of[-.006,0,.006])v+=value(turned(s,e));if(v>bv){bv=v;best=s}}}
 return best&&turned(best,(Math.random()+Math.random()+Math.random()-1.5)*[.2,.05,.007][lv],1+(Math.random()-.5)*[.4,.18,.04][lv])}
const turned=(s,e,p=1)=>{const a=Math.atan2(s[2],s[1])+e;return[s[0],Math.round(Math.cos(a)*16384),Math.round(Math.sin(a)*16384),Math.round(clamp(s[3]*p,S_MIN,S_MAX))]};
async function computer(){const id=G.id;G.phase='show';const s=await think();if(!s||id!==G.id)return;const x0=G.x,t0=performance.now();for(let t=0;t<1;){t=Math.min(1,(performance.now()-t0)/450);G.x=Math.round(mix(x0,s[0],t*t*(3-2*t)));knob();dirty=true;await sleep(16);if(id!==G.id)return}
 G.aim={ux:s[1]/16384,uy:s[2]/16384,p:s[3]/S_MAX};dirty=true;await sleep(420);if(id!==G.id)return;let u=s;if(G.m.check(G.turn,...u))u=turned(s,0);if(!await stroke(...u)&&id===G.id&&G.phase==='show'){/* noise turned it off the line */const r=plan(G.m,G.turn,G.first,G.queen,G.owed[G.turn],0,Math.random).list.find(q=>!G.m.check(G.turn,...q));if(r)stroke(...r)}}

// ------------------------------------------------------------------ turns, boards, matches
function place(x){const y=G.turn?LINE_Y:-LINE_Y;x=clamp(Math.round(x),-LINE_X,LINE_X);if(!G.m.clear(x,y,RS+RC))for(let d=0;d<=2*LINE_X;d+=6000){const f=[x+d,x-d].find(v=>Math.abs(v)<=LINE_X&&G.m.clear(v,y,RS+RC));if(f!==undefined){x=f;break}}G.x=x;knob();dirty=true}
function next(){G.aim=null;if(G.mode==='two')G.view=G.turn;place(0);if(G.mode==='ai'&&G.turn===1){G.phase='show';ui();computer();return}G.phase='aim';if(human())snd.turn();ui()}
function newBoard(first){G.id++;Object.assign(G,{m:new C.Sim(),queen:255,owed:[0,0],fouls:[0,0],first,turn:first,over:false,aim:null,last:null,strokes:0});frame=null;playing=null;falls=[];drops=[];dust=[]}
function start(mode){G.mode=mode;G.online=null;G.level=+set.level;G.target=+set.target;G.score=[0,0];G.prizes=[];G.names=mode==='two'?['Player 1','Player 2']:['You',['Easy','Good','Master'][G.level]+' computer'];G.view=0;G.viewA=0;screen('game');$('gTalk').hidden=true;newBoard(Math.random()<.5?0:1);if(mode==='two'){G.view=G.turn;G.viewA=G.turn*Math.PI}size();next();toast(G.mode==='two'?G.names[G.turn]+' breaks':G.turn?'The computer breaks':'You break',(G.turn===0||mode==='two')?'You are white':'You are black',1700)}
function endBoard(w){const l=1-w,pts=C.count(G.m.alive&own(l))+(G.queen===w?3:0);G.score[w]+=pts;G.over=true;const match=G.target===1||G.score[w]>=G.target,youWon=G.mode==='two'||w===0;
 if(G.mode==='ai'&&w===0){award(2+G.level);if(!G.fouls[0])award(6);if(match&&G.target===25)award(7)}
 if(youWon){snd.win();confetti();buzz([30,50,80])}else snd.lose();
 const nm=G.mode==='two'?G.names[w]+' wins':w===0?'You win':'The computer wins';$('endTitle').textContent=match?nm+(G.target===25?' the game':''):nm+' this board';
 $('endText').textContent=pts+(pts===1?' point':' points')+' for this board.'+(G.target===25?' Score '+G.score[0]+' to '+G.score[1]+'.':'');showPrizes(prizeHtml());
 $('endAgain').textContent=match?'Play again':'Next board';$('endAgain').disabled=false;$('endShare').hidden=true;
 $('endAgain').onclick=()=>{$('dEnd').close();if(match)G.score=[0,0];newBoard(1-G.first);if(G.mode==='two'){G.view=G.turn}next()};ui();setTimeout(()=>{if(G.over&&!$('game').hidden)$('dEnd').showModal()},youWon?700:300)}

// ------------------------------------------------------------------ today's puzzle: the same five coins for everyone, fewest strokes
const today=()=>{const d=new Date();return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate()};
function daily(){const day=today(),r=rng(day);G.mode='daily';G.online=null;G.names=['You',''];G.score=[0,0];G.prizes=[];G.view=G.viewA=0;screen('game');$('gTalk').hidden=true;newBoard(0);const m=G.m;m.alive=0;for(const i of[2,3,5,4,1]){for(let t=0;t<200;t++){const x=Math.round((r()*2-1)*20.5*CM),y=Math.round((r()*1.9-.75)*19.5*CM);if(m.clear(x,y,2*RC+CM)&&!(Math.abs(y+LINE_Y)<4*CM)){m.x[i]=x;m.y[i]=y;m.alive|=1<<i;break}}}
 for(let i=1;i<N;i++)if(!(m.alive>>i&1))m.x[i]=C.PARK;size();G.phase='aim';place(0);ui();const b=(store('daily')||{})[day];toast("Today's puzzle",b?'Your best is '+b+' strokes':'Clear all five in the fewest strokes',2000)}
async function dailyAfter(){const id=G.id,m=G.m,foul=!(m.alive&1);m.alive&=~1;m.x[0]=C.PARK;m.y[0]=0;if(foul){G.strokes++;snd.foul();toast('Foul','One extra stroke')}if(!m.alive){const d=store('daily')||{},k=today(),best=!d[k]||G.strokes<d[k];if(best)store('daily',{[k]:G.strokes});G.over=true;G.phase='off';snd.win();confetti();ui();await sleep(700);if(id!==G.id)return true;$('endTitle').textContent='Cleared in '+G.strokes+' strokes';$('endText').textContent=best?'Your best for today. A new puzzle comes tomorrow.':'Your best for today is '+d[k]+'.';$('endPrize').innerHTML='';$('endAgain').textContent='Try again';$('endAgain').disabled=false;$('endAgain').onclick=()=>{$('dEnd').close();daily()};$('endShare').hidden=false;$('endShare').onclick=()=>share('Carrom puzzle '+new Date().toLocaleDateString()+': cleared in '+G.strokes+' strokes. Can you do better?',location.href.split(/[?#]/)[0],$('endShare'));$('dEnd').showModal();return true}
 G.phase='aim';place(G.x);ui();return true}
async function share(text,url,btn){try{if(navigator.share){await navigator.share({text,url});return true}}catch(e){if(e&&e.name==='AbortError')return true}try{await navigator.clipboard.writeText(text+' '+url);const w=btn.innerHTML;btn.textContent='Copied';setTimeout(()=>btn.innerHTML=w,1600);return true}catch(e){return false}}

// ------------------------------------------------------------------ what is around the board
function seatHtml(s){const w=s===G.first,n=9-left(s),q=G.queen===s?'<i class="q" title="Queen covered"></i>':G.queen===2+s?'<i class="q wait" title="Queen to cover"></i>':'';let dots='';for(let i=0;i<9;i++)dots+='<i class="'+(i<n?(w?'w':'b'):'o')+'"></i>';
 return'<span class="nm">'+esc(G.names[s]||'')+'<small>'+(w?'white':'black')+(G.owed[s]?' · owes '+G.owed[s]:'')+'</small></span><span class="pots" role="img" aria-label="'+n+' of 9 pocketed'+(G.queen===s?', queen covered':'')+'">'+dots+q+'</span>'+(G.target===25&&G.mode!=='online'?'<span class="score">'+G.score[s]+'</span>':'')+(G.mode==='online'?'<span class="clock" data-clock="'+s+'"></span>':'')}
function ui(){dirty=true;const low=G.view?1:0,a=$('seatMe'),b=$('seatTop');const sig=(el,s)=>{const h=seatHtml(s);if(el.dataset.h!==h){el.dataset.h=h;el.innerHTML=h}el.classList.toggle('on',!G.over&&G.turn===s&&G.phase!=='off')};
 if(G.mode==='daily'){b.hidden=true;a.classList.add('on');a.dataset.h='';a.innerHTML='<span class="nm">Coins left '+C.count(G.m.alive&~1)+'</span><span class="score">'+G.strokes+(G.strokes===1?' stroke':' strokes')+'</span>'}else{b.hidden=false;sig(a,low);sig(b,1-low)}
 $('gTitle').textContent=G.mode==='ai'?'Against the computer':G.mode==='two'?'Two players':G.mode==='daily'?"Today's puzzle":'Online match';
 const can=G.phase==='aim'&&human();$('line').classList.toggle('off',!can);$('gReplay').disabled=!G.last||G.phase==='run';$('gReplay').style.opacity=$('gReplay').disabled?.4:1;$('gSound').querySelector('.w').style.display=set.sound?'':'none';
 let h='';if(G.online&&G.online.hint)h=G.online.hint();else if(can)h=G.queen===2+G.turn?'Cover the queen: pocket one of yours.':G.strokes<2?'Use the bar to place the striker. Pull back on the board to aim, in any direction.':'';else if(G.phase==='show')h='The computer is aiming…';$('hint').textContent=h}
function knob(){const k=$('knob'),l=$('line').clientWidth||300,f=G.view?-1:1;k.style.left=23+(l-46)*(G.x*f/LINE_X+1)/2+'px';$('line').setAttribute('aria-valuenow',Math.round(G.x*f/LINE_X*100));const s=strikerOf(G.view?1:0);if(k.dataset.s!==String(s)){k.dataset.s=s;k.replaceChildren(paintStriker(100,s))}}

// ------------------------------------------------------------------ hands
const can=()=>G.phase==='aim'&&human()&&!document.querySelector('dialog[open]');
{const L=$('line');let on=false;const to=e=>{const b=L.getBoundingClientRect(),f=G.view?-1:1;G.x=Math.round(clamp(((e.clientX-b.left-23)/(b.width-46)*2-1)*f,-1,1)*LINE_X);knob();ui()};
 L.addEventListener('pointerdown',e=>{if(!can())return;audio();on=true;L.setPointerCapture(e.pointerId);to(e)});L.addEventListener('pointermove',e=>on&&can()&&to(e));const up=()=>{if(on&&can())place(G.x);on=false};L.addEventListener('pointerup',up);L.addEventListener('pointercancel',up)}
let pull=null;const PULL=()=>clamp(cv.clientWidth*.42,110,210);
function aimFrom(vx,vy){ // screen pull, in CSS px: the stroke goes the other way
 const l=Math.hypot(vx,vy),f=G.view?-1:1;if(l<14){G.aim=null;dirty=true;power(0);return}const ux=-vx/l*f,uy=vy/l*f;const p=clamp((l-14)/PULL(),0,1);G.aim={ux,uy,p:clamp(p,.02,1)};power(G.aim.p);dirty=true}
function power(p){$('pw').style.opacity=p?1:0;$('pw').firstChild.style.width=p*100+'%'}
const speed=p=>Math.round(S_MIN+(S_MAX-S_MIN)*Math.pow(p,1.35));
cv.addEventListener('pointerdown',e=>{audio();if(!can()||pull)return;$('toast').classList.remove('on');pull={id:e.pointerId,x:e.clientX,y:e.clientY};cv.setPointerCapture(e.pointerId);e.preventDefault()});
cv.addEventListener('pointermove',e=>{if(!pull||e.pointerId!==pull.id)return;if(!can()){pull=null;G.aim=null;power(0);return}aimFrom(e.clientX-pull.x,e.clientY-pull.y)});
function letGo(e,cancel){if(!pull||e.pointerId!==pull.id)return;pull=null;power(0);const a=G.aim;if(cancel||!a||!can()){G.aim=null;dirty=true;return}fire(a)}
cv.addEventListener('pointerup',e=>letGo(e,false));cv.addEventListener('pointercancel',e=>letGo(e,true));
function fire(a){const s=strokeOf(a);const bad=G.m.check(G.turn,...s);if(bad){G.aim=null;dirty=true;toast('A coin is in the way','Slide the striker to a clear spot.');return}buzz(12);if(G.mode==='online')G.online.strike(s);else stroke(...s)}
let ka=Math.PI/2,kp=.5;addEventListener('keydown',e=>{if($('game').hidden||!can()||e.ctrlKey||e.metaKey||e.altKey)return;const f=e.shiftKey?.2:1,k=e.key;const d=G.turn?-1:1,v=G.view?-1:1;if(k==='ArrowLeft'||k==='ArrowRight'){G.x=clamp(Math.round(G.x+(k==='ArrowLeft'?-1:1)*v*CM*.8*f),-LINE_X,LINE_X);knob()}else if(k==='ArrowUp')ka-=.02*f;else if(k==='ArrowDown')ka+=.02*f;else if(k==='w'||k==='W')kp=clamp(kp+.04*f,.02,1);else if(k==='s'||k==='S')kp=clamp(kp-.04*f,.02,1);else if(k===' '&&G.aim){e.preventDefault();power(0);return fire(G.aim)}else return;e.preventDefault();G.aim={ux:Math.cos(ka)*v,uy:Math.sin(ka)*d,p:kp};power(kp);ui()});

// ------------------------------------------------------------------ screens
const SCR=['home','setup','online','shelf','settings','help','game'];
function screen(s){for(const k of SCR)$(k).hidden=k!==s;scrollTo(0,0);if(s==='home')hero();if(s==='shelf')shelf();if(s==='game')requestAnimationFrame(()=>{size();knob()});document.body.style.overflow=s==='game'&&innerHeight>560?'hidden':'';if(CR&&CR.onScreen)CR.onScreen(s)}
function hero(){const c=$('heroCv'),h=c.getContext('2d'),n=600,k=n/SPAN/CM;h.clearRect(0,0,n,n);h.drawImage(paintBoard(n,set.board),0,0);const m=new C.Sim(),im={w:paintCoin(60,'w'),b:paintCoin(60,'b'),q:paintCoin(60,'q')};const at=(img,x,y,r)=>{h.beginPath();h.arc(n/2+x*k+3,n/2-y*k+4,r*k,0,7);h.fillStyle='#1a0d0445';h.fill();h.drawImage(img,n/2+(x-r)*k,n/2-(y+r)*k,2*r*k,2*r*k)};for(let i=1;i<N;i++)at(i===1?im.q:WHITE>>i&1?im.w:im.b,m.x[i],m.y[i],RC);at(paintStriker(90,set.striker),7*CM,-LINE_Y,RS)}
function save(){store('set',set);document.documentElement.dataset.theme=set.theme;for(const p of document.querySelectorAll('[data-pick]'))for(const b of p.children)b.setAttribute('aria-pressed',String(set[p.dataset.pick])===b.dataset.v)}
for(const p of document.querySelectorAll('[data-pick]'))p.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const v=b.dataset.v;set[p.dataset.pick]=isNaN(v)?v:+v;save();if(p.dataset.pick==='board'&&layer)paintAll();if(p.dataset.pick==='sound'&&set.sound)snd.clack(.6)});
let setup='ai';const open=m=>{setup=m;$('suTitle').textContent=m==='ai'?'Play the computer':'Two players, one phone';$('suLevel').hidden=m!=='ai';screen('setup')};
$('hAi').onclick=()=>open('ai');$('hTwo').onclick=()=>open('two');$('suGo').onclick=()=>{audio();start(setup)};$('hDaily').onclick=()=>{audio();daily()};$('hShelf').onclick=()=>screen('shelf');$('hHelp').onclick=()=>screen('help');$('hSet').onclick=()=>screen('settings');
for(const b of document.querySelectorAll('[data-home]'))b.onclick=()=>screen('home');
function quit(){G.id++;G.phase='off';G.mode=null;frame=null;playing=null;screen('home')}
$('gBack').onclick=()=>{if(G.online)return G.online.leave();if(G.over||!G.strokes)return quit();$('lvText').textContent='This game will not be kept.';$('lvGo').onclick=()=>{$('dLeave').close();quit()};$('dLeave').showModal()};$('lvStay').onclick=()=>$('dLeave').close();
$('endHome').onclick=()=>{$('dEnd').close();if(G.online)G.online.leave(true);else quit()};$('dEnd').addEventListener('cancel',e=>e.preventDefault());
$('gSound').onclick=()=>{set.sound=set.sound?0:1;save();ui();if(set.sound)snd.clack(.6)};
$('gReplay').onclick=async()=>{if(!G.last||playing||G.phase==='run')return;const was=G.phase;if(was!=='aim'&&was!=='wait')return;if(was==='wait'&&G.mode!=='online')return;G.phase='run';ui();toast('Slow motion','',900);await playFrames(G.last,2.6);if(G.phase==='run'){G.phase=was;ui();if(G.online&&G.online.after)G.online.after()}};
addEventListener('resize',()=>{size();knob()});document.addEventListener('visibilitychange',()=>{dirty=true});
$('gAim').onclick=()=>$('dAim').showModal();$('amClose').onclick=()=>{$('dAim').close();dirty=true};
save();
return{C,$,G,set,save,store,award,won,snd,buzz,toast,tell,esc,sleep,screen,size,place,ui,knob,newBoard,record,playFrames,returned,confetti,showPrizes,prizeHtml,share,quit,plan,STRIKERS,isPlaying:()=>!!playing,view(v,now){G.view=v;if(now)G.viewA=v*Math.PI},setOpp(i){oppStriker=i},own}})();
CR.screen('home');
