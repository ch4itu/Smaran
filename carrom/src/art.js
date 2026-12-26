/* Everything that is painted: boards, coins, strikers and the room round the board. Nothing is loaded. */
const Art=(()=>{'use strict';
const EDGE=2.8,SPAN=74+2*EDGE,PAD=1.22; // cm: the frame round the 74 cm playing square; a disc's picture is PAD times its radius
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const canvas=(w,h=w)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]};
function disc(g,x,y,r,f){g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=f;g.fill()}
function ring(g,x,y,r,w,c){g.beginPath();g.arc(x,y,r,0,7);g.lineWidth=w;g.strokeStyle=c;g.stroke()}
const turns=(g,n,f)=>{for(let q=0;q<n;q++){g.save();g.rotate(q*2*Math.PI/n);f(q);g.restore()}};
const leaf=(g,y0,y1,w)=>{g.beginPath();g.moveTo(0,-y0);g.quadraticCurveTo(w,-(y0+y1)/2,0,-y1);g.quadraticCurveTo(-w,-(y0+y1)/2,0,-y0);g.fill()};
const star=(g,n,R,r)=>{g.beginPath();for(let q=0;q<2*n;q++){const d=q%2?r:R;g.lineTo(Math.sin(q*Math.PI/n)*d,-Math.cos(q*Math.PI/n)*d)}g.closePath()};
// need: boards won that open it
const BOARDS=[
 {n:'Classic',need:0,a:'#e2b574',b:'#c99350',grain:'#8f5c28',frame:['#6b3a22','#3c1c0e','#8f5836'],line:'#2e1a0e',red:'#a63524',in:'#e0b45c',top:'wood',mid:'petals',room:'floor'},
 {n:'Teak',need:0,a:'#b87840',b:'#955a2c',grain:'#5c3214',frame:['#3d2417','#1f110a','#5f4029'],line:'#1f1008',red:'#8c2a1b',in:'#d9a95a',top:'wood',mid:'star',room:'cloth'},
 {n:'Club green',need:0,a:'#5b8459',b:'#416643',grain:'#2c4a2f',frame:['#5a341f','#2f180c','#7e4e32'],line:'#f0e4c2',red:'#c9573f',in:'#e6c26c',top:'cloth',mid:'compass',room:'floor'},
 {n:'Jaipur',need:1,a:'#d88f76',b:'#bd6f59',grain:'#8f4433',frame:['#8f4a3a','#5a261c','#b56a55'],line:'#43170f',red:'#7f1f2b',in:'#f3d6a4',top:'stone',mid:'arches',room:'court'},
 {n:'Rosewood',need:2,a:'#8c4b37',b:'#693024',grain:'#3c150d',frame:['#341611','#190806','#54281f'],line:'#f0d2a0',red:'#d9a441',in:'#f0c878',top:'wood',mid:'lotus',room:'cloth'},
 {n:'Monsoon',need:4,a:'#6e8b97',b:'#506d79',grain:'#33505c',frame:['#4a3a30','#231a14','#6b5747'],line:'#f2f0e2',red:'#b8523c',in:'#e3c98f',top:'stone',mid:'waves',room:'court'},
 {n:'Marble',need:7,a:'#a5ada3',b:'#87918a',grain:'#5d6a64',frame:['#5b2f28','#2d1310','#814a40'],line:'#22302b',red:'#8c3b2e',in:'#d8b25c',top:'marble',mid:'inlay',room:'court'},
 {n:'Midnight',need:10,a:'#3c4a6b',b:'#29344f',grain:'#182038',frame:['#2c2018','#120b07','#4d3a2a'],line:'#e2bd6c',red:'#a8432f',in:'#f0cf84',top:'cloth',mid:'mandala',room:'night'}];
