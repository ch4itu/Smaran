/* The board, the strokes, the computer player and the games that need no network. online.js adds online play. */
const CR=(()=>{'use strict';
const C=Carrom,{N,CM,RC,RS,HALF,PC,LINE_Y,LINE_X,S_MIN,S_MAX,WHITE,BLACK,R}=C,$=id=>document.getElementById(id),TICK=1/1920,{SPAN,PAD,BOARDS,COINS,STRIKERS,disc,ring,rng,paintBoard,paintCoin,paintStriker,paintRoom}=Art,{snd}=Sound;
const store=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem('smaran.carrom.'+k));localStorage.setItem('smaran.carrom.'+k,JSON.stringify(v))}catch(e){return null}};
const set=Object.assign({rule:'classic',people:4,level:1,target:1,board:0,coins:0,aim:2,look:0,sound:1,evening:0,buzz:1,theme:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light',striker:0},store('set')||{});const aimLevel=()=>G.mode==='online'?Math.min(2,set.aim):set.aim;Sound.when(()=>!!set.sound);const audio=Sound.ready;
const mix=(a,b,t)=>a+(b-a)*t,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),sleep=ms=>new Promise(r=>setTimeout(r,ms)),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
const buzz=p=>{if(set.buzz&&navigator.vibrate)try{navigator.vibrate(p)}catch(e){}};

// ------------------------------------------------------------------ the game on screen
// seats: 0 plays from the bottom line, 1 from the top. G.view turns the board so the right line is nearest.
const G={mode:null,chair:0,at:0,bots:[],chairs:[],wantA:0,bottom:0,opened:0,rule:'classic',pts:[0,0],got:[0,0],m:new C.Sim(),queen:255,owed:[0,0],fouls:[0,0],first:0,turn:0,score:[0,0],names:['You','Computer'],phase:'off',x:0,view:0,viewA:0,over:false,aim:null,last:null,online:null,strokes:0,id:0};
const cv=$('cv'),g=cv.getContext('2d');let layer=null,shadeC=null,spr={},shake=0,flash=[],px=0,K=1,frame=null,falls=[],drops=[],dust=[],dirty=true,oppStriker=0;
const own=s=>G.rule==='points'?WHITE|BLACK:s===G.first?WHITE:BLACK,left=s=>C.count(G.m.alive&own(s)),me=()=>G.mode==='two'||G.mode==='four'?G.turn:G.mode==='online'?G.online.seat??0:0;
// Four at one board: chairs 0 to 3 go round to the right and partners sit opposite, so G.turn (whose coins) is chair % 2.
// The board is always kept as the striking chair sees it: when the turn passes the coins are turned a quarter, so every
// stroke is from the bottom line. G.at is the chair the coins are turned to, G.viewA what the people see.
const four=()=>G.mode==='four'||G.mode==='online'&&!!G.quad,side=()=>four()?0:G.turn,bot=c=>G.bots.includes(c),QT=Math.PI/2;
function face(jump){let b=G.bottom;if(G.mode!=='online'&&!bot(G.chair))b=G.bottom=G.chair;G.wantA=(G.at-b)*QT;if(jump)G.viewA=G.wantA;else while(Math.abs(G.viewA-G.wantA)>Math.PI+.01)G.viewA+=G.viewA<G.wantA?2*Math.PI:-2*Math.PI}
// online the table says whose turn it is and has turned the coins already
function seated(c){G.viewA+=(c-G.at)*QT;G.at=G.chair=c;G.turn=c%2;face()}
function pass(){const m=G.m;for(let i=1;i<N;i++)if(m.alive>>i&1){const x=m.x[i];m.x[i]=m.y[i];m.y[i]=-x}G.chair=G.at=(G.chair+1)%4;G.turn=G.chair%2;G.viewA+=QT}
const human=()=>G.mode==='online'&&G.quad?G.online.seat===G.chair:four()?!bot(G.chair):G.mode==='two'||G.mode==='daily'||(G.turn===me()&&!(G.online&&G.online.watching));
function size(){if($('game').hidden)return;const vw=document.documentElement.clientWidth,vh=innerHeight,wide=vw>=900&&vh>=560,flat=!wide&&vw>vh&&vh<560;const b=Math.floor(wide?Math.min(vw-360,vh-28,820):flat?Math.min(vh-16,vw-240):Math.min(vw-6,vh-272,640));$('game').style.setProperty('--b',Math.max(240,b)+'px');const d=Math.min(devicePixelRatio||1,2.5),n=Math.round(Math.max(240,b)*d);if(n!==px||!layer){px=n;cv.width=cv.height=px;K=px/SPAN/CM;paintAll()}dirty=true}
function paintAll(){layer=paintBoard(px,set.board);const c=Math.ceil(2*RC*K*PAD),z=Math.ceil(2*RS*K*PAD),d=n=>paintCoin(c*2,n,set.coins);spr={w:d('w'),b:d('b'),q:d('q'),s:STRIKERS.map(()=>null),sz:z*2};
 // the lamp over the board: a warm middle and darker corners, laid over the discs too
 shadeC=document.createElement('canvas');shadeC.width=shadeC.height=px;const h=shadeC.getContext('2d'),l=h.createRadialGradient(px*.46,px*.4,px*.1,px/2,px/2,px*.78);l.addColorStop(0,'#fff1cf1f');l.addColorStop(.5,'#0000');l.addColorStop(1,'#10060255');h.fillStyle=l;h.beginPath();h.roundRect(0,0,px,px,2.6*px/SPAN);h.fill();
 const R=$('scene'),q=[Math.min(900,innerWidth),Math.min(1200,innerHeight)];const im=paintRoom(q[0],q[1],set.board);R.width=q[0];R.height=q[1];R.getContext('2d').drawImage(im,0,0);dirty=true}
const strikerSprite=i=>spr.s[i]||(spr.s[i]=paintStriker(spr.sz,i));
const toPx=(x,y)=>{const a=G.viewA,c=Math.cos(a),s=Math.sin(a);return[px/2+(x*c-y*s)*K,px/2-(x*s+y*c)*K]};
const strikerOf=s=>G.mode==='online'?((G.quad?G.chair:s)===G.online.seat?set.striker:oppStriker):four()?bot(G.chair)?[1,3,9][G.level]:set.striker:G.mode==='ai'&&s===1?[1,3,9][G.level]:set.striker;
function put(img,x,y,r,z=1,al=1){const[a,b]=toPx(x,y),q=r*K*z*PAD;g.globalAlpha=al;g.drawImage(img,a-q,b-q,2*q,2*q);g.globalAlpha=1}
// A soft shadow, drawn once: dark where the disc meets the wood, fading outwards. The higher the disc, the further and wider.
let shadow=null;function shade(x,y,r,lift=1,al=1){if(!shadow){shadow=document.createElement('canvas');shadow.width=shadow.height=128;const c=shadow.getContext('2d'),q=c.createRadialGradient(64,64,0,64,64,64);for(const[o,a]of[[0,.72],[.6,.68],[.72,.5],[.84,.22],[.93,.06],[1,0]])q.addColorStop(o,`rgba(28,11,3,${a})`);c.fillStyle=q;c.fillRect(0,0,128,128)}
 const[a,b]=toPx(x,y),q=r*K,w=q*(1.34+.1*lift);g.globalAlpha=al*(lift>1.5?1-.16*(lift-1.5):1);g.drawImage(shadow,a+q*.17*lift-w,b+q*.27*lift-w,2*w,2*w);g.globalAlpha=1}
const coinSpr=i=>i===1?spr.q:WHITE>>i&1?spr.w:spr.b;
// After a stroke the striker goes back by hand. If the same player goes on, it glides to their line; if not, it leaves by
// its owner's side and the other player's striker comes in from theirs. Only a picture: touching anything ends it.
// Places are kept as they lie on the board itself, because four players turn the numbers with every seat.
let back=null;const onBoard=(x,y,d)=>{const a=d*QT*(four()?G.at:0),c=Math.cos(a),s=Math.sin(a);return[x*c-y*s,x*s+y*c]},owner=()=>four()?G.chair:G.turn,ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
function rest(end,sk){back=calm?null:{id:G.id,sk,who:owner(),at:end.alive&1?onBoard(end.x[0],end.y[0],1):null,out:onBoard(0,side()?C.HALF*1.25:-C.HALF*1.25,1),t0:0}}
function glide(now){const b=back;if(b.id!==G.id||G.aim){back=null;return false}const go=G.phase==='aim'||G.phase==='show',at=(p,lift,al)=>{const[x,y]=onBoard(p[0],p[1],-1);shade(x,y,RS,1.2+2*lift,al);put(strikerSprite(b.sk),x,y,RS,1+.1*lift,al)};
 if(!go){if(b.at)at(b.at,0,1);return true}if(!b.t0){b.t0=now;b.same=owner()===b.who}const t=now-b.t0,y=side()?LINE_Y:-LINE_Y,here=onBoard(G.x,y,1);
 if(b.same&&b.at){const u=t/480;if(u>=1){back=null;return false}const e=ease(u);at([mix(b.at[0],here[0],e),mix(b.at[1],here[1],e)],Math.sin(Math.PI*u),1);return true}
 if(b.at&&t<380){const e=ease(t/380);at([mix(b.at[0],b.out[0],e),mix(b.at[1],b.out[1],e)],Math.sin(Math.PI*t/380),1-e*e);return true}
 const u=(t-(b.at?380:0))/320;if(u>=1){back=null;return false}b.sk=strikerOf(G.turn);const from=onBoard(G.x,y<0?-C.HALF*1.25:C.HALF*1.25,1),e=1-(1-u)*(1-u);at([mix(from[0],here[0],e),mix(from[1],here[1],e)],1-e,.2+.8*e);return true}
function draw(now){
 g.clearRect(0,0,px,px);g.save();if(shake>.2){g.translate((Math.random()-.5)*shake*px/800,(Math.random()-.5)*shake*px/800);shake*=.82}else shake=0;g.save();g.translate(px/2,px/2);g.rotate(-G.viewA+(four()?G.at*QT:0));g.drawImage(layer,-px/2,-px/2);g.restore();
 const f=frame,X=f?f.x:G.m.x,Y=f?f.y:G.m.y,al=f?f.alive:G.m.alive;
 for(const q of flash){const t=(now-q.t0)/420;if(t<1){g.globalAlpha=1-t;ring(g,q.x,q.y,(2.4+3.2*t)*CM*K,(1-t)*7*px/800,'#ffe2a0');g.globalAlpha=1}}flash=flash.filter(q=>now-q.t0<420);
 if(f&&f.tail)for(const[x,y,r,a]of f.tail){const[X1,Y1]=toPx(x,y);g.globalAlpha=a;disc(g,X1,Y1,r*K*.9,'#fff6df');g.globalAlpha=1}
 for(const q of falls){const t=(now-q.t0)/260;if(t>=1)continue;const[a,b]=[q.px,q.py];put(q.i?coinSpr(q.i):strikerSprite(q.sk),mix(q.x,a,Math.min(1,t*1.6)),mix(q.y,b,Math.min(1,t*1.6)),q.i?RC:RS,1-.45*t,1-t*t)}
 falls=falls.filter(q=>now-q.t0<260);
 for(let i=1;i<N;i++)if(al>>i&1&&!drops.some(d=>d.i===i))shade(X[i],Y[i],RC);
 for(let i=1;i<N;i++)if(al>>i&1){const d=drops.find(q=>q.i===i),t=d?clamp((now-d.t0)/320,0,1):1;if(d){if(now<d.t0)continue;put(coinSpr(i),X[i],Y[i],RC,1+(1-t)*1.2,t)}else put(coinSpr(i),X[i],Y[i],RC)}
 drops=drops.filter(d=>now-d.t0<320);
 if(f){if(al&1){shade(X[0],Y[0],RS,1.2);put(strikerSprite(f.sk),X[0],Y[0],RS)}}
 else if(back&&glide(now));
 else if(G.phase==='aim'||G.phase==='show'){const y=side()?LINE_Y:-LINE_Y,ok=G.m.clear(G.x,y,RS+RC);if(G.aim&&ok)guide(y);if(G.phase==='aim'&&!G.aim&&human()){const[a,b]=toPx(G.x,y),p=calm?.5:(Math.sin(now/260)+1)/2;ring(g,a,b,RS*K*(1.2+.14*p),2.6*px/800,`rgba(255,226,160,${.45+.45*p})`)}shade(G.x,y,RS,1.4);put(strikerSprite(strikerOf(G.turn)),G.x,y,RS,1,ok?1:.45);if(!ok){const[a,b]=toPx(G.x,y);ring(g,a,b,RS*K*1.1,3*px/800,'#c5281c')}}
 for(const p of dust){const t=(now-p.t0)/p.life;if(t>=1||t<0)continue;g.globalAlpha=1-t;g.fillStyle=p.c;const s=p.s*px;if(p.o){g.beginPath();g.arc((p.x+p.vx*t)*px,(p.y+p.vy*t)*px,s*(.5+t),0,7);g.fill();continue}g.save();g.translate(p.x*px+p.vx*t*px,p.y*px+p.vy*t*px+.35*t*t*px*p.gr);g.rotate(p.a+t*p.w);g.fillRect(-s/2,-s/4,s,s/2);g.restore()}
 g.globalAlpha=1;dust=dust.filter(p=>now-p.t0<p.life);g.drawImage(shadeC,0,0);g.restore()}
// Aiming. A disc round the striker grows with the pull and an arrow shows where it will go. A
// line runs to the first thing the striker meets, a ring shows where it will be then, and two short lines show which way
// the coin and the striker part. aim: 0 disc and arrow only, 1 no parting lines, 2 all of it, 3 also every
// rebound of the striker and of the coins it moves, and where they stop. Online matches stay at 2, the same for both.
const heat=p=>p<.5?`rgb(${mix(255,255,p*2)|0},${mix(236,186,p*2)|0},${mix(190,70,p*2)|0})`:`rgb(${mix(255,232,p*2-1)|0},${mix(186,72,p*2-1)|0},${mix(70,40,p*2-1)|0})`;
const power10=()=>G.mode==='online'||G.mode==='daily'?10:strikerForce(),sightOf=()=>G.mode==='online'||G.mode==='daily'||four()&&bot(G.chair)?7:G.mode==='ai'&&G.turn===1?7:STRIKERS[set.striker][7],strikerForce=()=>STRIKERS[set.striker][6];
// The other look: a glass arrow whose colour is the power. It leaves the striker peacock green; a middling pull ends in
// sapphire and only a hard one in ruby. Diamonds, like
// the ones inlaid in the frame, run ahead in the colour of the tip and show the direction only. A string goes back to
// the finger, as on a bow. With "all paths" chosen the paths are drawn too.
const JEWEL=[[0,18,138,92],[.3,14,124,120],[.55,30,78,168],[.75,112,44,130],[1,196,28,40]];
const jewel=(t,a=1,w=0)=>{t=clamp(t,0,1);let k=1;while(k<JEWEL.length-1&&JEWEL[k][0]<t)k++;const A=JEWEL[k-1],B=JEWEL[k],u=(t-A[0])/(B[0]-A[0]);return`rgba(${[1,2,3].map(i=>Math.round(mix(mix(A[i],B[i],u),255,w))).join()},${a})`};
function arrow(sx,sy,dx,dy,p,rs,u){const lv=aimLevel(),A0=rs*1.05,L=rs*(2.1+4.9*p),w=rs*(.27+.1*p),h=rs*(.78+.16*p),at=(d,s)=>[sx+dx*d-dy*s,sy+dy*d+dx*s],far=px*(.09+.03*sightOf())*(.45+.55*p),tip=clamp(p/.88,0,1);
 const back=px*(.05+.25*p);g.beginPath();g.moveTo(...at(0,rs));g.lineTo(...at(-back,0));g.lineTo(...at(0,-rs));g.lineCap=g.lineJoin='round';g.strokeStyle='#2a150955';g.lineWidth=(3+3.5*p)*u;g.stroke();g.strokeStyle=jewel(tip,.85,.62);g.lineWidth=(1.2+1.6*p)*u;g.stroke();disc(g,...at(-back,0),rs*.22,jewel(tip,.9));
 const gem=(d,q,c)=>{g.beginPath();for(const[e,f]of[[q,0],[0,q*.66],[-q,0],[0,-q*.66]])g.lineTo(...at(d+e,f));g.closePath();g.fillStyle=c;g.fill()};
 if(lv>2)paths();else if(lv){const step=rs*.78,run=calm?0:performance.now()/520%1;for(let d=L+rs*.45+step*run;d<L+far;d+=step){const q=1-(d-L)/(far+1),a=Math.min(1,(d-L-rs*.4)/(rs*.5)+.15)*Math.min(1,q*2.2),r=rs*(.15+.18*q);gem(d,r+2.2*u,`rgba(255,246,223,${.92*a})`);gem(d,r,jewel(tip,.95*a))}}
 const body=()=>{g.beginPath();for(const[d,f]of[[A0,-w*.42],[L-h*1.35,-w],[L-h*1.62,-h*.72],[L,0],[L-h*1.62,h*.72],[L-h*1.35,w],[A0,w*.42]])g.lineTo(...at(d,f));g.closePath()},lin=(a,k)=>{const q=g.createLinearGradient(...at(A0,0),...at(L,0));for(let i=0;i<=6;i++){const t=i/6;q.addColorStop(t,jewel(Math.min(1,t/.72)*tip,a*(.45+.55*t),k))}return q};
 g.save();g.translate(rs*.1,rs*.18);body();g.fillStyle='#1c0b0338';g.fill();g.restore();
 body();g.lineJoin='round';g.strokeStyle='#fff3d6d9';g.lineWidth=3.2*u;g.stroke();g.fillStyle=lin(.8,0);g.fill();
 // the light along one side of the glass
 g.beginPath();for(const[d,f]of[[A0,-w*.3],[L-h*1.35,-w*.72],[L-h*1.35,-w*.18],[A0,-w*.05]])g.lineTo(...at(d,f));g.closePath();g.fillStyle='#ffffff52';g.fill()}
// What the other player is doing, eased between the messages
function farAim(){const f=G.far;if(!f||G.phase!=='aim'||human())return;const e=.24,dx=f.x-G.x;if(Math.abs(dx)>20){G.x+=dx*e;dirty=true}else G.x=f.x;if(!f.p){if(G.aim){G.aim=null;dirty=true}return}
 if(!G.aim){G.aim={ux:f.ux,uy:f.uy,p:f.p*.5};dirty=true;return}const a=G.aim;let ux=mix(a.ux,f.ux,e),uy=mix(a.uy,f.uy,e);const l=Math.hypot(ux,uy);if(l<.05){ux=f.ux;uy=f.uy}else{ux/=l;uy/=l}const p=mix(a.p,f.p,e);if(Math.abs(p-a.p)+Math.abs(ux-a.ux)+Math.abs(uy-a.uy)>.0006){G.aim={ux,uy,p};dirty=true}}
function guide(y){
 const{ux,uy,p}=G.aim,u=px/800,[sx,sy]=toPx(G.x,y),[tx,ty]=toPx(G.x+ux*CM,y+uy*CM),l=Math.hypot(tx-sx,ty-sy)||1,dx=(tx-sx)/l,dy=(ty-sy)/l,rs=RS*K,R=rs*(1.5+3.6*p),c=heat(p);
 const line=(x0,y0,x1,y1,col,w)=>{for(const[s,q]of[['#1408027a',w+3],[col,w]]){g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.strokeStyle=s;g.lineWidth=q*u;g.lineCap='round';g.stroke()}},head=(x,y,vx,vy,s,col)=>{g.beginPath();g.moveTo(x+vx*s,y+vy*s);g.lineTo(x-vy*s*.62,y+vx*s*.62);g.lineTo(x+vy*s*.62,y-vx*s*.62);g.closePath();g.fillStyle=col;g.strokeStyle='#1408027a';g.lineWidth=2*u;g.stroke();g.fill()};
 if(+set.look)return arrow(sx,sy,dx,dy,p,rs,u);
 // the pull: a filled disc, a tail behind the striker and an arrow ahead of it
 g.globalAlpha=.2;disc(g,sx,sy,R,c);g.globalAlpha=.95;ring(g,sx,sy,R,3.4*u,c);g.globalAlpha=.8;g.beginPath();g.moveTo(sx-dy*rs*.72,sy+dx*rs*.72);g.lineTo(sx-dx*R,sy-dy*R);g.lineTo(sx+dy*rs*.72,sy-dx*rs*.72);g.closePath();g.fillStyle=c;g.fill();g.globalAlpha=1;
 let best=1e12,hit=0;const lim=HALF-RS;for(const[v,q]of[[ux,G.x],[uy,y]])if(Math.abs(v)>1e-6){const t=(Math.sign(v)*lim-q)/v;if(t<best)best=t}
 for(let i=1;i<N;i++)if(G.m.alive>>i&1){const ax=G.m.x[i]-G.x,ay=G.m.y[i]-y,al=ax*ux+ay*uy;if(al<=0)continue;const c2=ax*ax+ay*ay-al*al,s=RS+RC;if(c2>=s*s)continue;const t=al-Math.sqrt(s*s-c2);if(t<best){best=t;hit=i}}
 const lv=aimLevel();if(lv>2)paths();if(lv){const ex=G.x+ux*best,ey=y+uy*best,[a,b]=toPx(ex,ey);if(lv<3&&(a-sx)*dx+(b-sy)*dy>R+rs+4*u){line(sx+dx*R,sy+dy*R,a-dx*rs,b-dy*rs,'#fff9ea',3.4);head(sx+dx*R,sy+dy*R,dx,dy,17*u,c)}
  g.globalAlpha=.28;disc(g,a,b,rs,'#fff9ea');g.globalAlpha=1;ring(g,a,b,rs,5*u,'#1408025a');ring(g,a,b,rs,2.4*u,'#fff9ea');
  if(hit&&lv===2){const nx=(G.m.x[hit]-ex)/(RS+RC),ny=(G.m.y[hit]-ey)/(RS+RC),cu=ux*nx+uy*ny,len=(3+1.05*sightOf())*(.3+.7*cu)*CM,[m,n]=toPx(G.m.x[hit],G.m.y[hit]),[e,f]=toPx(G.m.x[hit]+nx*(RC+len),G.m.y[hit]+ny*(RC+len)),q=Math.hypot(e-m,f-n)||1;line(m+(e-m)/q*RC*K,n+(f-n)/q*RC*K,e,f,'#ffd257',5);head(e,f,(e-m)/q,(f-n)/q,14*u,'#ffd257');
   const wx=ux-cu*nx,wy=uy-cu*ny,w=Math.hypot(wx,wy);if(w>.08){const z=(2+.5*sightOf())*w*CM+RS,[o,h]=toPx(ex+wx/w*z,ey+wy/w*z),d=Math.hypot(o-a,h-b);line(a+(o-a)/d*rs,b+(h-b)/d*rs,o,h,'#fff9ead0',3.2)}}
 }else head(sx+dx*R,sy+dy*R,dx,dy,17*u,c)}
const strokeOf=a=>[G.x,Math.round(a.ux*16384),Math.round(a.uy*16384),speed(a.p)];
let seen={key:'',at:0,cost:0,d:null};
// the stroke is worked out with the game's own physics, so these lines are what will happen if the finger lifts now
function foresee(){const s=strokeOf(G.aim),key=G.id+'/'+G.strokes+'/'+G.m.alive+'/'+s.join(),now=performance.now();if(seen.key===key)return seen.d;if(seen.d&&seen.cost>7&&now-seen.at<seen.cost*2.5){setTimeout(()=>dirty=true,30);return seen.d}
 const m=G.m.copy(),T=[];m.strike(side(),...s);m.ev=[];const add=(i,x,y,f)=>{const t=T[i]||(T[i]=[]),n=t.length;if(f||n<4||Math.hypot(x-t[n-2],y-t[n-1])>CM*.7)t.push(x,y)};for(let i=0;i<N;i++)if(m.alive>>i&1)add(i,m.x[i],m.y[i],1);const pot=[];let first=0;
 m.run(1500,()=>{for(const e of m.ev){if(e[0]==='hit'&&!e[1]&&!first)first=e[2];if(e[0]==='pot'){pot.push([e[1],e[2]]);add(e[1],(e[2]&1?1:-1)*PC,(e[2]&2?1:-1)*PC,1)}else for(const i of e[0]==='hit'?[e[1],e[2]]:[e[1]])if(m.alive>>i&1)add(i,m.x[i],m.y[i],1)}m.ev.length=0;for(let i=0;i<N;i++)if(m.s[i])add(i,m.x[i],m.y[i])});
 for(let i=0;i<N;i++)if(m.alive>>i&1&&T[i])add(i,m.x[i],m.y[i],1);seen={key,at:now,cost:performance.now()-now,d:{T,pot,first,alive:m.alive,m}};return seen.d}
function paths(){const{T,pot,first,alive}=foresee(),u=px/800,far=t=>t&&t.length>4&&Math.hypot(t[0]-t[t.length-2],t[1]-t[t.length-1])>CM*.8||t&&t.length>8;const moved=[];for(let i=1;i<N;i++)if(far(T[i]))moved.push(i);
 const line=(t,c,w,dash)=>{g.beginPath();for(let k=0;k<t.length;k+=2){const[a,b]=toPx(t[k],t[k+1]);k?g.lineTo(a,b):g.moveTo(a,b)}g.strokeStyle=c;g.lineWidth=w*u;g.setLineDash(dash?dash.map(v=>v*u):[]);g.lineCap=g.lineJoin='round';g.stroke();g.setLineDash([])};
 const some=moved.length>5?moved.filter(i=>i===first||pot.some(q=>q[0]===i)):moved;
 for(const i of some){const t=T[i],c=i===1?'#ff8d78':i===first?'#ffd36b':'#f0b44a';line(t,'#3a201066',(i===first?4:3)+2);line(t,c,i===first?4:3);if(alive>>i&1){const[a,b]=toPx(t[t.length-2],t[t.length-1]);ring(g,a,b,RC*K,2.2*u,c)}}
 line(T[0],'#3a201066',5.6);line(T[0],'#fff8e6',3.4,[2,8]);if(alive&1){const t=T[0],[a,b]=toPx(t[t.length-2],t[t.length-1]);g.globalAlpha=.4;disc(g,a,b,RS*K,'#fff8e6');g.globalAlpha=1;ring(g,a,b,RS*K,2.2*u,'#fff8e6')}
 for(const[i,q]of pot){const[a,b]=toPx((q&1?1:-1)*PC,(q&2?1:-1)*PC);ring(g,a,b,C.PR*K*1.25,5*u,i?'#ffd36b':'#ff4b33')}}
let playing=null;
function loop(now){requestAnimationFrame(loop);if($('game').hidden||!layer)return;const want=four()?G.wantA:G.view*Math.PI;if(Math.abs(G.viewA-want)>.001){G.viewA=calm?want:G.viewA+(want-G.viewA)*.14;dirty=true}else if(G.viewA!==want){G.viewA=want;dirty=true}
 farAim();if(playing)playing(now);if(dirty||playing||shake||flash.length||falls.length||drops.length||dust.length||back||(G.phase==='aim'&&!calm)){dirty=false;draw(now)}}
requestAnimationFrame(loop);
// plays a stroke that has been worked out: frames are the discs after every physics step
// a puff of boric powder where discs meet
function chalk(x,y,q){if(calm)return;const[a,b]=toPx(x,y),t=performance.now(),n=3+q*12|0;for(let i=0;i<n;i++){const d=Math.random()*7,v=(.012+Math.random()*.05)*(.5+q);dust.push({t0:t,life:260+Math.random()*320,x:a/px,y:b/px,vx:Math.cos(d)*v,vy:Math.sin(d)*v,s:.004+Math.random()*.006,c:'#fff8e666',o:1})}}
function playFrames(rec,slow=1){return new Promise(done=>{const id=G.id,t0=performance.now();back=null;let k=0,e=0;const F=rec.frames;let fell=0;
 // a page in the background draws nothing: finish the stroke by the clock, so that its turn timer goes on
 const run=()=>{if(playing===step)step(performance.now())};setTimeout(run,F.at(-1).t*1000*slow+500);
 const step=playing=now=>{if(id!==G.id){playing=null;frame=null;return done(false)}const t=(now-t0)/1000/slow;while(k<F.length-2&&F[k+1].t<=t)k++;
  while(e<rec.ev.length&&rec.ev[e].t<=t){const v=rec.ev[e++],q=v.v/S_MAX;if(v.k==='hit'){snd.clack(Math.sqrt(q)*1.1,!v.i);if(!v.i&&q>.25)buzz(8);if(q>.16)chalk(v.x,v.y,q);if(q>.42&&!calm)shake=Math.max(shake,9*q)}else if(v.k==='wall'){snd.wall(Math.sqrt(q)*.85);if(q>.2)chalk(v.x,v.y,q*.7)}else{snd.pot();buzz(v.i?22:[30,40,30]);fell|=1<<v.i;{const[a,b]=toPx((v.j&1?1:-1)*PC,(v.j&2?1:-1)*PC);flash.push({x:a,y:b,t0:now})}falls.push({i:v.i,sk:rec.sk,x:v.x,y:v.y,px:(v.j&1?1:-1)*PC,py:(v.j&2?1:-1)*PC,t0:now})}}
  const A=F[k],B=F[Math.min(k+1,F.length-1)],u=B.t>A.t?clamp((t-A.t)/(B.t-A.t),0,1):1;frame={x:A.x.map((q,i)=>B.alive>>i&1?mix(q,B.x[i],u):q),y:A.y.map((q,i)=>B.alive>>i&1?mix(q,B.y[i],u):q),alive:A.alive&~fell,sk:rec.sk,tail:[]};
  const P=F[Math.max(0,k-3)];for(let i=0;i<N;i++)if(frame.alive>>i&1&&P.alive>>i&1){const vx=frame.x[i]-P.x[i],vy=frame.y[i]-P.y[i],v=Math.hypot(vx,vy);if(t<=P.t)continue;const sp=v/(t-P.t)/CM;if(sp>110&&!calm)for(let q=1;q<4;q++)frame.tail.push([frame.x[i]-vx/v*q*sp/400*3*CM,frame.y[i]-vy/v*q*sp/400*3*CM,i?RC:RS,.17-.045*q])}
  if(t>=F.at(-1).t){playing=null;const end=F.at(-1);frame={x:end.x,y:end.y,alive:end.alive,sk:rec.sk};setTimeout(()=>{frame=null;dirty=true;if(slow===1&&id===G.id)rest(end,rec.sk);done(id===G.id)},falls.length?240:60)}}})}
function record(m,seat,x,ux,uy,s,sk){m.strike(seat,x,ux,uy,s);const snap=t=>({t,x:Array.from(m.x),y:Array.from(m.y),alive:m.alive}),frames=[snap(0)],ev=[];let t=0;m.ev=[];m.run(1e6,dt=>{t+=dt*TICK;for(const[k,i,j,v]of m.ev)ev.push({k,i,j,v,t,x:frames.at(-1).x[i],y:frames.at(-1).y[i]});m.ev.length=0;frames.push(snap(t))});m.ev=null;return{frames,ev,sk}}

// one stroke in a game on this phone: work it out, show it, apply the rules
async function stroke(x,ux,uy,s){
 const id=G.id,seat=G.turn;if(G.m.check(side(),x,ux,uy,s))return false;G.phase='run';G.aim=null;G.strokes++;ui();const before=G.m.alive;
 const rec=record(G.m,side(),x,ux,uy,s,strikerOf(seat));rec.at=G.at;G.last=rec;if(!await playFrames(rec))return false;
 if(G.mode==='daily')return dailyAfter(before);
 const st={queen:G.queen,owed:G.owed[seat],white:seat===G.first,seat,pts:G.pts,got:G.got},alive=G.m.alive,had=G.pts[seat],out=Games.play(G.rule,G.m,before,st);G.queen=st.queen;G.owed[seat]=st.owed;if(out.result&R.FOUL)G.fouls[seat]++;
 returned(alive,G.m.alive);tell(seat,out.potted,out.result,G.pts[seat]-had);deeds(seat,out);
 if(out.winner<2){G.phase='off';ui();await sleep(900);if(id===G.id)endBoard(out.winner);return true}
 const on=!(out.result&R.AGAIN);if(on&&!four())G.turn=1-seat;G.phase='wait';ui();await sleep(out.result&(R.FOUL|R.QUEEN_BACK|R.EARLY|R.PENDING|R.COVERED)?900:250);if(id!==G.id)return true;if(on&&four()){drops=[];pass()}next(on);return true}
function returned(was,is){let n=0;for(let i=1;i<N;i++)if(is>>i&1&&!(was>>i&1))drops.push({i,t0:performance.now()+120*n++})}
let toastT=0;function toast(a,b,ms=1500){const t=$('toast');t.innerHTML=esc(a)+(b?'<small>'+esc(b)+'</small>':'');t.classList.remove('on');void t.offsetWidth;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),ms)}
function tell(seat,potted,r,gain=0){const you=human()||G.turn===me(),mine=C.count(potted&own(seat)),name=four()?G.chairs[G.mode==='online'?G.said:G.chair]:G.names[seat],they=four()?name!=='You':G.mode!=='two'&&seat!==me();
 if(r&R.TIMEOUT)return toast('Time',''),snd.foul();
 if(r&R.FOUL){snd.foul();return toast('Foul',(they?name+' pocketed':'You pocketed')+' the striker'+(G.rule==='points'?'. '+Games.FINE+' points go.':r&R.PAID?'. A coin comes back.':'. One coin is owed.'),1900)}
 if(r&R.EARLY){snd.foul();return toast('Not yet','The queen must be covered before the last coin.',2200)}
 if(r&R.COVERED){snd.queen();burst('#d8432f');return toast('Queen covered',they?name+' has the queen':G.rule==='points'?'+'+gain+' points':'She is yours')}
 if(r&R.PENDING){snd.queen();return toast('The queen!',they?name+' must cover her now':'Now cover her: pocket '+(G.rule==='points'?'any coin':'one of yours'),1900)}
 if(r&R.QUEEN_BACK)return toast('Queen returns','She was not covered.');
 if(gain>0){if(mine>1)burst('#e8a317');return toast('+'+gain,mine>1?mine+' at once':'',900)}
 if(mine>=2){burst('#e8a317');return toast(['','','Double!','Triple!'][mine]||mine+' at once!','')}}
