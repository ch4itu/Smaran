/* The other games on the same board, for the computer and for two players on one phone. Classic is sim.js's rules(),
   which the Solana program also has; these two are played only in the page. Each takes the board after a stroke by
   st.seat, puts back what must return, updates st and says what happened, in the same shape as rules(). */
const Games=(()=>{'use strict';
const C=Carrom,{WHITE,BLACK,R,N}=C,TARGET=160,FINE=10,ALL=WHITE|BLACK;
const worth=mask=>10*C.count(mask&BLACK)+20*C.count(mask&WHITE)+(mask&2?50:0);
// Points: any coin counts for whoever pockets it. Black 10, white 20, queen 50 once covered by any coin. First to 160.
function points(m,before,st){const p=st.seat,potted=(before|1)&~m.alive,coins=potted&ALL,q=!!(potted&2),foul=!!(potted&1),pending=st.queen===2+p;let r=0;m.alive&=~1;m.x[0]=C.PARK;m.y[0]=0;m.s[0]=0;
 const back=()=>{m.putBack(1);st.queen=255;r|=R.QUEEN_BACK},take=()=>{st.queen=p;st.pts[p]+=50;st.got[p]|=2;r|=R.COVERED|R.AGAIN};
 if(foul){r|=R.FOUL;for(let i=2;i<N;i++)if(coins>>i&1)m.putBack(i);if(q||pending)back();st.pts[p]=Math.max(0,st.pts[p]-FINE)}
 else{if(coins){st.pts[p]+=worth(coins);st.got[p]|=coins;r|=R.AGAIN}
  if(q||pending){if(coins||!(m.alive&ALL))take();else if(q){st.queen=2+p;r|=R.AGAIN|R.PENDING}else back()}}
 let winner=255;if(st.pts[p]>=TARGET)winner=p;else if(!m.alive)winner=st.pts[0]===st.pts[1]?(st.queen<2?st.queen:p):st.pts[0]>st.pts[1]?0:1;return{potted,result:r,winner}}
// Disc pool: classic without the queen. rules() is told she is covered, so the last coin may go at once.
const disc=(m,before,st)=>{st.queen=0;return C.rules(m,before,st)};
return{TARGET,FINE,ALL,worth,NAME:{classic:'Classic',points:'Points game',disc:'Disc pool'},
 play:(rule,m,before,st)=>rule==='points'?points(m,before,st):rule==='disc'?disc(m,before,st):C.rules(m,before,st),
 set(rule,m){if(rule==='disc'){m.alive&=~2;m.x[1]=C.PARK+100*C.CM;m.y[1]=0}}}})();