function paintBoard(px,kind){
 const[c,g]=canvas(px),k=px/SPAN,W=BOARDS[kind]||BOARDS[0],r=rng(7+kind),H=px/2,e=EDGE*k,h=37*k;let gr;
 // the frame: four planks, mitred, with an inlaid line and a bright inner lip
 g.save();g.beginPath();g.roundRect(0,0,px,px,2.6*k);g.clip();g.translate(H,H);
 for(let q=0;q<4;q++){g.save();g.rotate(q*Math.PI/2);g.beginPath();g.moveTo(-H,-H);g.lineTo(H,-H);g.lineTo(H-e,-H+e);g.lineTo(-H+e,-H+e);g.closePath();g.clip();
  gr=g.createLinearGradient(0,-H,0,-H+e);const lit=q===0||q===3;gr.addColorStop(0,W.frame[1]);gr.addColorStop(.14,lit?W.frame[2]:W.frame[0]);gr.addColorStop(.6,W.frame[0]);gr.addColorStop(1,W.frame[1]);g.fillStyle=gr;g.fillRect(-H,-H,px,e);
  for(let i=0;i<18;i++){g.globalAlpha=.08+r()*.16;g.strokeStyle=r()<.6?'#120603':W.frame[2];g.lineWidth=.1*k*(.5+r());const y=-H+r()*e;g.beginPath();g.moveTo(-H,y);g.bezierCurveTo(-H*.3,y+(r()-.5)*k,H*.3,y+(r()-.5)*k,H,y+(r()-.5)*.6*k);g.stroke()}
  g.globalAlpha=.8;g.strokeStyle=W.in;g.lineWidth=.13*k;g.beginPath();g.moveTo(-H,-H+e*.42);g.lineTo(H,-H+e*.42);g.stroke();g.globalAlpha=.75;for(let i=-3;i<4;i++){g.save();g.translate(i*10*k,-H+e*.42);g.rotate(Math.PI/4);g.fillStyle=W.in;g.fillRect(-.42*k,-.42*k,.84*k,.84*k);g.restore()}g.restore()}
 g.globalAlpha=1;g.restore();g.translate(H,H);
 // the playing surface
 g.save();g.beginPath();g.rect(-h,-h,2*h,2*h);g.clip();gr=g.createRadialGradient(-h*.2,-h*.3,h*.1,0,0,h*1.45);gr.addColorStop(0,W.a);gr.addColorStop(1,W.b);g.fillStyle=gr;g.fillRect(-h,-h,2*h,2*h);
 if(W.top==='wood'){for(let i=0;i<190;i++){g.globalAlpha=.05+r()*.1;g.strokeStyle=W.grain;g.lineWidth=(.05+r()*.26)*k;const x=(r()*2-1)*h,a=(r()-.5)*8*k,b=(r()-.5)*8*k;g.beginPath();g.moveTo(x,-h);g.bezierCurveTo(x+a,-h*.3,x+b,h*.3,x+a*.4,h);g.stroke()}
  g.globalAlpha=.13;for(let i=0;i<4;i++){const x=(r()*1.6-.8)*h,y=(r()*1.6-.8)*h;for(let q=1;q<8;q++){g.beginPath();g.ellipse(x,y,q*.4*k,q*1.9*k,0,0,7);g.lineWidth=.1*k;g.strokeStyle=W.grain;g.stroke()}}}
 else if(W.top==='cloth'){g.globalAlpha=.1;g.strokeStyle=W.grain;g.lineWidth=.07*k;for(let i=-h;i<h;i+=.42*k){g.beginPath();g.moveTo(i,-h);g.lineTo(i,h);g.moveTo(-h,i);g.lineTo(h,i);g.stroke()}}
 else{for(let i=0;i<900;i++){g.globalAlpha=.03+r()*.09;disc(g,(r()*2-1)*h,(r()*2-1)*h,(.08+r()*.3)*k,r()<.5?W.grain:'#fff8ea')}
  if(W.top==='marble')for(let i=0;i<16;i++){let x=(r()*2-1)*h,y=-h;g.globalAlpha=.1+r()*.16;g.strokeStyle=r()<.6?W.grain:'#f4f1e6';g.lineWidth=(.1+r()*.35)*k;g.beginPath();g.moveTo(x,y);while(y<h){x+=(r()-.42)*9*k;y+=(2+r()*6)*k;g.lineTo(x,y)}g.stroke()}}
 g.globalAlpha=1;const L=W.line,red=W.red;
 // the striker's lines, 47 cm long, on all four sides, and the corner arrows
 for(let i=0;i<4;i++){g.save();g.rotate(i*Math.PI/2);const x=21.9*k,y0=23.81*k,y1=26.99*k,m=25.4*k;g.strokeStyle=L;g.lineWidth=.42*k;g.beginPath();g.moveTo(-x,y1);g.lineTo(x,y1);g.stroke();g.lineWidth=.17*k;g.beginPath();g.moveTo(-x,y0);g.lineTo(x,y0);g.stroke();
  for(const s of[-1,1]){disc(g,s*x,m,1.59*k,kind===undefined?W.a:W.a);ring(g,s*x,m,1.5*k,.18*k,L);disc(g,s*x,m,1.08*k,red+'cc')}
  g.rotate(Math.PI/4);g.strokeStyle=g.fillStyle=L;g.lineWidth=.17*k;g.beginPath();g.moveTo(0,17.5*k);g.lineTo(0,43.4*k);g.stroke();g.beginPath();g.moveTo(0,44.8*k);g.lineTo(-.8*k,42.6*k);g.lineTo(.8*k,42.6*k);g.fill();
  g.beginPath();g.arc(0,20.6*k,3.17*k,Math.PI*.62,Math.PI*2.38);g.stroke();for(const s of[-1,1]){const a=s>0?Math.PI*.38:Math.PI*.62,X=Math.cos(a)*3.17*k,Y=20.6*k+Math.sin(a)*3.17*k;g.beginPath();g.moveTo(X+s*.1*k,Y+.8*k);g.lineTo(X-s*.6*k,Y-.4*k);g.lineTo(X+s*.7*k,Y-.34*k);g.fill()}g.restore()}
 centre(g,k,W);
 // shade from the frame
 for(let i=0;i<4;i++){g.save();g.rotate(i*Math.PI/2);const s=g.createLinearGradient(0,-h,0,-h+2.6*k);s.addColorStop(0,i===0||i===3?'#00000070':'#00000033');s.addColorStop(1,'#0000');g.fillStyle=s;g.fillRect(-h,-h,2*h,2.6*k);g.restore()}
 g.restore();
 // pockets: a brass rim, a dark well and the net
 for(const sx of[-1,1])for(const sy of[-1,1]){const x=sx*34.775*k,y=sy*34.775*k,p=2.225*k;disc(g,x,y,p*1.24,'#0005');disc(g,x,y,p*1.17,W.frame[1]);gr=g.createLinearGradient(x-p,y-p,x+p,y+p);gr.addColorStop(0,'#f3d894');gr.addColorStop(.5,'#a87a34');gr.addColorStop(1,'#5b3c12');ring(g,x,y,p*1.08,.36*k,gr);
  gr=g.createRadialGradient(x+p*.2,y+p*.3,p*.1,x,y,p);gr.addColorStop(0,'#33261d');gr.addColorStop(.75,'#120c08');gr.addColorStop(1,'#000');disc(g,x,y,p,gr);g.save();g.beginPath();g.arc(x,y,p,0,7);g.clip();g.strokeStyle='#e2cfa52e';g.lineWidth=.1*k;for(let i=-5;i<6;i++){g.beginPath();g.moveTo(x+i*.62*k-p,y-p);g.quadraticCurveTo(x+i*.4*k,y+.6*k,x+i*.62*k+p,y+p);g.moveTo(x+i*.62*k+p,y-p);g.quadraticCurveTo(x+i*.4*k,y+.6*k,x+i*.62*k-p,y+p);g.stroke()}
  ring(g,x-.25*k,y-.35*k,p*1.05,.8*k,'#000a');g.restore()}
 g.strokeStyle=W.in+'99';g.lineWidth=.14*k;g.strokeRect(-h-.12*k,-h-.12*k,2*h+.24*k,2*h+.24*k);return c}