function burst(c,n=26){if(calm)return;const t=performance.now();for(let i=0;i<n;i++){const a=Math.random()*7,v=.1+Math.random()*.28;dust.push({t0:t,life:700+Math.random()*500,x:.5,y:.5,vx:Math.cos(a)*v,vy:Math.sin(a)*v,s:.008+Math.random()*.01,c:Math.random()<.5?c:'#fff3d3',a,w:6*Math.random(),gr:.4})}}
function confetti(){if(calm)return;const t=performance.now(),cs=['#b5462f','#e8a317','#6f9455','#fff3d3','#d8432f'];for(let i=0;i<110;i++)dust.push({t0:t+Math.random()*500,life:1600+Math.random()*1400,x:Math.random(),y:-.05,vx:(Math.random()-.5)*.3,vy:.5+Math.random()*.5,s:.012+Math.random()*.014,c:cs[i%5],a:Math.random()*7,w:12*Math.random(),gr:.5})}

// ------------------------------------------------------------------ strikers won
const won=()=>store('won')||[0];
function award(i){const w=won();if(w.includes(i))return;w.push(i);store('won',w);G.prizes=(G.prizes||[]).concat(i)}
function deeds(seat,out){if(seat!==0||G.mode!=='ai')return;if(out.result&R.COVERED)award(1);if(C.count(out.potted&own(0))>=3&&!(out.result&R.FOUL))award(5)}
function prizeHtml(){const p=G.prizes||[];G.prizes=[];return p}
// boards won, against the computer or online, open boards, coins and some strikers
const wins=()=>store('wins')||0,has=(kind,i)=>kind==='striker'?won().includes(i):kind==='board'?wins()>=BOARDS[i].need:wins()>=COINS[i].need;
function oneMore(){const n=wins()+1;store('wins',n);STRIKERS.forEach((s,i)=>{if(s[8]&&n>=s[8])award(i)});for(const[k,L]of[['board',BOARDS],['coins',COINS]])L.forEach((b,i)=>{if(b.need===n)G.prizes=(G.prizes||[]).concat({k,i})})}
const picture=(k,i,px)=>{if(k==='striker')return paintStriker(px,i);if(k==='board')return paintBoard(px,i);const c=document.createElement('canvas');c.width=c.height=px;const h=c.getContext('2d'),s=px*.62;h.drawImage(paintCoin(s|0,'b',i),px*.36,px*.03,s,s);h.drawImage(paintCoin(s|0,'w',i),px*.02,px*.33,s,s);return c};
const use=(k,i)=>{set[k]=i;save();if(k!=='striker')layer=null;knob()},nameOf=(k,i)=>k==='striker'?STRIKERS[i][0]+' striker':k==='board'?BOARDS[i].n+' board':COINS[i].n+' coins';
// how a prize is won, and the same said to somebody who has just won it
const needs=n=>n===1?'Win your first round':'Win '+n+' rounds',earned=s=>s.replace(/^(Win|Beat|Cover|Pocket)\b/,v=>'For '+{Win:'winning',Beat:'beating',Cover:'covering',Pocket:'pocketing'}[v]);
function showPrizes(list){const box=$('endPrize');box.innerHTML='';for(const q of list){const{k,i}=typeof q==='number'?{k:'striker',i:q}:q,d=document.createElement('div');d.className='prize';d.append(picture(k,i,160));const t=document.createElement('div');t.innerHTML='<b>'+nameOf(k,i)+(k==='coins'?' are':' is')+' yours</b><span class="note">'+(k==='striker'?earned(STRIKERS[i][1])+'. Against the computer: '+stats(i,1)+'.':earned(needs((k==='board'?BOARDS:COINS)[i].need)))+'</span>';const b=document.createElement('button');b.className='btn slim';b.type='button';b.textContent='Use it';b.style.marginTop='8px';b.onclick=()=>{use(k,i);if(k!=='striker')size();b.textContent='In use';b.disabled=true};t.append(b);d.append(t);box.append(d)}if(list.length)snd.open()}
const stats=(i,plain)=>plain?'force '+STRIKERS[i][6]+', aim '+STRIKERS[i][7]+' of 10':['Force','Aim'].map((n,q)=>'<span class="stat" role="img" aria-label="'+n+' '+STRIKERS[i][6+q]+' of 10"><em>'+n+'</em><i><u style="width:'+STRIKERS[i][6+q]*10+'%"></u></i></span>').join('');
let shelfTab='striker';function shelf(){const L={striker:STRIKERS,board:BOARDS,coins:COINS}[shelfTab],n=wins();for(const b of $('shelfTabs').children)b.setAttribute('aria-selected',b.dataset.k===shelfTab);$('shelfNote').textContent=(shelfTab==='striker'?'Force is how hard it can strike, aim is how far the guide shows the coin going. They count against the computer. Online, all strikers are equal so that it stays fair. ':'')+'Nothing here can be bought. You have won '+n+(n===1?' round.':' rounds.');
 $('shelfList').innerHTML='';L.forEach((s,i)=>{const ok=has(shelfTab,i),mine=set[shelfTab]===i,b=document.createElement('button');b.type='button';b.className=(ok?'':'no ')+'of-'+shelfTab;b.setAttribute('aria-pressed',mine);b.append(picture(shelfTab,i,shelfTab==='board'?240:180));const t=document.createElement('span'),how=shelfTab==='striker'?s[1]:needs(s.need);t.innerHTML=(shelfTab==='striker'?s[0]:s.n)+'<small style="display:block">'+(mine?'In use':ok?'Tap to use':how)+'</small>'+(shelfTab==='striker'?stats(i):'');b.append(t);b.onclick=()=>{if(!ok)return;use(shelfTab,i);snd.clack(.5);shelf()};$('shelfList').append(b)})}

