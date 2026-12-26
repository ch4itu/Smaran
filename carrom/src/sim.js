// Carrom physics and rules in whole numbers: the twin of programs/carrom/src/physics.rs. The rollup program decides every
// online stroke with the Rust version; this one animates it and runs the games against the computer or on one phone.
// They must stay equal to the last bit (programs/carrom/check/twin.mjs). Plain numbers only: everything stays under 2^53.
const Carrom=(()=>{'use strict';
const N=20,CM=65536,HALF=37*CM,RC=104202,RS=135332,PR=145818,PC=HALF-PR,PR2=PR*PR,STEP=65536,DEC=319,LINE_Y=1664614,LINE_X=22*CM,S_MIN=262144,S_MAX=3495253,FORWARD=1428,PARK=1000*CM;
const fl=(a,b)=>Math.floor(a/b),Q=16384,sd=(a,b)=>{const r=Math.trunc(a/b);return r===0?0:r};
const isq=(n,r)=>{if(!r)return 0;for(;;){const q=fl(r+fl(n,r),2);if(q>=r)return r;r=q}};
const D=2*RC+2,H=180485,E=D+D/2;
const P=[[0,0],[D,0],[-D,0],[D/2,H],[-D/2,H],[D/2,-H],[-D/2,-H],[2*D,0],[-2*D,0],[D,2*H],[-D,2*H],[D,-2*H],[-D,-2*H],[0,2*H],[0,-2*H],[E,H],[-E,H],[E,-H],[-E,-H]];
const bits=(...a)=>a.reduce((m,i)=>m|1<<i,0),WHITE=bits(2,5,7,8,9,10,11,12,13),BLACK=bits(3,4,6,14,15,16,17,18,19);
const count=m=>{let n=0;for(;m;m&=m-1)n++;return n};
const R={FOUL:1,COVERED:2,QUEEN_BACK:4,AGAIN:8,PENDING:16,PAID:32,EARLY:64,TIMEOUT:128};
class Sim{
 constructor(){for(const k of['x','y','s','ux','uy'])this[k]=Array(N).fill(0);this.steps=this.hits=0;this.alive=(1<<N)-2;P.forEach((p,i)=>{this.x[i+1]=p[0];this.y[i+1]=p[1]});this.x[0]=PARK;this.ev=null}
 copy(){const m=Object.create(Sim.prototype);for(const k of['x','y','s','ux','uy'])m[k]=this[k].slice();m.alive=this.alive;m.steps=this.steps;m.hits=this.hits;m.ev=null;return m}
 clear(x,y,sum){for(let i=1;i<N;i++)if(this.alive>>i&1){const a=this.x[i]-x,b=this.y[i]-y;if(a*a+b*b<sum*sum)return false}return true}
 check(seat,x,ux,uy,s){const f=seat?-uy:uy;if(Math.abs(ux)>16400||Math.abs(uy)>16400||Math.abs(x)>LINE_X||s<S_MIN||s>S_MAX||f<FORWARD||Math.abs(ux*ux+uy*uy-Q*Q)>40000)return 1;return this.clear(x,seat?LINE_Y:-LINE_Y,RS+RC)?0:2}
 strike(seat,x,ux,uy,s){this.alive|=1;this.x[0]=x;this.y[0]=seat?LINE_Y:-LINE_Y;this.ux[0]=ux;this.uy[0]=uy;this.s[0]=s;this.steps=this.hits=0}
 putBack(i){let x=0,y=0;find:for(let m=2;m<8;m++)for(const p of P){const a=fl(p[0]*m,2),b=fl(p[1]*m,2);if(this.clear(a,b,2*RC)){x=a;y=b;break find}}this.x[i]=x;this.y[i]=y;this.s[i]=0;this.alive|=1<<i}
 hash(){let h=2166136261;const f=v=>{h=Math.imul(h^v,16777619)};for(let i=0;i<N;i++){f(this.x[i]);f(this.y[i])}f(this.alive);return h>>>0}
 setv(i,vx,vy){const s=isq((vx*vx+vy*vy),Math.abs(vx)+Math.abs(vy));this.s[i]=s;if(s>0){this.ux[i]=sd(vx*Q,s);this.uy[i]=sd(vy*Q,s)}}
 collide(i,j,dx,dy,sum,d2){const {x,y,s,ux,uy}=this,d=isq(d2,sum);if(!d)return;
  const ax=fl(ux[i]*s[i],Q),ay=fl(uy[i]*s[i],Q),bx=fl(ux[j]*s[j],Q),by=fl(uy[j]*s[j],Q),wx=ax-bx,wy=ay-by,w=isq((wx*wx+wy*wy),Math.abs(wx)+Math.abs(wy));
  let nx=0,ny=0,hit=false;
  if(w>0){const hx=sd(wx*Q,w),hy=sd(wy*Q,w),p=fl((dx*hx+dy*hy),Q);if(p>0){const cx=dx-fl(p*hx,Q),cy=dy-fl(p*hy,Q),r2=sum*sum-cx*cx-cy*cy;
   if(r2>0){const l=isq(r2,sum);nx=sd((cx+fl(l*hx,Q))*Q,sum);ny=sd((cy+fl(l*hy,Q))*Q,sum);hit=true}}}
  if(!hit){nx=sd(dx*Q,d);ny=sd(dy*Q,d)}
  const h=fl(sum-d+1,2),px=fl(nx*h,Q),py=fl(ny*h,Q);x[i]-=px;y[i]-=py;x[j]+=px;y[j]+=py;if(!hit)return;
  const vn=fl((wx*nx+wy*ny),Q);if(vn<=0)return;this.hits++;if(this.ev)this.ev.push(['hit',i,j,vn]);
  const ki=i?3891:2088,kj=i?3891:5694,a=fl(vn*ki,4096),b=fl(vn*kj,4096);
  this.setv(i,ax-fl(a*nx,Q),ay-fl(a*ny,Q));this.setv(j,bx+fl(b*nx,Q),by+fl(b*ny,Q))}
 run(max=1e9,on){const {x:X,y:Y,s:S,ux,uy}=this;for(;;){let vm=0;for(let i=0;i<N;i++)if(S[i]>vm)vm=S[i];if(!vm)return true;if(!max--)return false;this.steps++;
  let dt=32;while(dt>1&&vm*dt>STEP*256)dt/=2;const dv=DEC*dt;
  for(let i=0;i<N;i++){const s=S[i];if(!s)continue;let x=X[i]+fl((ux[i]*s*dt),4194304),y=Y[i]+fl((uy[i]*s*dt),4194304);S[i]=s>dv?s-dv:0;
   const lim=HALF-(i?RC:RS),ax=Math.abs(x),ay=Math.abs(y);
   if(ax>30*CM&&ay>30*CM&&(ax-PC)**2+(ay-PC)**2<PR2){this.alive&=~(1<<i);if(this.ev)this.ev.push(['pot',i,(x>0?1:0)|(y>0?2:0),s]);S[i]=0;X[i]=PARK+100*CM*i;Y[i]=0;continue}
   if(ax>lim||ay>lim){let vx=fl(ux[i]*S[i],Q),vy=fl(uy[i]*S[i],Q);const o=2*lim-ax,p=2*lim-ay;
    if(ax>lim){if(x>0){x=o;if(vx>0)vx=-fl(vx*3,4)}else{x=-o;if(vx<0)vx=fl(-vx*3,4)}}
    if(ay>lim){if(y>0){y=p;if(vy>0)vy=-fl(vy*3,4)}else{y=-p;if(vy<0)vy=fl(-vy*3,4)}}
    if(this.ev)this.ev.push(['wall',i,0,S[i]]);this.setv(i,vx,vy)}
   X[i]=x;Y[i]=y}
  this.pairs();if(on)on(dt,this)}}
 pairs(){const {x,y,s}=this;for(let i=0;i<N-1;i++){const m=i?2*RC:RS+RC;for(let j=i+1;j<N;j++)if(s[i]||s[j]){const dx=x[j]-x[i];if(dx<=m&&dx>=-m){const dy=y[j]-y[i];if(dy<=m&&dy>=-m){const d2=dx*dx+dy*dy;if(d2<=m*m)this.collide(i,j,dx,dy,m,d2)}}}}}
}
// after a stroke by st.seat rests; st = {queen, owed, white, seat} is updated
function rules(m,before,st){const hash=m.hash(),potted=(before|1)&~m.alive,p=st.seat;m.alive&=~1;m.x[0]=PARK;m.y[0]=0;m.s[0]=0;
 const mine=st.white?WHITE:BLACK,theirs=st.white?BLACK:WHITE,own=potted&mine,q=!!(potted&2),foul=!!(potted&1),pending=st.queen===2+p,qb=()=>{m.putBack(1);st.queen=255;r|=R.QUEEN_BACK};
 const one=mask=>{for(let i=2;i<N;i++)if(mask>>i&1&&!(m.alive>>i&1)){m.putBack(i);return true}return false};let r=0;
 if(foul){r|=R.FOUL;for(let i=2;i<N;i++)if(own>>i&1)m.putBack(i);if(st.owed<9)st.owed++;if(q||pending)qb()}
 else if(own){r|=R.AGAIN;if(q||pending){st.queen=p;r|=R.COVERED}}
 else if(q){st.queen=2+p;r|=R.AGAIN|R.PENDING}
 else if(pending)qb();
 while(st.owed>0&&one(mine)){st.owed--;r|=R.PAID}
 let winner=255;const covered=st.queen<2,early=mask=>{one(mask);r=(r|R.EARLY)&~R.AGAIN;if(st.queen===2+p)qb()};
 if(!(m.alive&mine)){if(covered)winner=p;else early(mine)}
 if(winner===255&&!(m.alive&theirs)){if(covered)winner=1-p;else early(theirs)}
 return{potted,result:r,winner,hash}}
return{N,CM,HALF,RC,RS,PR,PC,LINE_Y,LINE_X,S_MIN,S_MAX,FORWARD,PARK,DEC,WHITE,BLACK,R,Sim,rules,count}})();
if(typeof module!=='undefined')module.exports=Carrom;