function centre(g,k,W){const L=W.line,red=W.red,I=W.in;ring(g,0,0,8.5*k,.36*k,L);ring(g,0,0,7.75*k,.12*k,L);const f=(c,a=1)=>{g.fillStyle=g.strokeStyle=c;g.globalAlpha=a};g.lineWidth=.14*k;
 if(W.mid==='petals')turns(g,8,i=>{f(i%2?red:L,.85);leaf(g,1.8*k,7.3*k,3.4*k)});
 if(W.mid==='star'){f(red,.85);star(g,8,7.3*k,3.2*k);g.fill();f(I,.9);star(g,8,4.4*k,2.3*k);g.fill();f(L);star(g,8,7.3*k,3.2*k);g.stroke()}
 if(W.mid==='compass'){turns(g,8,i=>{const R=(i%2?5:7.3)*k;f(i%2?L:red,.9);g.beginPath();g.moveTo(0,-R);g.lineTo(-1.1*k,-1.6*k);g.lineTo(0,-1.2*k);g.fill();f(i%2?L:I,.8);g.beginPath();g.moveTo(0,-R);g.lineTo(1.1*k,-1.6*k);g.lineTo(0,-1.2*k);g.fill()});g.globalAlpha=1;ring(g,0,0,5.9*k,.1*k,L)}
 if(W.mid==='arches')turns(g,12,i=>{f(i%2?red:L,.85);g.beginPath();g.moveTo(-1.5*k,-4.1*k);g.quadraticCurveTo(-1.7*k,-6*k,0,-7.2*k);g.quadraticCurveTo(1.7*k,-6*k,1.5*k,-4.1*k);g.fill();f(I,.9);disc(g,0,-4.8*k,.42*k,I)});
 if(W.mid==='lotus'){turns(g,12,()=>{f(I,.35);leaf(g,2*k,7.3*k,3*k)});turns(g,8,()=>{f(I,.75);leaf(g,1.6*k,5.4*k,2.8*k)});turns(g,8,()=>{f(L,.9);g.beginPath();g.moveTo(0,-1.8*k);g.lineTo(0,-5*k);g.stroke()})}
 if(W.mid==='waves')for(let q=1;q<5;q++){f(q%2?L:red,.8);g.lineWidth=.3*k;g.beginPath();for(let a=0;a<=240;a++){const t=a/240*2*Math.PI,R=(1.9+q*1.2+.32*Math.sin(t*(6+2*q)))*k;g.lineTo(Math.cos(t)*R,Math.sin(t)*R)}g.stroke()}
 if(W.mid==='inlay'){turns(g,6,()=>{f(red,.8);leaf(g,2*k,6*k,2.8*k);f(L,.75);g.save();g.rotate(Math.PI/6);leaf(g,2.6*k,7.2*k,1.4*k);disc(g,0,-5.4*k,.5*k,I);g.restore()})}
 if(W.mid==='mandala'){turns(g,16,i=>{f(I,i%2?.8:.45);leaf(g,4*k,7.4*k,1.6*k)});turns(g,8,()=>{f(red,.9);leaf(g,1.7*k,4.4*k,2.2*k)});turns(g,24,()=>{disc(g,0,-4.2*k,.16*k,I)})}
 g.globalAlpha=1;disc(g,0,0,1.6*k,red);ring(g,0,0,1.6*k,.2*k,L)}