// ------------------------------------------------------------------ the computer player
function plan(m,seat,first,queen,owed,level,rand,rule='classic',pts=[0,0],at=seat){
 const mine=rule==='points'?WHITE|BLACK:seat===first?WHITE:BLACK,y0=at?LINE_Y:-LINE_Y,A=[],a2=2*70*CM,D=RS+RC;
 const clearPath=(x0,y0,x1,y1,w,skip)=>{const dx=x1-x0,dy=y1-y0,l=Math.hypot(dx,dy)||1;for(let i=1;i<N;i++)if(i!==skip&&m.alive>>i&1){const ex=m.x[i]-x0,ey=m.y[i]-y0,t=(ex*dx+ey*dy)/l;if(t<0||t>l)continue;if(Math.abs(ex*dy-ey*dx)/l<w)return false}return true};
 const shot=(x,vx,vy,cm)=>{const l=Math.hypot(vx,vy);return[Math.round(x),Math.round(vx/l*16384),Math.round(vy/l*16384),Math.round(clamp(cm*8738.13,S_MIN,S_MAX))]};
 for(let i=1;i<N;i++)if(m.alive>>i&1&&(i===1?queen===255:mine>>i&1))for(const sx of[-1,1])for(const sy of[-1,1]){
  const tx=sx*PC,ty=sy*PC,dx=tx-m.x[i],dy=ty-m.y[i],l=Math.hypot(dx,dy),nx=dx/l,ny=dy/l;if(!clearPath(m.x[i],m.y[i],tx,ty,2*RC*.97,i))continue;const gx=m.x[i]-nx*D,gy=m.y[i]-ny*D;if(Math.abs(gx)>HALF-RS||Math.abs(gy)>HALF-RS)continue;
  for(let q=-10;q<=10;q++){const x=q*LINE_X/10,vx=gx-x,vy=gy-y0,d=Math.hypot(vx,vy);const cut=(vx*nx+vy*ny)/d;if(cut<.22||!m.clear(x,y0,D)||!clearPath(x,y0,gx,gy,D*.985,i))continue;
   const vc=Math.sqrt((60*CM)**2+a2*l),vs=vc/(1.39*cut),v=Math.sqrt(vs*vs+a2*d)/CM;if(v>395)continue;A.push({w:cut*cut*3-l/CM/80-d/CM/145+(i===1?.15:rule==='points'&&WHITE>>i&1?.3:0),s:shot(x,vx,vy,v*1.08)})}}
 A.sort((a,b)=>b.w-a.w);const n=[8,30,90][level],list=A.slice(0,n).map(a=>a.s),open=C.count(m.alive&~1)===(rule==='disc'?18:19);
 for(let k=0;k<(open?14:[10,26,70][level]);k++){let x=0;for(let t=0;t<30;t++){x=(rand()*2-1)*LINE_X*(open?.5:1);if(m.clear(Math.round(x),y0,D))break}const an=open?Math.atan2(-y0,-x)+(rand()-.5)*.08:rand()*Math.PI*2;list.push(shot(x,Math.cos(an),Math.sin(an),open?400:110+rand()*280))}
 const value=s=>{if(m.check(at,...s))return-1e9;const c=m.copy();c.strike(at,...s);c.run(20000);const st={queen,owed,white:seat===first,seat,pts:pts.slice(),got:[0,0]},o=Games.play(rule,c,m.alive,st);if(o.winner===seat)return 1000;if(o.winner<2)return-1000;if(rule==='points'){let v=st.pts[seat]-pts[seat]+(o.result&R.PENDING?18:0)-(o.result&R.FOUL?20:0);if(!(o.result&R.AGAIN))for(let i=1;i<N;i++)if(c.alive>>i&1)v-=.4*(1-Math.min(1,Math.hypot(Math.abs(c.x[i])-PC,Math.abs(c.y[i])-PC)/(29*CM)));return v}let v=C.count(o.potted&mine)*10*(o.result&R.FOUL?0:1)-C.count(o.potted&(WHITE|BLACK)&~mine)*9;if(o.result&R.COVERED)v+=16;if(o.result&R.PENDING)v+=5;if(o.result&R.FOUL)v-=20;if(o.result&R.EARLY)v-=8;if(o.result&R.QUEEN_BACK)v-=2;
  for(let i=2;i<N;i++)if(c.alive>>i&1)v+=(mine>>i&1?.35:-.25)*(1-Math.min(1,Math.hypot(Math.abs(c.x[i])-PC,Math.abs(c.y[i])-PC)/(29*CM)));return v};
 return{list,value,shot}}