// Coins. Light ones carry a dark rim and dark ones a pale rim, so both stand clear of every board.
const COINS=[
 {n:'Classic',need:0,w:['#fffdf5','#efe6d0','#3a2a1c','#c9b48a'],b:['#4b3d35','#1c1512','#f0e0bd','#7d6a5b'],cut:'rings'},
 {n:'Polished',need:0,w:['#ffffff','#dfe3e2','#28323a','#9fb0b6'],b:['#3d4450','#12151b','#dfe6ea','#667184'],cut:'dome'},
 {n:'Lotus',need:1,w:['#fff8ec','#f2dcc4','#6b2f22','#c9745a'],b:['#5a2b22','#24100c','#f4cfa6','#b56a45'],cut:'petals'},
 {n:'Mint',need:3,w:['#f7f8f6','#c9d0cf','#333c3e','#87979a'],b:['#59534a','#221f1a','#e6c98a','#a88c55'],cut:'star'},
 {n:'Kolam',need:6,w:['#fffaf0','#f0e4cb','#31404f','#5d7d94'],b:['#33485c','#131d28','#f3e6c6','#a9c0cc'],cut:'knot'},
 {n:'Royal',need:12,w:['#fff6da','#f0d692','#5a3a0c','#b1812a'],b:['#4a2240','#1c0b18','#f0c872','#c08a4a'],cut:'crown'}];
const QUEEN=['#ff5a5f','#c4152f','#ffe7a8','#ffb1a0'];
function body(g,r,K){ // the side of the disc, its rim and its face
 disc(g,0,r*.13,r*.985,'#0a0503');disc(g,0,r*.1,r*.97,K[1]);disc(g,0,r*.1,r*.97,'#0006');disc(g,0,0,r*.985,K[2]);const gr=g.createRadialGradient(-r*.32,-r*.4,r*.05,0,0,r*.95);gr.addColorStop(0,K[0]);gr.addColorStop(1,K[1]);disc(g,0,0,r*.86,gr)}
function shine(g,r,a){g.beginPath();g.arc(0,0,r*.74,Math.PI*1.08,Math.PI*1.6);g.lineWidth=r*.1;g.strokeStyle=a;g.lineCap='round';g.stroke()}
function paintCoin(px,kind,style=0){const[c,g]=canvas(px),r=px/2/PAD,S=COINS[style]||COINS[0],K=kind==='q'?QUEEN:S[kind];g.translate(px/2,px/2);body(g,r,K);const p=K[3];g.fillStyle=g.strokeStyle=p;g.lineWidth=r*.07;
 if(kind==='q'){turns(g,6,()=>{g.fillStyle='#ffe7a8';leaf(g,r*.16,r*.6,r*.3)});disc(g,0,0,r*.15,'#ffe7a8')}
 else if(S.cut==='rings'){ring(g,0,0,r*.62,r*.07,p);ring(g,0,0,r*.36,r*.07,p);disc(g,0,0,r*.12,p)}
 else if(S.cut==='dome'){const q=g.createRadialGradient(-r*.2,-r*.25,0,0,0,r*.6);q.addColorStop(0,'#ffffff90');q.addColorStop(1,p+'55');disc(g,0,0,r*.58,q);ring(g,0,0,r*.6,r*.05,p)}
 else if(S.cut==='petals')turns(g,8,()=>leaf(g,r*.12,r*.66,r*.22));
 else if(S.cut==='star'){star(g,6,r*.62,r*.3);g.fill();ring(g,0,0,r*.72,r*.05,p)}
 else if(S.cut==='knot'){g.lineWidth=r*.08;turns(g,4,()=>{g.beginPath();g.ellipse(0,-r*.3,r*.2,r*.32,0,0,7);g.stroke()});disc(g,0,0,r*.08,p)}
 else{turns(g,5,()=>{g.beginPath();g.moveTo(-r*.2,-r*.24);g.lineTo(0,-r*.68);g.lineTo(r*.2,-r*.24);g.fill()});disc(g,0,0,r*.2,K[0]);ring(g,0,0,r*.2,r*.06,p)}
 shine(g,r,kind==='b'?'#ffffff4d':'#ffffffb8');return c}

// Strikers: name, how it is won, face, edge, pattern colour, pattern, force and aim (of 10), boards won that open it
const STRIKERS=[['Ivory','Yours from the start','#fbf4e2','#cdb98c','#b5462f','rings',4,4],['Rosewood','Cover the queen','#8c4a34','#4d2115','#f0cf9a','rings',5,4],['Marigold','Beat the computer on Easy','#f0a92e','#b36c0c','#7d2413','petals',4,6],['Neem','Beat the computer on Good','#6f9455','#3a5628','#f4ecd0','leaves',6,6],['Peacock','Beat the computer on Master','#1f6a63','#0d3a38','#e8b93e','eyes',8,8],['Brass','Pocket three coins in one stroke','#d9b25a','#8a6620','#5b3c0c','spokes',8,4],['Chilli','Win a board without a foul','#c43a25','#751a0e','#ffe3b8','spokes',7,5],['Slate','Win a game to 25 points','#565b60','#2b2f33','#e9dcc0','star',7,8],['Rangoli','Win an online match','#b8417a','#6b1f45','#ffe9a8','petals',7,7],['Crown','Win five online matches','#3a2a22','#140c08','#f0bc45','crown',10,10],
 ['Kite','Win 3 boards','#e9e2cf','#8c6f4b','#2f6f86','kite',4,8,3],['Conch','Win 5 boards','#f3dcc8','#b07c61','#8a4633','spiral',6,7,5],['Drum','Win 8 boards','#a4582f','#5c2a12','#f6e2b6','drum',9,5,8],['Moonstone','Win 12 boards','#dfe5e6','#8797a0','#42586b','moon',6,10,12],['Tiger','Win 18 boards','#e08a2c','#8a4410','#2a150a','stripes',10,7,18],['Sun','Win 25 boards','#f6c548','#b3761a','#a8321c','sun',9,10,25]];