async function think(){const id=G.id,lv=G.level,{list,value}=plan(G.m,G.turn,G.first,G.queen,G.owed[G.turn],lv,Math.random,G.rule,G.pts,side()),t0=performance.now(),S=[];
 for(const s of list){S.push([value(s),s]);if(performance.now()-t0>9)await sleep(0);if(id!==G.id)return null;if(performance.now()-t0>1500)break}
 S.sort((a,b)=>b[0]-a[0]);let best=S[0][1];
 if(lv===2){let bv=-1e9;for(const[,s]of S.slice(0,6)){let v=0;for(const e of[-.005,0,.005])v+=value(turned(s,e));if(v>bv){bv=v;best=s}}}
 return best&&turned(best,(Math.random()+Math.random()+Math.random()-1.5)*[.2,.05,.007][lv],1+(Math.random()-.5)*[.4,.18,.04][lv])}
const turned=(s,e,p=1)=>{const a=Math.atan2(s[2],s[1])+e;return[s[0],Math.round(Math.cos(a)*16384),Math.round(Math.sin(a)*16384),Math.round(clamp(s[3]*p,S_MIN,S_MAX))]};
async function computer(){const id=G.id;G.phase='show';const home=back?sleep(back.at?720:340):0,s=await think();await home;if(!s||id!==G.id)return;const x0=G.x,t0=performance.now();for(let t=0;t<1;){t=Math.min(1,(performance.now()-t0)/450);G.x=Math.round(mix(x0,s[0],t*t*(3-2*t)));knob();dirty=true;await sleep(16);if(id!==G.id)return}
 G.aim={ux:s[1]/16384,uy:s[2]/16384,p:s[3]/S_MAX};dirty=true;await sleep(420);if(id!==G.id)return;let u=s;if(G.m.check(side(),...u))u=turned(s,0);snd.flick(u[3]/S_MAX);if(!await stroke(...u)&&id===G.id&&G.phase==='show'){/* noise turned it off the line */const r=plan(G.m,G.turn,G.first,G.queen,G.owed[G.turn],0,Math.random,G.rule,G.pts,side()).list.find(q=>!G.m.check(side(),...q));if(r)stroke(...r)}}