function paintStriker(px,i){const[c,g]=canvas(px),r=px/2/PAD,[,,a,b,p,kind]=STRIKERS[i]||STRIKERS[0];g.translate(px/2,px/2);body(g,r,[a,b,b,p]);disc(g,0,0,r*.9,a);const gr=g.createRadialGradient(-r*.3,-r*.35,r*.1,0,0,r*.92);gr.addColorStop(0,'#ffffff40');gr.addColorStop(.5,'#fff0');gr.addColorStop(1,b+'b0');ring(g,0,0,r*.78,r*.05,p);g.fillStyle=g.strokeStyle=p;g.lineWidth=r*.05;const T=(n,f)=>turns(g,n,f);
 if(kind==='rings'){ring(g,0,0,r*.5,r*.05,p);disc(g,0,0,r*.16,p)}
 if(kind==='petals'){T(8,()=>leaf(g,.16*r,.68*r,.24*r));disc(g,0,0,r*.13,a);disc(g,0,0,r*.08,p)}
 if(kind==='leaves')T(5,()=>{leaf(g,.1*r,.66*r,.3*r);g.beginPath();g.moveTo(0,-.12*r);g.lineTo(0,-.6*r);g.strokeStyle=b;g.lineWidth=r*.03;g.stroke()});
 if(kind==='eyes')T(6,()=>{g.beginPath();g.ellipse(0,-.46*r,.15*r,.2*r,0,0,7);g.fill();disc(g,0,-.43*r,r*.08,'#123c6b');disc(g,0,-.41*r,r*.035,'#0a1520')});
 if(kind==='spokes'){T(12,()=>{g.beginPath();g.moveTo(0,-.26*r);g.lineTo(0,-.66*r);g.stroke()});ring(g,0,0,r*.24,r*.06,p)}
 if(kind==='star'){star(g,8,.66*r,.3*r);g.lineWidth=r*.06;g.stroke();disc(g,0,0,r*.12,p)}
 if(kind==='crown'){g.beginPath();g.moveTo(-.46*r,.3*r);g.lineTo(-.52*r,-.24*r);g.lineTo(-.24*r,.02*r);g.lineTo(0,-.42*r);g.lineTo(.24*r,.02*r);g.lineTo(.52*r,-.24*r);g.lineTo(.46*r,.3*r);g.closePath();g.fill();for(const q of[[-.52,-.28],[0,-.47],[.52,-.28]])disc(g,q[0]*r,q[1]*r,r*.07,p)}
 if(kind==='kite'){g.beginPath();g.moveTo(0,-.62*r);g.lineTo(.42*r,-.08*r);g.lineTo(0,.42*r);g.lineTo(-.42*r,-.08*r);g.closePath();g.fill();g.strokeStyle=a;g.beginPath();g.moveTo(0,-.62*r);g.lineTo(0,.42*r);g.moveTo(-.42*r,-.08*r);g.quadraticCurveTo(0,-.3*r,.42*r,-.08*r);g.stroke();g.strokeStyle=p;g.beginPath();g.moveTo(0,.42*r);g.quadraticCurveTo(.2*r,.54*r,0,.68*r);g.stroke()}
 if(kind==='spiral'){g.lineWidth=r*.08;g.beginPath();for(let t=0;t<17;t+=.1)g.lineTo(Math.cos(t)*t/17*.64*r,Math.sin(t)*t/17*.64*r);g.stroke()}
 if(kind==='drum'){disc(g,0,0,r*.62,p);disc(g,0,0,r*.34,'#1d120c');ring(g,0,0,r*.24,r*.03,'#5a4638');T(16,()=>{g.fillStyle=p;g.fillRect(-.02*r,-.8*r,.04*r,.18*r)})}
 if(kind==='moon'){disc(g,0,0,r*.56,p);disc(g,r*.2,-r*.1,r*.46,a);disc(g,r*.3,-r*.06,r*.07,p)}
 if(kind==='stripes')T(7,()=>{g.beginPath();g.moveTo(-.12*r,-.72*r);g.quadraticCurveTo(.16*r,-.5*r,0,-.2*r);g.quadraticCurveTo(-.02*r,-.5*r,-.12*r,-.72*r);g.fill()});
 if(kind==='sun'){star(g,14,.7*r,.42*r);g.fill();disc(g,0,0,r*.34,a);disc(g,0,0,r*.24,p)}
 disc(g,0,0,r*.9,gr);shine(g,r,'#ffffff9c');return c}