// ------------------------------------------------------------------ turns, boards, matches
function place(x){const y=side()?LINE_Y:-LINE_Y;x=clamp(Math.round(x),-LINE_X,LINE_X);if(!G.m.clear(x,y,RS+RC))for(let d=0;d<=2*LINE_X;d+=6000){const f=[x+d,x-d].find(v=>Math.abs(v)<=LINE_X&&G.m.clear(v,y,RS+RC));if(f!==undefined){x=f;break}}G.x=x;knob();dirty=true}
function next(moved){G.aim=null;if(G.mode==='two')G.view=G.turn;if(four()){face();if(moved&&!bot(G.chair)&&G.bots.length<3)toast(G.chairs[G.chair],colour(),1100)}place(0);if(G.mode==='ai'&&G.turn===1||four()&&bot(G.chair)){G.phase='show';ui();computer();return}G.phase='aim';if(human())snd.turn();ui()}
const colour=()=>G.rule==='points'?'Your turn':'You play '+(G.turn===G.first?'white':'black');
// 1: you and a computer partner against two computers. 2: two partners against the computer. 3: the computer takes one seat
const SEATS={1:[['You','Computer A','Your partner','Computer B'],[1,2,3]],2:[['Player 1','Computer A','Player 2','Computer B'],[1,3]],3:[['Player 1','Player 2','Player 3','Computer'],[3]],4:[['Player 1','Player 2','Player 3','Player 4'],[]]};
function sit(chair){G.opened=G.chair=G.at=chair;G.bottom=bot(chair)?0:chair;newBoard(chair%2);face(true)}
function newBoard(first){G.id++;Object.assign(G,{m:new C.Sim(),queen:255,owed:[0,0],fouls:[0,0],first,turn:first,over:false,aim:null,last:null,strokes:0,pts:[0,0],got:[0,0]});Games.set(G.rule,G.m);frame=null;playing=null;falls=[];drops=[];dust=[];flash=[];shake=0}
// In Svarga an AI resident of the city can be the one across the board: { name, level, start, won, lost, ended }.
let rival=null;const foe=()=>rival?rival.name:'The computer';
function start(mode){if(mode!=='ai')rival=null;G.mode=mode;G.rule=Games.NAME[set.rule]?set.rule:'classic';G.online=null;G.level=rival?rival.level:+set.level;G.target=G.rule==='points'?1:+set.target;G.score=[0,0];G.prizes=[];if(mode==='four')[G.chairs,G.bots]=SEATS[set.people]||SEATS[4];G.names=mode==='four'?[0,1].map(t=>G.chairs[t]+' and '+(G.chairs[t+2]==='Your partner'?'your partner':G.chairs[t+2])):mode==='two'?['Player 1','Player 2']:['You',rival?rival.name:['Easy','Good','Master'][G.level]+' computer'];G.view=0;G.viewA=0;screen('game');$('gTalk').hidden=true;if(mode==='four')sit(Math.random()*4|0);else newBoard(Math.random()<.5?0:1);if(mode==='two'){G.view=G.turn;G.viewA=G.turn*Math.PI}size();next();toast(four()&&G.chairs[G.chair]!=='You'?G.chairs[G.chair]+' breaks':G.mode==='two'?G.names[G.turn]+' breaks':!four()&&G.turn?foe()+' breaks':'You break',rival?rival.start:G.rule==='points'?'First to '+Games.TARGET+' points':four()?'White plays first':(G.turn===0||mode==='two')?'You are white':'You are black',1700)}
function endBoard(w){const l=1-w,pts=G.rule==='points'?0:C.count(G.m.alive&own(l))+(G.rule==='classic'&&G.queen===w?3:0);G.score[w]+=pts;G.over=true;const match=G.target===1||G.score[w]>=G.target,youWon=G.mode==='two'||w===0||four()&&!bot(1);
 if(G.mode==='ai'&&w===0){oneMore();award(2+G.level);if(!G.fouls[0])award(6);if(match&&G.target===25)award(7)}
 if(four()&&w===0&&bot(1)&&bot(3)){oneMore();award(2+G.level)}
 if(youWon){snd.win();confetti();buzz([30,50,80])}else snd.lose();
 const nm=four()?w===0&&bot(2)?'You and your partner win':G.names[w]+' win':G.mode==='two'?G.names[w]+' wins':w===0?'You win':foe()+' wins';$('endTitle').textContent=match?nm+(G.target===25?' the game':''):nm+' this board';
 $('endText').textContent=G.rule==='points'?G.pts[w]+' points to '+G.pts[l]+'.':pts+(pts===1?' point':' points')+' for this board.'+(G.target===25?' Score '+G.score[0]+' to '+G.score[1]+'.':'');showPrizes(prizeHtml());
 if(rival&&G.mode==='ai'&&match){$('endText').textContent+=' '+rival.name+': "'+(w===0?rival.lost:rival.won)+'"';try{rival.ended(w===0)}catch(e){/* the city page has gone */}}
 $('endAgain').textContent=match?'Play again':'Next board';$('endAgain').disabled=false;$('endShare').hidden=true;
 $('endAgain').onclick=()=>{$('dEnd').close();if(match)G.score=[0,0];if(four())sit((G.opened+1)%4);else newBoard(1-G.first);if(G.mode==='two'){G.view=G.turn}next()};ui();setTimeout(()=>{if(G.over&&!$('game').hidden)$('dEnd').showModal()},youWon?700:300)}

// ------------------------------------------------------------------ today's puzzle: the same five coins for everyone, fewest strokes
const today=()=>{const d=new Date();return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate()};
function daily(){const day=today(),r=rng(day);G.mode='daily';G.rule='classic';G.online=null;G.names=['You',''];G.score=[0,0];G.prizes=[];G.view=G.viewA=0;screen('game');$('gTalk').hidden=true;newBoard(0);const m=G.m;m.alive=0;for(const i of[2,3,5,4,1]){for(let t=0;t<200;t++){const x=Math.round((r()*2-1)*27*CM),y=Math.round((r()*1.9-.75)*25.5*CM);if(m.clear(x,y,2*RC+CM)&&!(Math.abs(y+LINE_Y)<4*CM)){m.x[i]=x;m.y[i]=y;m.alive|=1<<i;break}}}
 for(let i=1;i<N;i++)if(!(m.alive>>i&1))m.x[i]=C.PARK;size();G.phase='aim';place(0);ui();const b=(store('daily')||{})[day];toast("Today's puzzle",b?'Your best is '+b+' strokes':'Clear all five in the fewest strokes',2000)}
async function dailyAfter(){const id=G.id,m=G.m,foul=!(m.alive&1);m.alive&=~1;m.x[0]=C.PARK;m.y[0]=0;if(foul){G.strokes++;snd.foul();toast('Foul','One extra stroke')}if(!m.alive){const d=store('daily')||{},k=today(),best=!d[k]||G.strokes<d[k];if(best)store('daily',{[k]:G.strokes});G.over=true;G.phase='off';snd.win();confetti();ui();await sleep(700);if(id!==G.id)return true;$('endTitle').textContent='Cleared in '+G.strokes+' strokes';$('endText').textContent=best?'Your best for today. A new puzzle comes tomorrow.':'Your best for today is '+d[k]+'.';$('endPrize').innerHTML='';$('endAgain').textContent='Try again';$('endAgain').disabled=false;$('endAgain').onclick=()=>{$('dEnd').close();daily()};$('endShare').hidden=false;$('endShare').onclick=()=>share('Carrom puzzle '+new Date().toLocaleDateString()+': cleared in '+G.strokes+' strokes. Can you do better?',location.href.split(/[?#]/)[0],$('endShare'));$('dEnd').showModal();return true}
 G.phase='aim';place(G.x);ui();return true}
async function share(text,url,btn){try{if(navigator.share){await navigator.share({text,url});return true}}catch(e){if(e&&e.name==='AbortError')return true}try{await navigator.clipboard.writeText(text+' '+url);const w=btn.innerHTML;btn.textContent='Copied';setTimeout(()=>btn.innerHTML=w,1600);return true}catch(e){return false}}

// ------------------------------------------------------------------ what is around the board
// in a game for four: who is playing and with whom
const pair=s=>{const id=G.mode==='online'?G.self:G.me;if(!four())return id&&G.names[s]==='You'?esc(id)+'<small>you</small>':esc(G.names[s]||'');if(G.mode==='online'){const c=G.turn===s&&!G.over?G.chair:G.online.seat%2===s&&!G.online.watching?G.online.seat:s,o=(c+2)%4,me=G.online.seat,nm=q=>q===me&&G.self?G.self:G.chairs[q],a=G.chairs[c]?c:o,z=a===c?o:c;return esc(nm(a)||'')+(a===me||G.chairs[z]?'<small>'+(a===me?'you':'')+(a===me&&G.chairs[z]?', ':'')+(G.chairs[z]?'with '+esc(z===me?'you':nm(z)):'')+'</small>':'')}return G.turn===s&&!G.over?esc(G.chairs[G.chair])+'<small>with '+esc(G.chairs[(G.chair+2)%4].replace('You','you'))+'</small>':esc(G.chairs[s]+', '+G.chairs[s+2].replace('Your','your'))};
function seatHtml(s){if(G.rule==='points'){let d='';for(let i=1;i<N;i++)if(G.got[s]>>i&1&&i>1)d+='<i class="'+(WHITE>>i&1?'w':'b')+'"></i>';if(G.got[s]&2||G.queen===2+s)d+='<i class="q'+(G.queen===2+s?' wait':'')+'"></i>';return'<span class="nm">'+pair(s)+'</span><span class="pots many" role="img" aria-label="'+C.count(G.got[s])+' pocketed">'+d+'</span><span class="score">'+G.pts[s]+'<small> of '+Games.TARGET+'</small></span>'}
 const w=s===G.first,n=9-left(s),q=G.rule==='disc'?'':G.queen===s?'<i class="q" title="Queen covered"></i>':G.queen===2+s?'<i class="q wait" title="Queen to cover"></i>':'';let dots='';for(let i=0;i<9;i++)dots+='<i class="'+(i<n?(w?'w':'b'):'o')+'"></i>';
 return'<span class="nm">'+pair(s)+'<small>'+(w?'white':'black')+(G.owed[s]?' · owes '+G.owed[s]:'')+'</small></span><span class="pots" role="img" aria-label="'+n+' of 9 pocketed'+(G.queen===s&&G.rule!=='disc'?', queen covered':'')+'">'+dots+q+'</span>'+(G.target===25&&G.mode!=='online'?'<span class="score">'+G.score[s]+'</span>':'')+(G.mode==='online'?'<span class="clock" data-clock="'+s+'"><b></b></span>':'')}
function ui(){dirty=true;const low=four()?human()?G.turn:G.bottom%2:G.view?1:0,a=$('seatMe'),b=$('seatTop');const sig=(el,s)=>{const h=seatHtml(s);if(el.dataset.h!==h){el.dataset.h=h;el.innerHTML=h}el.classList.toggle('on',!G.over&&G.turn===s&&G.phase!=='off')};
 if(G.mode==='daily'){b.hidden=true;a.classList.add('on');a.dataset.h='';a.innerHTML='<span class="nm">Coins left '+C.count(G.m.alive&~1)+'</span><span class="score">'+G.strokes+(G.strokes===1?' stroke':' strokes')+'</span>'}else{b.hidden=false;sig(a,low);sig(b,1-low)}
 $('gTitle').textContent=G.rule!=='classic'?Games.NAME[G.rule]:G.mode==='ai'?'Against '+(rival?rival.name:'the computer'):four()?'Four players':G.mode==='two'?'Two players':G.mode==='daily'?"Today's puzzle":'Online match';
 const can=G.phase==='aim'&&human();$('line').classList.toggle('off',!can);$('gReplay').disabled=!G.last||G.phase==='run';$('gReplay').style.opacity=$('gReplay').disabled?.4:1;$('gSound').querySelector('.w').style.display=set.sound?'':'none';
 let h='';if(G.online&&G.online.hint)h=G.online.hint();else if(can)h=G.queen===2+G.turn?'Cover the queen: pocket '+(G.rule==='points'?'any coin.':'one of yours.'):G.strokes<2?'Use the bar to place the striker. Pull back on the board to aim, in any direction.':'';else if(G.phase==='show')h=four()?G.chairs[G.chair]+' is aiming…':foe()+' is aiming…';$('hint').textContent=h}
function knob(){const k=$('knob'),l=$('line').clientWidth||300,f=G.view?-1:1;k.style.left=23+(l-46)*(G.x*f/LINE_X+1)/2+'px';$('line').setAttribute('aria-valuenow',Math.round(G.x*f/LINE_X*100));const s=four()?set.striker:strikerOf(G.view?1:0);if(k.dataset.s!==String(s)){k.dataset.s=s;k.replaceChildren(paintStriker(100,s))}}

// ------------------------------------------------------------------ hands
const can=()=>G.phase==='aim'&&human()&&!document.querySelector('dialog[open]');
{const L=$('line');let on=false;const to=e=>{const b=L.getBoundingClientRect(),f=G.view?-1:1;G.x=Math.round(clamp(((e.clientX-b.left-23)/(b.width-46)*2-1)*f,-1,1)*LINE_X);knob();ui()};
 L.addEventListener('pointerdown',e=>{if(!can())return;back=null;audio();on=true;L.setPointerCapture(e.pointerId);to(e)});L.addEventListener('pointermove',e=>on&&can()&&to(e));const up=()=>{if(on&&can())place(G.x);on=false};L.addEventListener('pointerup',up);L.addEventListener('pointercancel',up)}
let pull=null;const PULL=()=>clamp(cv.clientWidth*.42,110,210);
function aimFrom(vx,vy){ // screen pull, in CSS px: the stroke goes the other way
 const l=Math.hypot(vx,vy),f=G.view?-1:1;if(l<14){G.aim=null;dirty=true;power(0);return}const ux=-vx/l*f,uy=vy/l*f;const p=clamp((l-14)/PULL(),0,1);G.aim={ux,uy,p:clamp(p,.02,1)};power(G.aim.p);dirty=true}
function power(p){$('pw').style.opacity=p?1:0;$('pw').firstChild.style.width=p*100+'%'}
const speed=p=>Math.round(S_MIN+(S_MAX*(.76+.024*power10())-S_MIN)*Math.pow(p,1.35));
cv.addEventListener('pointerdown',e=>{audio();if(!can()||pull)return;back=null;$('toast').classList.remove('on');{const b=cv.getBoundingClientRect(),[a,c]=toPx(G.x,side()?LINE_Y:-LINE_Y),x=b.left+a*b.width/px,y=b.top+c*b.height/px,near=Math.hypot(e.clientX-x,e.clientY-y)<34;pull={id:e.pointerId,x:near?x:e.clientX,y:near?y:e.clientY}}cv.setPointerCapture(e.pointerId);e.preventDefault()});
cv.addEventListener('pointermove',e=>{if(!pull||e.pointerId!==pull.id)return;if(!can()){pull=null;G.aim=null;power(0);return}aimFrom(e.clientX-pull.x,e.clientY-pull.y)});
function letGo(e,cancel){if(!pull||e.pointerId!==pull.id)return;pull=null;power(0);const a=G.aim;if(cancel||!a||!can()){G.aim=null;dirty=true;return}fire(a)}
cv.addEventListener('pointerup',e=>letGo(e,false));cv.addEventListener('pointercancel',e=>letGo(e,true));
function fire(a){const s=strokeOf(a);const bad=G.m.check(side(),...s);if(bad){G.aim=null;dirty=true;toast('A coin is in the way','Slide the striker to a clear spot.');return}buzz(12);snd.flick(a.p);if(G.mode==='online')G.online.strike(s);else stroke(...s)}
let ka=Math.PI/2,kp=.5;addEventListener('keydown',e=>{if($('game').hidden||!can()||e.ctrlKey||e.metaKey||e.altKey)return;const f=e.shiftKey?.2:1,k=e.key;const d=side()?-1:1,v=G.view?-1:1;if(k==='ArrowLeft'||k==='ArrowRight'){G.x=clamp(Math.round(G.x+(k==='ArrowLeft'?-1:1)*v*CM*f),-LINE_X,LINE_X);knob()}else if(k==='ArrowUp')ka-=.02*f;else if(k==='ArrowDown')ka+=.02*f;else if(k==='w'||k==='W')kp=clamp(kp+.04*f,.02,1);else if(k==='s'||k==='S')kp=clamp(kp-.04*f,.02,1);else if(k===' '&&G.aim){e.preventDefault();power(0);return fire(G.aim)}else return;e.preventDefault();G.aim={ux:Math.cos(ka)*v,uy:Math.sin(ka)*d,p:kp};power(kp);ui()});

// ------------------------------------------------------------------ screens
const SCR=['home','setup','online','shelf','settings','help','game'];
function screen(s){for(const k of SCR)$(k).hidden=k!==s;scrollTo(0,0);if(s==='home')hero();if(s==='shelf')shelf();if(s==='game')requestAnimationFrame(()=>{size();knob()});document.body.style.overflow=s==='game'&&innerHeight>560?'hidden':'';snd.room(s==='game'&&!!set.evening&&!!set.sound);if(CR&&CR.onScreen)CR.onScreen(s)}
function hero(){const c=$('heroCv'),h=c.getContext('2d'),n=c.width,k=n/SPAN/CM;h.clearRect(0,0,n,n);h.drawImage(paintBoard(n,set.board),0,0);const m=new C.Sim(),d=q=>paintCoin(80,q,set.coins),im={w:d('w'),b:d('b'),q:d('q')};const at=(img,x,y,r)=>{h.beginPath();h.arc(n/2+x*k+3,n/2-y*k+6,r*k,0,7);h.fillStyle='#1a0d0455';h.fill();const q=r*k*PAD;h.drawImage(img,n/2+x*k-q,n/2-y*k-q,2*q,2*q)};for(let i=1;i<N;i++)at(i===1?im.q:WHITE>>i&1?im.w:im.b,m.x[i],m.y[i],RC);at(paintStriker(120,set.striker),7*CM,-LINE_Y,RS)}
const HOW={classic:'Pocket your nine coins and cover the queen.',points:'Any coin is yours: black 10, white 20, queen 50. First to 160 wins.',disc:'No queen. Pocket your nine coins first.'};
const WHO={1:'You and a computer partner, against two computers.',2:'You two are partners, against the computer.',3:'The computer takes the fourth seat, as Player 2\u2019s partner.',4:'Partners sit opposite each other: 1 and 3, 2 and 4. The board turns to face whoever plays.'};
let setup='ai';function fields(){$('suLevel').hidden=!(setup==='ai'||setup==='four'&&set.people<4);$('suWho').textContent=WHO[set.people]||''}
function save(){store('set',set);fields();$('suHow').textContent=HOW[set.rule]||HOW.classic;$('suLong').hidden=set.rule==='points';document.documentElement.dataset.theme=set.theme;for(const p of document.querySelectorAll('[data-pick]'))for(const b of p.children)b.setAttribute('aria-pressed',String(set[p.dataset.pick])===b.dataset.v)}
for(const p of document.querySelectorAll('[data-pick]'))p.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const v=b.dataset.v;set[p.dataset.pick]=isNaN(v)?v:+v;save();if(p.dataset.pick==='sound'&&set.sound)snd.clack(.6)});
const open=m=>{setup=m;$('suTitle').textContent=m==='ai'?'Play the computer':m==='four'?'Four players, one phone':'Two players, one phone';$('suPeople').hidden=m!=='four';fields();screen('setup')};
$('hAi').onclick=()=>open('ai');$('hTwo').onclick=()=>open('two');$('hFour').onclick=()=>open('four');$('suGo').onclick=()=>{audio();start(setup)};$('hDaily').onclick=()=>{audio();daily()};$('hShelf').onclick=()=>screen('shelf');$('hHelp').onclick=()=>screen('help');$('hSet').onclick=()=>screen('settings');
for(const b of document.querySelectorAll('[data-home]'))b.onclick=()=>screen('home');
function quit(){G.id++;G.phase='off';G.mode=null;frame=null;playing=null;screen('home')}
$('gBack').onclick=()=>{if(G.online)return G.online.leave();if(G.over||!G.strokes)return quit();$('lvText').textContent='This game will not be kept.';$('lvGo').onclick=()=>{$('dLeave').close();quit()};$('dLeave').showModal()};$('lvStay').onclick=()=>$('dLeave').close();
$('endHome').onclick=()=>{$('dEnd').close();if(G.online)G.online.leave(true);else quit()};$('dEnd').addEventListener('cancel',e=>e.preventDefault());
// Full screen, where the browser has it (iPhones do not)
{const b=$('gFull'),d=document,on=()=>d.fullscreenElement||d.webkitFullscreenElement,el=d.documentElement,ask=el.requestFullscreen||el.webkitRequestFullscreen,show=()=>{b.setAttribute('aria-pressed',!!on());b.setAttribute('aria-label',on()?'Leave full screen':'Full screen');b.querySelector('path').setAttribute('d',on()?'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5':'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5')};
 b.hidden=!ask||!(d.fullscreenEnabled||d.webkitFullscreenEnabled);b.onclick=()=>{try{const p=on()?(d.exitFullscreen||d.webkitExitFullscreen).call(d):ask.call(el,{navigationUI:'hide'});if(p)p.catch(()=>{})}catch(e){}};for(const n of['fullscreenchange','webkitfullscreenchange'])d.addEventListener(n,()=>{show();setTimeout(()=>{size();knob()},120)});show()}
$('gSound').onclick=()=>{set.sound=set.sound?0:1;save();ui();snd.room(!!set.sound&&!!set.evening);if(set.sound)snd.clack(.6)};
$('gReplay').onclick=async()=>{if(!G.last||playing||G.phase==='run')return;const was=G.phase;if(was!=='aim'&&was!=='wait')return;if(was==='wait'&&G.mode!=='online')return;G.phase='run';ui();toast('Slow motion','',900);const at=G.at,a=G.viewA,w=G.wantA,q=four()?(G.last.at-at)*QT:0,id=G.id;G.at=G.last.at??at;G.viewA+=q;G.wantA+=q;await playFrames(G.last,2.6);if(id===G.id){G.at=at;G.viewA=a;G.wantA=w}if(G.phase==='run'){G.phase=was;ui();if(G.online&&G.online.after)G.online.after()}};
addEventListener('resize',()=>{size();knob()});document.addEventListener('visibilitychange',()=>{dirty=true;snd.room(!document.hidden&&!$('game').hidden&&!!set.evening&&!!set.sound)});
$('gAim').onclick=()=>$('dAim').showModal();$('amClose').onclick=()=>{$('dAim').close();dirty=true};
for(const b of $('shelfTabs').children)b.onclick=()=>{shelfTab=b.dataset.k;shelf()};
save();
return{seated,quickStart(who){set.rule='classic';rival=who||null;start('ai')},C,$,G,set,save,store,award,won,snd,buzz,toast,tell,esc,sleep,screen,size,place,ui,knob,newBoard,record,playFrames,returned,confetti,showPrizes,prizeHtml,share,quit,plan,STRIKERS,oneMore,isPlaying:()=>!!playing,view(v,now){G.view=v;if(now)G.viewA=v*Math.PI},setOpp(i){oppStriker=i},own}})();
CR.screen('home');