// The room: what the board lies on, with a lamp above it. w and h in pixels.
function paintRoom(w,h,kind){const[c,g]=canvas(w,h),W=BOARDS[kind]||BOARDS[0],r=rng(31+kind),R=W.room;
 if(R==='floor'){g.fillStyle='#4a2a18';g.fillRect(0,0,w,h);const pw=w/5.5;for(let i=0;i<6;i++){let y=-r()*h*.4;while(y<h){const l=h*(.25+r()*.3);g.fillStyle=['#55321d','#4b2b19','#5e3922','#442614'][r()*4|0];g.fillRect(i*pw,y,pw-1.5,l-1.5);for(let q=0;q<9;q++){g.globalAlpha=.12;g.strokeStyle='#1c0c05';g.lineWidth=1;const x=i*pw+r()*pw;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*6,y+l);g.stroke()}g.globalAlpha=1;y+=l}}}
 if(R==='cloth'){g.fillStyle='#5f1f1d';g.fillRect(0,0,w,h);const s=w/6;for(let y=0;y<h+s;y+=s)for(let x=(y/s%2)*s/2;x<w+s;x+=s){g.save();g.translate(x,y);g.globalAlpha=.55;turns(g,8,()=>{g.fillStyle='#b98a45';leaf(g,s*.05,s*.24,s*.09)});disc(g,0,0,s*.05,'#5f1f1d');g.globalAlpha=.4;g.rotate(Math.PI/4);g.strokeStyle='#d8b06a';g.lineWidth=1.2;g.strokeRect(-s*.32,-s*.32,s*.64,s*.64);g.restore()}g.globalAlpha=.1;g.strokeStyle='#000';for(let y=0;y<h;y+=3){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke()}g.globalAlpha=1}
 if(R==='court'){g.fillStyle='#3d3128';g.fillRect(0,0,w,h);const s=w/4;for(let y=0,n=0;y<h;y+=s,n++)for(let x=-(n%2)*s/2;x<w;x+=s){g.fillStyle=['#8c7460','#81695a','#947b66','#7a6454'][r()*4|0];g.fillRect(x+1.5,y+1.5,s-3,s-3);for(let q=0;q<30;q++){g.globalAlpha=.08;disc(g,x+r()*s,y+r()*s,1+r()*3,r()<.5?'#2a1c12':'#e8d3b5')}g.globalAlpha=1}}
 if(R==='night'){const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'#141a2c');q.addColorStop(1,'#241a1c');g.fillStyle=q;g.fillRect(0,0,w,h);for(let i=0;i<42;i++){const x=r()*w,y=r()*h,s=w*(.02+r()*.07),a=['#e6a64a','#d97b3c','#f0cf8a','#8c5a7a'][r()*4|0],b=g.createRadialGradient(x,y,0,x,y,s);b.addColorStop(0,a+'70');b.addColorStop(.75,a+'38');b.addColorStop(1,a+'00');disc(g,x,y,s,b)}}
 const l=g.createRadialGradient(w/2,h*.45,w*.15,w/2,h*.45,Math.max(w,h)*.68);l.addColorStop(0,'#ffd99a38');l.addColorStop(.45,'#0000');l.addColorStop(1,'#060302d8');g.fillStyle=l;g.fillRect(0,0,w,h);return c}
return{EDGE,SPAN,PAD,BOARDS,COINS,STRIKERS,disc,ring,rng,paintBoard,paintCoin,paintStriker,paintRoom}})();
