// NANDANA LOOK START
/**
 * How Nandana looks. Everything visible in the garden quarter is made here, and nothing else happens here.
 *
 * nandanaLook(THREE, LAYOUT) gives { group, setState(plots), frame(seconds) }.
 *   group            a THREE.Group around (0, 0, 0). Put everything into it, once
 *   setState(plots)  called when something has changed, about every ten seconds. plots has 21 entries:
 *                    null, or { name, mine, lamps, beds } with nine beds: null, or { crop, grown, wet, ripe }
 *                    crop: 0 marigold, 1 tomato, 2 chilli, 3 brinjal, 4 pumpkin.  grown: 0 (just sown) to 1.  wet: the soil has water
 *   frame(seconds)   called before each picture, for small movements such as leaves in the wind. Keep it light
 * North is -z: people arrive there, through the gate. South, +z, is the sea and the sunset. One unit is 1.5 metres, a person is 1.23 units tall.
 */
function nandanaLook(THREE, LAYOUT) {
  // Nandana | Sunward's kitchen garden. Angles around Y start at +X towards +Z.
  const group = new THREE.Group(), T = THREE, {cos:C,sin:S,PI} = Math, TAU=2*PI;
  const G=LAYOUT.ground, [gx,gz]=LAYOUT.gate, [wx,wz]=LAYOUT.well, [kx,kz]=LAYOUT.kitchen;
  const wood=0x704734, teak=0x512e23, dark=0x372125, sienna=0xa74e31, red=0xb64a29,
    sandstone=0xd7a477, cream=0xf6e7ce, clay=0xd77b45, gold=0xe6aa56, brass=0xb57732,
    yellow=0xffda91, ink=0x283f42, pink=0xdb5468, olive=0x70933e, jade=0x306448;
  let seed=8673;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const choose=arr=>arr[Math.floor(random()*arr.length)];
  const lampLit=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const matte=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const stonework=[], fire=[], table=new Map();
  let part=stonework;
  function colour(c) {
    if(!table.has(c)) table.set(c,new T.Color(c));
    return table.get(c);
  }
  function tri(a,b,c,col,f=1){
    const t=colour(col);
    part.push(...a,...b,...c,t.r*f,t.g*f,t.b*f)
  }
  function quad(a,b,c,d,col,f=1){tri(a,b,c,col,f);tri(a,c,d,col,f)}
  function geometry(data){
    const verts=new Float32Array(data.length*.75), cols=new Float32Array(verts.length);
    for(let i=0,j=0;i<data.length;i+=12,j+=9){
      for(let k=0;k<9;k++){verts[j+k]=data[i+k];cols[j+k]=data[i+9+k%3]}
    }
    let g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(verts,3));
    g.setAttribute('color',new T.BufferAttribute(cols,3));
    g.computeVertexNormals();
    return g
  }
  function design(fn){const prev=part;part=[];fn();const g=geometry(part);part=prev;return g}
  function lit(fn){const prev=part;part=fire;fn();part=prev}
  function rect(x,y,z,w,d,c,a=0){
    const u=C(a)*w*.5,v=S(a)*w*.5,r=-S(a)*d*.5,s=C(a)*d*.5;
    quad([x-u-r,y,z-v-s],[x-u+r,y,z-v+s],[x+u+r,y,z+v+s],[x+u-r,y,z+v-s],c)
  }
  function box(x,y,z,w,h,d,col,topOnly=false){
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,n=z-d/2,s=z+d/2;
    const A=[l,t,n],B=[r,t,n],D=[l,t,s],E=[r,t,s],F=[l,b,n],H=[r,b,n],I=[l,b,s],J=[r,b,s];
    quad(A,D,E,B,col);
    quad(A,B,H,F,col,.87);quad(E,D,I,J,col,.87);quad(D,A,F,I,col,.78);quad(B,E,J,H,col,.78);
    if(!topOnly)quad(F,H,J,I,col,.62)
  }
  // Stacked rings for pottery, turned brass and faceted organic silhouettes.
  function ring(x,y,z,r,n,a=0,ratio=1){
    return Array.from({length:n},(_,i)=>[x+r*C(a+i*TAU/n),y,z+r*ratio*S(a+i*TAU/n)])
  }
  function join(A,B,c,f=1){
    for(let i=0;i<Math.max(A.length,B.length);i++){
      const j=(i+1)%Math.max(A.length,B.length);
      if(A.length===1)tri(A[0],B[i],B[j],c,f);
      else if(B.length===1)tri(A[i],B[0],A[j],c,f);
      else quad(A[i],B[i],B[j],A[j],c,f)
    }
  }
  function turn(x,y,z,n,profile,a=0,ratio=1){
    let prev;
    for(const [h,r,col,offset=0] of profile){
      const row=r?ring(x+offset,y+h,z,r,n,a,ratio):[[x+offset,y+h,z]];
      if(prev)join(prev,row,col);
      prev=row
    }
  }
  function bead(x,y,z,r,h,d,col,n=6){
    turn(x,y,z,n,[[-h,0],[0,r,col],[h,0,col]],0,d/r)
  }
  // Open-ended rods. Ends meet other elements.
  function rod(a,b,r,col,n=4,tip=r){
    const vec=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
    const u=new T.Vector3().crossVectors(vec,Math.abs(vec.y)>.97?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize();
    const v=new T.Vector3().crossVectors(u,vec);
    const circles=[a,b].map((p,k)=>Array.from({length:n},(_,j)=>{
      let t=(j+.5)*TAU/n,l=(k?tip:r);
      return [p[0]+l*(u.x*C(t)+v.x*S(t)),p[1]+l*(u.y*C(t)+v.y*S(t)),p[2]+l*(u.z*C(t)+v.z*S(t))]
    }));
    join(...circles,col)
  }
  // A folded leaf, single pointed or lobed. Each pair of facets has its own vein.
  function leaf(x,y,z,a,l,h,w,c,fold=.05,broad=false){
    const u=C(a),v=S(a);
    const at=(q,r,b)=>[x+q*l*u-r*w*v,y+q*h+b,z+q*l*v+r*w*u];
    const A=[x,y,z],P=at(.46,0,fold),B=at(1,0,0);
    for(const s of [-1,1]){
      const E=at(.40,s,fold*.44),k=s===1?1:.78;
      tri(A,E,P,c,k);
      if(broad){
        const F=at(.75,s*.69,fold*.29);
        tri(P,E,F,c,k);tri(P,F,B,c,k*.91)
      }else tri(P,E,B,c,k)
    }
  }
  // A marigold: a ball of petals in three frilled rows, each tucked into the one below
  function pompom(x,y,z,r,c){
    for(let m=0;m<3;m++){
      const n=8-m*2,o=r*[.55,.42,.16][m],e=r*[1.08,.86,.55][m],up=y+r*[.12,.5,.82][m],low=y+r*[-.1,.18,.45][m];
      for(let i=0;i<n;i++){const t=(i+m*.5)*TAU/n,w=PI/n*1.15;quad([x+o*C(t-w*.6),low,z+o*S(t-w*.6)],[x+e*C(t-w),up,z+e*S(t-w)],[x+e*C(t+w),up,z+e*S(t+w)],[x+o*C(t+w*.6),low,z+o*S(t+w*.6)],c[i%2?m:(m+1)%3])}
    }
    turn(x,y+r*.55,z,5,[[0,r*.34,c[2]],[r*.36,0,c[2]]])
  }
  function disc(x,y,z,r,c,n=12){
    join([[x,y,z]],ring(x,y,z,r,n),c)
  }
  function lotus(x,y,z,r,c,n=8){
    for(let j=0;j<n;j++){
      let a=TAU*j/n;
      const p=(f,t)=>[x+r*f*C(t),y,z+r*f*S(t)];
      quad(p(.12,a),p(.52,a-2.2/n),p(1,a),p(.52,a+2.2/n),c)
    }
  }
  function jewel(x,y,z,w,h,col){
    quad([x-w,y,z],[x,y+h,z],[x+w,y,z],[x,y-h,z],col)
  }
  function rosette(x,y,z,r,c,n=12){
    for(let j=0;j<n;j++){
      let a=TAU*j/n;
      const p=(f,t)=>[x+r*f*C(t),y+r*f*S(t),z];
      quad(p(.18,a),p(.57,a-2.4/n),p(1,a),p(.57,a+2.4/n),c)
    }
  }
  function lamp(x,y,z,s=1){
    turn(x,y,z,8,[[0,0],[.05*s,.16*s,brass],[.088*s,.18*s,gold],[.13*s,.104*s,teak],[.42*s,.104*s,gold],[.45*s,.18*s,teak],[.51*s,.18*s,brass],[.61*s,.035*s,gold],[.71*s,0,brass]]);
    lit(()=>turn(x,y,z,8,[[.128*s,.117*s],[.418*s,.117*s,0xffca73]]));
    for(let j=0;j<4;j++){
      let a=j*PI/2+.785;
      box(x+.118*s*C(a),y+.27*s,z+.118*s*S(a),.018*s,.31*s,.018*s,teak)
    }
  }

  // Laterite plinths, hand-set paving and rice-flour flowers inlaid flush with the walks.
  const {west:W,east:E,north:N,south:D}=G, mw=(W+E)/2,md=(N+D)/2;
  const plots=Array.from({length:21},(_,i)=>LAYOUT.plotAt(i));
  const paving=[0xe6bc8f,0xe3b687,0xdba979,0xe1b481,0xf0c99a];
  box(mw,.001,md,E-W,.04,D-N,0xba8256,true);
  const xs=[W+.92],zs=[N+.86];
  for(let j=0;j<6;j++)xs.push((plots[j][0]+plots[j+1][0])/2);
  for(let j=0;j<2;j++)zs.push((plots[j*7][1]+plots[(j+1)*7][1])/2);
  xs.push(E-.92);zs.push(D-.98);
  function path(x,z,len,axis){
    let m=Math.round(len/.79),l=len/m;
    for(let i=0;i<m;i++){
      let t=-len/2+(i+.5)*l;
      rect(x+(axis?0:t),.024+axis*.001,z+(axis?t:0),axis?1.34:l-.02,axis?l-.02:1.34,choose(paving));
      for(let s of [-1,1])rect(x+(axis?s*.697:t),.026,z+(axis?t:s*.697),axis ? 0.055:l-.024,axis?l-.024:.055,sienna)
    }
  }
  for(let x of xs)path(x,md,D-N,1);
  for(let z of zs)path(mw,z,E-W,0);
  for(let x of xs)for(let z of zs){
    rect(x,.027,z,1.423,1.423,sandstone);
    rect(x,.028,z,.913,.913,sienna,PI/4);
    rect(x,.029,z,.815,.815,0xcb7047,PI/4);
    lotus(x,.03,z,.412,cream);
    disc(x,.031,z,.092,gold,8)
  }
  const entryLen=3.96;
  box(gx,.002,gz-entryLen/2,2.58,.046,entryLen,0xc58e64,true);
  for(let i=0;i<6;i++)for(let j of [-1,1])rect(gx+j*.635,.027,gz-(i+.5)*entryLen/6,1.25,entryLen/6-.019,choose(paving));
  for(let d of [-1,1])for(let s of [-1,1])
    rect(gx+s*(1.14+d*.045),.03,gz-entryLen/2,.045,entryLen,sienna);
  function kolam(x,z,y,r){
    disc(x,y,z,r,sienna,32);disc(x,y+.001,z,.95*r,cream,32);disc(x,y+.002,z,.915*r,0xb94f31,32);
    lotus(x,y+.003,z,r*.9,cream,16);lotus(x,y+.004,z,r*.76,0xf2ad39,16);
    disc(x,y+.005,z,.455*r,ink,20);
    lotus(x,y+.006,z,.417*r,cream);
    disc(x,y+.007,z,.13*r,clay,10);
    for(let j=0;j<16;j++){
      const a=(j+.5)*TAU/16;
      disc(x+.748*r*C(a),y+.005,z+.748*r*S(a),.04*r,cream,5)
    }
  }
  kolam(gx,gz-1.74,.031,.923);
  for(const [x,z] of plots){
    box(x,.075,z,3.11,.105,3.11,0x7e4931,true);
    for(let s of [-1,1]){
      box(x,.122,z+s*1.513,3.02,.164,.164,sienna,true);
      box(x+s*1.513,.122,z,.164,.164,3.02,sienna,true);
      for(let j=-2;j<=2;j++){
        let d=j*.548, c=choose([0xde8b55,0xd8824b,0xcf7342,0xe7965f]);
        box(x+d,.207,z+s*1.513,.538,.045,.176,c,true);
        box(x+s*1.513,.207,z+d,.176,.045,.538,c,true);
        rect(x+d,.231,z+s*1.513,.267,.022,0xad5533);
        rect(x+s*1.513,.231,z+d,.022,.267,0xad5533)
      }
      for(let t of [-1,1]){
        let l=x+1.485*t,q=z+1.485*s;
        box(l,.165,q,.248,.23,.248,sandstone,true);
        rect(l,.281,q,.158,.158,red,PI*.25);rect(l,.282,q,.079,.079,cream,PI*.25)
      }
    }
  }

  // Timber rail on a coursed stone foot. Both ends of the through-walk remain open.
  function fence(x,z,x1,z1){
    const h=x===x1,L=Math.hypot(x1-x,z1-z),m=Math.ceil(L/1.87),l=L/m;
    const beam=(d,y,w,t,q,c)=>box(x+(h?0:d),y,z+(h?d:0),h?q:w,t,h?w:q,c,true);
    beam(L/2,.104,L,.19,.236,0xb17851);
    beam(L/2,.206,L,.066,.262,sandstone);
    for(let y of [.356,.639])beam(L/2,y,L,.073,.083,wood);
    for(let j=0;j<=m;j++){
      const d=j*l;
      beam(d,.486,.138,.613,.138,teak);
      beam(d,.756,.185,.062,.185,clay);
      bead(x+(h?0:d),.802,z+(h?d:0),.113,.086,.113,gold,4);
      if(j%5===2)lamp(x+(h?0:d),.83,z+(h?d:0),.85);
      if(j===m)continue;
      for(let t of [.28,.72])beam(d+l*t,.498,.061,.25,.048,0xa45b35)
    }
  }
  for(let x of [W,E])fence(x,N,x,D);
  for(let z of [N,D]){fence(W,z,gx-1.32,z);fence(gx+1.32,z,E,z)}
  // Accompanying trees grow on the outer margins, clear of the nine-bed plots.
  function palm(x,z,h,lean){
    let stem=[x,0,z];
    for(let k=1;k<=8;k++){
      let v=k/8,p=[x+lean*v*v,h*v,z+.37*S(v*3)];
      rod(stem,p,.183-.067*v,k%2?wood:0x865636,7,.149-.06*v);
      stem=p
    }
    let [u,y,v]=stem;
    for(let j=0;j<11;j++){
      const a=j*2.4,l=1.44+random()*1.22,r=.23+random()*.62,b=j<5?-.79:random()-.32;
      let c=choose([0x286447,0x487c3e,0x709539,0x598d42]);
      const p=(t,w=0,o=0)=>[u+C(a)*l*t-S(a)*w,y+b*t+r*4*t*(1-t)+o,v+S(a)*l*t+C(a)*w];
      for(let i=0;i<6;i++){
        let t=i/6,m=(i+1)/6;
        for(let s of [-1,1]){
          const e=.055+.31*S((t+.13)*PI);
          quad(p(t),p(m),p(m+.07,s*e*.69,-.12),p(t+.087,s*e,-.21),c,s===1?1:.74)
        }
      }
    }
    for(let i=0;i<5;i++)bead(u+.19*C(2.4*i),y-.15-.34*random(),v+.18*S(2.4*i),.132,.18,.135,0x927633)
  }
  function grove(x,z,h,rose){
    rod([x,0,z],[x+.21,h*.78,z],.23,wood,7,.096);
    for(let j=0;j<10;j++){
      const a=j*2.4, d=h*(.15+random()*.18),u=x+d*C(a),v=z+d*S(a),y=h*(.65+random()*.34);
      rod([x+.1,h*.42,z],[u,y,v],.087,wood,4,.042);
      const c=choose(rose?[0xc94958,0xeb7482,0xf69181,0xa73753]:[0x38724a,0x5b913e,0x84a944,0x396744]);
      turn(u,y,v,6,[[-.178*h,0],[-.046*h,.237*h,c],[.095*h,.204*h,c],[.186*h,0,c]],a);
      for(let m=0;m<3;m++)bead(u+.166*h*C(a+m),y+.105*h,v+.166*h*S(a+m),.083*h,.079*h,.1*h,c,5)
    }
  }
  const [px,pz]=LAYOUT.palm;
  for(let s of [-1,1]){
    let x=s===1?E-.31:W+.31;
    grove(x,N+.62,4.08,s===1);
    palm(x,md-1.23,5.8,s*.86);
    grove(x,D-1.55,4.12,s===-1);
    palm(gx+s*5.04,D-.13,4.11+random()*.59,-s*.89);
    palm(x-s*3.18,D-.07,5.25,-s*.96);
    grove(gx+s*9.62,D-.16,3.24,false);
    grove(px+s*1.44,pz-.51,3.79,true)
  }
  function tuft(x,z,h,flower){
    for(let j=0;j<7;j++)leaf(x,.11,z,j*2.4,h*(.32+random()*.54),h*(.35+random()*.62),h*.137,choose([0x436f3f,0x82a94a,0x397953]),h*.2);
    if(flower)for(let j=0;j<4;j++){
      const u=x+.15*C(j*2.4),l=z+.15*S(j*2.4),y=.2+.68*h+random()*.14;rod([x,.12,z],[u,y,l],.008,olive,3);
      pompom(u,y,l,.06,j%2?[0xe0607a,0xd24a68,0xee8296]:[0xffb040,0xff9a2a,0xffc858])
    }
  }
  for(let j=0;j<61;j++){
    let x=W+.35+random()*(E-W-.7),z=(j%2?D-.24:N+.24);
    if(Math.abs(x-gx)>1.95&&!(z<D-1&&Math.abs(x-kx)<2.11))tuft(x,z,.24+random()*.47,j%4<2)
  }
  for(let x of [W+.23,E-.23])for(let j=0;j<17;j++)tuft(x,N+.48+j*(D-N-1)/17,.57,j%3===1);

  // Set stones linking the garden entrance to its service court.
  for(const [x,z] of [[wx,wz],[kx,kz]]){
    const d=x<gx?-1:1, a=gx+1.29*d,b=x-(x===wx ? 0.961:2.007)*d,walkZ=x===wx?gz-1.041:z;
    const n=Math.ceil(Math.abs(b-a)/.716),w=(b-a)/n;
    for(let j=0;j<n;j++){
      const u=a+w*(j+.5);
      box(u,.002,walkZ,Math.abs(w)-.015,.046,1.07,paving[(j*3)%5],true);
      for(let t of [-1,1])rect(u,.027,walkZ+.475*t,Math.abs(w)-.021,.038,sienna)
    }
  }
  // Twin stone jambs and a rising sun. The opening is aligned with the path to the sea.
  function pot(x,y,z,r,col){
    turn(x,y,z,9,[[0,r*.61],[r*.46,r,col],[r*.91,r*.96,col],[r*1.26,r*.62,col],[r*1.31,r*.71,gold],[r*1.44,r*.71,col],[r*1.44,r*.54,sandstone],[r*1.37,0,dark]])
  }
  function post(x,z,h){
    const layers=[[0,.62,0x885137],[.13,.59,sandstone],[.205,.52,sienna],[.305,.48,clay],[.43,.427,gold],[.491,.388,cream],[1.54,.44,sandstone],[1.64,.485,sienna],[1.7,.58,sandstone],[1.8,.655,clay],[1.902,.774,teak]];
    for(let j=0;j<layers.length;j++){
      let [start,w,c]=layers[j],end=j+1<layers.length?layers[j+1][0]:2;
      box(x,(start+end)*h/4,z,w,(end-start)*h/2,w,c)
    }
    for(let t of [-1,1]){
      box(x,h*.51,z+t*.202,.269,h*.488,.034,0xaa6540);
      box(x,h*.51,z+t*.224,.205,h*.469,.02,red);
      for(let i=-2;i<=2;i++)jewel(x,h*.51+i*.171,z+t*.239,.077,.078,i%2?gold:cream);
      for(let s of [-1,1])box(x+s*.161,h*.51,z+t*.208,.037,h*.476,.046,sandstone);
      for(let j=-1;j<=1;j++)jewel(x+.142*j,1.75*h/2,z+t*.295,.049,.042,red)
    }
  }
  function bell(x,y,z,s){
    turn(x,y,z,8,[[-.148*s,0],[-.146*s,.116*s,wood],[-.11*s,.121*s,gold],[-.045*s,.079*s,brass],[.054*s,.064*s,gold],[.096*s,0,brass]]);
    bead(x,y-.16*s,z,.031*s,.054*s,.031*s,gold)
  }
  function medallion(x,y,z,r){
    for(let s of [-1,1]){
      const v=z+s*.02;
      for(let j=0;j<32;j++){
        const a=j*PI/16;
        const p=(t,b)=>[x+r*t*C(b),y+r*t*S(b),v];
        tri([x,y,v],p(1,a),p(1,a+PI/16),ink);
        quad(p(1,a),p(1.073,a),p(1.073,a+PI/16),p(1,a+PI/16),gold);
        tri([x,y,v+s*.035],p(.377,a),p(.377,a+PI/16),0xffb441)
      }
      rosette(x,y,v+s*.006,r*.972,0xffd977,20)
    }
  }
  for(let s of [-1,1]){
    const x=gx+s*1.322;
    post(x,gz,2.02);
    for(let j of [-1,1]){
      const z=gz+j*.48;
      box(x,1.566,z,.078,.074,.684,wood);
      rod([x,1.54,gz+j*.78],[x,1.385,gz+j*.78],.018,brass);
      lamp(x,.826,gz+j*.78,.88)
    }
    pot(x+s*.51,.013,gz-.813,.369,sienna);
    for(let j=0;j<17;j++){
      const a=j*2.4;
      for(let q=0;q<2;q++)leaf(x+s*.51+.1*C(a+q),.5+q*.16,gz-.813+.1*S(a+q),a+q*1.1,.3+random()*.14,.02+q*.16+random()*.16,.07,choose([0x437246,olive,0x4f8a3c]),.05);
      if(j<11){const q=.3*Math.sqrt((j+.5)/11),u=x+s*.51+q*C(a),l=gz-.813+q*S(a),h=.98-q*.5+random()*.05;rod([x+s*.51,.55,gz-.813],[u,h,l],.01,olive,3);pompom(u,h,l,.085,j%3?[0xff9a2a,0xf78420,0xffb040]:[0xffcf4a,0xffbe2c,0xffdd70])}
    }
    for(let t of [-1,1])rod([x,1.548,gz+t*.175],[x-.585*s,2.003,gz+t*.175],.086,wood);
    for(let i=0;i<3;i++)box(x-s*(.265+.119*i),1.779+i*.083,gz,.284,.099,.474,i===1?gold:teak)
  }
  for(let [y,w,h,d,c] of [[2.058,3.95,.14,.838,wood],[2.16,3.774,.083,.769,clay],[2.302,3.64,.239,.682,red],[2.454,3.907,.068,.826,sandstone],[2.525,4.217,.082,1.07,teak],[2.59,4.29,.072,1.13,sienna],[2.673,3.883,.096,.925,red],[2.778,3.49,.109,.71,sienna],[2.878,3.01,.114,.481,clay],[2.96,2.92,.071,.395,gold]])box(gx,y,gz,w,h,d,c);
  for(let i=-11;i<=11;i++){
    box(gx+i*.173,2.105,gz,.074,.083,.874,sandstone);
    box(gx+i*.173,2.626,gz,.043,.041,1.138,clay)
  }
  for(let i=-4;i<=4;i++){
    let h=1-Math.abs(i)*.117;
    turn(gx+i*.341,2.983,gz,8,[[0,.124*h],[.066*h,.096*h,teak],[.159*h,.158*h,gold],[.277*h,.065*h,brass],[.46*h,0,gold]])
  }
  for(let s of [-1,1]){
    for(let j=-7;j<=7;j++){
      const x=gx+.236*j;
      box(x,2.318,gz+s*.349,.193,.201,.025,teak);
      rosette(x,2.318,gz+s*.37,.088,j%2?gold:cream,6)
    }
    for(let t of [-1,1]){
      const z=gz+t*.483;
      for(let j=0;j<21;j++){
        const q=j/20,x=gx+s*(.12+1.261*q),y=2.131-.237*S(PI*q);
        bead(x,y,z,.062,.064,.059,j%6<2?0xf47a13:0xffbf26);
        if(j%3===0)leaf(x,y-.022,z,PI/2*t,.056,-.158,.041,0x628d39,.026)
      }
      for(let j=0;j<3;j++){
        let x=gx+s*(1.61+j*.134),h=.54-j*.091;
        rod([x,2.119,z],[x,2.122-h,z],.034,j%2?red:gold);
        bell(x,2.1-h,z,.519)
      }
    }
  }
  box(gx,2.39,gz,.351,.457,1.168,teak);
  for(let s of [-1,1])medallion(gx,2.431,gz+s*.589,.438);
  rod([gx,2.124,gz],[gx,1.91,gz],.018,brass);
  bell(gx,1.876,gz,.952);

  // Village kitchen, open on both long sides, and the tiled well canopy.
  function tileRoof(x,y,z,w,d,rise){
    let p=w/2,q=d/2,r=p-q*.677;
    for(let s of [-1,1]){
      const a=[x-p,y,z+q*s],b=[x+p,y,z+q*s],c=[x+r,y+rise,z],e=[x-r,y+rise,z];
      quad(a,b,c,e,red);
      tri([x+s*p,y,z-q],[x+s*p,y,z+q],[x+s*r,y+rise,z],sienna);
      box(x,y-.078,z+s*q,w,.139,.113,teak);
      box(x+s*p,y-.078,z,.113,.139,d,wood);
      box(x,y-.049,z+s*(q+.063),w,.038,.018,gold);
      let n=Math.ceil(w/.168);
      for(let j=0;j<=n;j++){
        let t=j/n;
        rod([x-p+w*t,y,z+(q+.076)*s],[x-r+2*r*t,y+rise,z],.035,j%3?0xd86838:clay);
      }
      for(let i=1;i<5;i++){
        let k=i/5;
        box(x,y+rise*k+.016,z+q*(1-k)*s,(p+k*(r-p))*2,.032,.043,0x91371e)
      }
      for(let j of [-1,1])rod([x+s*p,y,z+j*q],[x+s*r,y+rise,z],.075,clay,6);
      bead(x+s*r,y+rise+.12,z,.091,.201,.091,gold)
    }
    box(x,y+rise+.063,z,r*2+.24,.131,.174,sienna)
  }
  box(kx,.066,kz,3.96,.157,2.481,sandstone);
  box(kx,.163,kz,3.921,.051,2.434,cream);
  for(let s of [-1,1]){
    box(kx,.079,kz+1.37*s,2.46,.159,.36,0xb37348);
    box(kx+1.68*s,.538,kz,.148,.74,2.09,sienna);
    for(let t of [-1,1]){
      let x=kx+1.68*s,z=kz+t*.962;
      box(x,1.107,z,.155,1.86,.155,wood);
      for(let y of [.352,1.778,1.908])box(x,y,z,.227,.119,.227,y===1.778?gold:teak);
      rod([x,1.51,z],[x-s*.516,2.05,z],.068,teak);
      lamp(x-s*.337,1.51,z,.684)
    }
    box(kx,2.021,kz+s*.97,3.68,.131,.164,wood);
    box(kx+1.657*s,1.386,kz,.082,.944,.053,wood)
  }
  tileRoof(kx,2.131,kz,4.455,2.798,.817);
  box(kx-.632,.471,kz,1.751,.563,.814,0xa95533);
  box(kx-.632,.775,kz,1.829,.086,.89,0x594335);
  for(let j=0;j<2;j++){
    let x=kx-1.046+j*.806;
    turn(x,.799,kz,10,[[0,.161],[.201,.342,0x683929],[.325,.311,0xc06e39],[.401,.249,brass],[.441,.284,gold],[.447,0,teak]]);
    for(let t of [-1,1]){
      rod([x+t*.253,1.078,kz],[x+t*.411,1.131,kz],.041,teak);
      for(let j=-2;j<=2;j++){
        let u=x+j*.084;
        box(u,.642,kz+t*.415,.038,.042,.022,sandstone)
      }
      box(x,.433,kz+t*.417,.484,.333,.037,dark);
      for(let a=-1;a<=1;a++)lit(()=>bead(x+.11*a,.38,kz+t*.441,.075,.104+.067*(a===0),.026,a?0xf47225:0xffce5a,4))
    }
  }
  box(kx+.82,.657,kz,1.122,.091,.667,wood);
  for(let s of [-1,1])for(let t of [-1,1])box(kx+.82+s*.475,.433,kz+t*.259,.086,.499,.086,teak);
  pot(kx+1.083,.703,kz,.244,clay);pot(kx+.516,.703,kz,.201,gold);
  for(let j=0;j<7;j++)bead(kx+.531+random()*.197-.11,.962+random()*.077,kz+random()*.199-.1,.079,.076,.079,j%2?red:olive);
  for(let s of [-1,1]){
    for(let a of [-1,1]){
      let u=kx+s*1.611,z=kz+a*1.35;
      pot(u,.012,z,.224,red);
      for(let i=0;i<10;i++)leaf(u,.299,z,2.4*i,.154+.018*i,.289+.134*S(i*2.36),.053,i%2?olive:jade,.083)
    }
  }
  for(let j=-3;j<=3;j++){
    let x=kx+j*.301;
    rod([x,2.019,kz+.957],[x,1.901,kz+.957],.013,gold);
    for(let a=0;a<5;a++)bead(x+.042*C(2.4*a),1.872-.045*a,kz+.96+.04*S(a*2.4),.051,.076,.052,j%2?red:0xf69323,4)
  }
  disc(wx,.013,wz,1.393,sandstone,16);
  turn(wx,0,wz,16,[[0,.82],[.156,.82,wood],[.192,.727,sandstone],[.553,.727,0xb8764e],[.589,.786,sienna],[.682,.786,sandstone],[.682,.528,cream],[.279,.528,wood]]);
  disc(wx,.494,wz,.527,0x3f6c67,16);
  for(let i=0;i<3;i++){
    let a=ring(wx,.496,wz,.143+i*.116,14,i), b=ring(wx,.496,wz,.158+i*.116,14,i);
    for(let j=2;j<12;j++)if(j!==7)quad(a[j],b[j],b[j+1],a[j+1],0x88a397)
  }
  for(let j=0;j<16;j++){
    let a=(j+.5)*TAU/16;
    rod([wx+.718*C(a),.184,wz+.718*S(a)],[wx+.718*C(a),.561,wz+.718*S(a)],.023,sandstone)
  }
  for(let s of [-1,1]){
    box(wx+s*.72,1.18,wz,.109,1.666,.119,teak);
    box(wx+s*.72,.79,wz,.145,.147,.154,gold)
  }
  rod([wx-.936,1.579,wz],[wx+.936,1.579,wz],.082,wood,8);
  for(let j=-4;j<=4;j++)rod([wx+j*.044,1.579,wz],[wx+j*.044+.035,1.579,wz],.115,0xd8a067,7);
  rod([wx,1.56,wz-.093],[wx,.33,wz-.093],.017,brass);
  tileRoof(wx,2.01,wz,2.101,1.652,.462);
  // Pivot handle, draw bucket with an arched bail and hammered brass bands.
  rod([wx+.89,1.579,wz],[wx+.89,1.347,wz-.13],.037,brass);
  rod([wx+.871,1.347,wz-.13],[wx+1.087,1.347,wz-.13],.048,wood);
  turn(wx-.295,.682,wz-.573,9,[[0,.099],[.059,.106,wood],[.083,.116,gold],[.214,.138,wood],[.239,.141,gold],[.239,.111,sandstone],[.202,0,dark]]);
  for(let j=0;j<8;j++){
    const p=a=>[wx-.295+.123*C(a),.909+.154*S(a),wz-.573];
    rod(p(j*PI/8),p((j+1)*PI/8),.009,brass)
  }
  pot(wx+1.024,.025,wz-.109,.238,clay);
  lamp(wx-.69,.702,wz+.302,.76);

  function fixed(data,material,name){
    let m=new T.Mesh(geometry(data),material);m.name=name;group.add(m);
    data.length=0
  }
  fixed(stonework,matte,'Nandana · carved court');
  fixed(fire,lampLit,'Nandana · lanterns');

  // Shared, immutable prototypes. No geometries or materials are replaced by setState.
  const batches=[];
  function pool(name,capacity,build,material=matte){
    const mesh=new T.InstancedMesh(design(build),material,capacity);
    mesh.name=name;mesh.frustumCulled=false;mesh.count=0;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.setColorAt(0,colour(0xffffff));
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    group.add(mesh);batches.push(mesh);return mesh
  }
  const matrix=new T.Matrix4(),tint=new T.Color();
  function place(m,x,y,z,a,w,h,d,c=0xffffff,f=1){
    const index=m.count++;
    matrix.makeRotationY(a).scale(size.set(w,h,d)).setPosition(x,y,z);
    m.setMatrixAt(index,matrix);
    tint.copy(colour(c)).multiplyScalar(f);m.setColorAt(index,tint);
    return index
  }
  const size=new T.Vector3();
  const earth=pool('Cultivated earth',189,()=>{
    const A=[],B=[];
    for(let j=0;j<8;j++){
      let a=(j*.25+.125)*PI;
      A.push([.489*C(a),0,.489*S(a)]);B.push([.438*C(a),.061+random()*.018,.438*S(a)])
    }
    join(A,B,0xd4baa3);join(B,[[0,.119,0]],0xfdfbf5);
    for(let j=0;j<3;j++){
      const a=2.4*j,r=.261+random()*.102;
      bead(r*C(a),.085,r*S(a),.028+random()*.038,.026,.037,j%2?0xb79a85:0xffe2c2,3)
    }
  });
  const wet=pool('Water in furrows',189,()=>{
    for(let a of [0,2.34,4.91]){
      let p=(r,t)=>[r*C(t),.093,r*S(t)];
      quad(p(.267,a),p(.195,a+.36),p(.207,a+.77),p(.26,a+.49),0x806751)
    }
  });
  const diya=pool('Brass diyas',168,()=>{
    turn(0,0,0,6,[[0,.073],[.031,.049,brass],[.087,.114,0xffcc61],[.094,.089,0xffd487],[.089,0,0x96602a]],.21,.88)
  });
  const flame=pool('Cotton wicks',168,()=>{
    turn(0,0,0,5,[[0,0],[.057,.049,0xff9023],[.169,0,0xffed90,.025]])
  },lampLit);
  const owner=pool('Your plot · sun standard',21,()=>{
    for(let s of [-1,1]){
      rect(0,.236,1.515*s,2.803,.168,gold);
      rect(1.515*s,.236,0,.168,2.803,gold);
      rect(0,.237,1.515*s,2.803,.044,cream);
      rect(1.515*s,.237,0,.044,2.803,cream);
      for(let t of [-1,1]){
        const x=1.481*s,z=1.481*t;
        turn(x,.28,z,4,[[0,.147],[.098,.131,cream],[.218,0,gold]]);
        if(s*t!==1)continue;
        rod([x,.34,z],[x,1.89,z],.033,teak,4);
        bead(x,1.895,z,.083,.135,.083,gold);
        const l=x-.59*s;
        quad([x,1.304,z],[x,1.793,z],[l,1.793,z],[l,1.304,z],0xfc9e12);
        tri([l,1.793,z],[l,1.304,z],[x-.824*s,1.551,z],red);

        for(let side of [-1,1]){
          rosette(x-.304*s,1.55,z+.009*side,.213,cream,8);
          jewel(x-.304*s,1.55,z+.013*side,.068,.079,red)
        }
      }
    }
  },lampLit);
  // A small golden rice-flour sun underneath each harvest-ready plant.
  const seal=pool('Ready to pick',189,()=>{
    lotus(0,0,0,.112,0xffd467,8);disc(0,.001,0,.048,0xde6b22,6)
  },lampLit);
  const species=['Marigold','Tomato','Chilli','Brinjal','Pumpkin'];
  const fruitPaint=[0xffa91e,0xf23d22,0xef3214,0x953889,0xff8813];
  const greens=[0x729535,0x558b3d,0x669b3f,0x538533,0x729d38];
  const young=[0xa3af43,0xaaca47,0x82bb31,0xa3b367,0x849d3e];
  // Each marker carries a tiny sculpted crop on a cut wooden stake.
  const sown=species.map((name,k)=>pool(name+' · emergence',189,()=>{
    rod([.23,0,.195],[.23,.327,.195],.018,wood);
    box(.23,.279,.195,.216,.22,.029,0x9a572e);
    box(.23,.28,.195,.185,.184,.039,0xffdc94);
    for(let s of [-1,1]){
      const z=.195+.026*s;
      if(k===0){rosette(.23,.28,z,.094,0xf4760a,10);jewel(.23,.28,z+.006*s,.039,.039,0xffbf21)}
      if(k===1){turn(.23,.276,z,8,[[-.056,0],[-.031,.068,0xe63512],[.034,.068,0xef2a0a],[.059,0,0xf5570f]],0,.46);jewel(.23,.334,z+.026*s,.053,.018,jade)}
      if(k===2){tri([.18,.34,z],[.248,.339,z],[.25,.242,z],red);tri([.211,.292,z],[.248,.245,z],[.308,.204,z],0xe63217);jewel(.21,.343,z+.003*s,.041,.018,jade)}
      if(k===3){turn(.23,.27,z,7,[[-.078,0],[-.037,.056,0x74256a],[.048,.036,0x913376],[.056,0,jade]],0,.53);jewel(.23,.325,z+.026*s,.047,.022,jade)}
      if(k===4)for(let a=-1;a<=1;a++)bead(.23+.043*a,.272,z,.038,.055,.015,a?0xea6925:0xff9921)
    }
    const h=[.124,.154,.167,.131,.075][k],w=[.023,.045,.026,.057,.076][k];
    rod([0,0,0],[0,h,0],.014,olive,3);
    for(let j=0;j<4;j++)leaf(0,h*(j<2 ? 0.73:1),0,j*PI+(j<2 ? 0.31:1.49),.144+.017*k,j<2 ? 0.06:.131,w,j%2?0x97c83d:greens[k],.035,k>2);
    if(k===0)for(let j=0;j<6;j++)leaf(0,h,0,j*2.4,.1,.08,.023,olive,.054)
  }));
  // A calyx, crown, tapered pepper, ribbed pumpkin and crimped marigold
  // are modelled separately so fruit can colour up without tinting the foliage.
  function blossom(x,y,z,r,col){
    for(let j=0;j<5;j++){
      let a=TAU*j/5;
      tri([x,y,z],[x+C(a)*r,y+.024,z+S(a)*r],[x+C(a+.81)*r,y+.024,z+S(a+.81)*r],col)
    }
  }
  // Every bed holds one full bush. Leaves stand on a dome, dark below and light above, so that no bare stalk or soil is left in the middle;
  // the fruit hangs on the outside of it, where it can be seen and picked.
  const mixed=(a,b,f)=>{const q=sh=>Math.round(((a>>sh)&255)*(1-f)+((b>>sh)&255)*f);return q(16)<<16|q(8)<<8|q(0)};
  const shadeOf=[[0x2f5a26,0x86b043],[0x2c5727,0x7fae45],[0x2a5a2b,0x78ad3f],[0x31582f,0x86a857],[0x2f5f2a,0x8bb24a]];
  /** Round things are shaded round: normals of triangles that meet in a point are shared. */
  function rounded(mesh){
    const p=mesh.geometry.attributes.position.array,n=mesh.geometry.attributes.normal.array,at=new Map();
    const key=i=>`${Math.round(p[i]*2e3)},${Math.round(p[i+1]*2e3)},${Math.round(p[i+2]*2e3)}`;
    for(let i=0;i<p.length;i+=3){const k=key(i),q=at.get(k)||[0,0,0];for(let c=0;c<3;c++)q[c]+=n[i+c];at.set(k,q)}
    for(let i=0;i<p.length;i+=3){const q=at.get(key(i)),l=Math.hypot(...q)||1;for(let c=0;c<3;c++)n[i+c]=q[c]/l}
    return mesh
  }
  function cropModel(k,variant){
    const points=[],base=variant*.851+.131*k,[low,high]=shadeOf[k],
      H=[.36,.74,.56,.6,.25][k],R=[.3,.3,.3,.3,.34][k],count=[46,36,44,26,19][k],L=[.15,.23,.19,.27,.27][k],W=[.037,.085,.057,.115,.16][k];
    const body=pool(species[k]+' · foliage '+variant,189,()=>{
      for(let j=0;j<(k===4?5:6);j++){ // stems, fanning out from the root
        const a=base+j*TAU/(k===4?5:6)+random()*.5,e=k===4?.34:R*.62;
        rod([.02*C(a),0,.02*S(a)],[e*C(a),H*(k===4?.3:.8),e*S(a)],.013,mixed(low,high,.3),3,.007)
      }
      for(let j=0;j<count;j++){
        const f=(j+.5)/count,a=base+j*2.39996+random()*.3,dome=Math.sqrt(1-f*f*.92),
          r=R*dome*(.55+random()*.3),y=H*(.14+.8*f)*(.9+random()*.2),l=L*(1.12-.42*f)*(.85+random()*.3),rise=l*(k===4?.12+random()*.3:-.3+.95*f+random()*.25);
        leaf(r*C(a),y,r*S(a),a+(random()-.5)*.7,l,rise,W*(.85+random()*.3),mixed(low,high,Math.min(1,f*.85+random()*.25)),.03,k>2)
      }
      if(k===1)rod([-.03,0,.03],[-.02,.9,.02],.016,0x99643a);
      const many=[9,7,10,4,2][k];
      for(let j=0;j<many;j++){
        const f=(j+.5)/many,a=base+.4+j*2.39996;let x,y,z,r;
        if(k===0){const q=R*1.02*Math.sqrt(f);x=q*C(a);z=q*S(a);y=H*(1.2-.42*f)+random()*.03;r=.07*(.88+random()*.24)}
        else if(k===4){const q=j?.3:.16;x=q*C(a);z=q*S(a);r=j?.105:.165;y=r*.74}
        else{const q=R*(1.16-.2*f);x=q*C(a);z=q*S(a);y=H*(.38+.5*f);r=[0,.062,.021,.062][k]*(.88+random()*.24)}
        points.push([x,y,z,r,a]);
        if(k===0){rod([x*.45,H*.55,z*.45],[x,y,z],.009,mixed(low,high,.45),3);turn(x,y,z,6,[[-.055,0],[-.012,.036,high]])}
        if(k===1||k===3){
          const top=y+r*(k===1?.8:1);rod([x*.62,top+.06,z*.62],[x,top,z],.01,high,3,.008);
          for(let m=0;m<5;m++){const b=m*TAU/5,w=.022;tri([x-w*S(b),top+.006,z+w*C(b)],[x+w*S(b),top+.006,z-w*C(b)],[x+r*C(b),top-r*.42,z+r*S(b)],m%2?high:mixed(low,high,.5))}
        }
        if(k===2){rod([x*.7,y+.05,z*.7],[x,y,z],.007,high,3);bead(x,y,z,.022,.018,.022,mixed(low,high,.6),4)}
        if(k===4){rod([x,y+r*.5,z],[x+.03,y+r*.95,z+.02],.024,0x53652c,5,.016);}
      }
      if(k)for(let j=0;j<(k===4?3:4);j++){ // blossoms
        const a=base+1.3+j*2.1,q=R*(k===4?1.05:.72),y=H*(k===4?1.05:.98);
        blossom(q*C(a),y,q*S(a),k===4?.075:.04,[0,0xffdf53,cream,0xcf8fe0,0xffbe27][k])
      }
    });
    const fruit=rounded(pool(species[k]+' · harvest '+variant,189,()=>{
      for(let [x,y,z,r,a] of points){
        if(k===0){ // a ball of petals: three frilled rows, each tucked into the one below
          pompom(x,y,z,r,random()<.4?[0xffffff,0xfff0b0,0xffe08a]:[0xffc890,0xffb070,0xff9a60])
        }
        if(k===1)turn(x,y,z,8,[[-r*.9,0],[-r*.55,r*.76,0xe6a080],[r*.08,r,0xffe0d5],[r*.62,r*.74,0xffeedd],[r*.8,0,0xfff6e0]],a);
        if(k===2){const o=.035*C(a),q=.035*S(a);join(ring(x,y,z,r*.9,5),ring(x+o*.35,y-.06,z+q*.35,r,5),0xffffff);join(ring(x+o*.35,y-.06,z+q*.35,r,5),ring(x+o,y-.125,z+q,r*.55,5),0xffe5d7);join(ring(x+o,y-.125,z+q,r*.55,5),[[x+o*1.9,y-.17,z+q*1.9]],0xf8c69c)}
        if(k===3)turn(x,y,z,8,[[-r*2.2,0],[-r*1.85,r*.72,0xd8b6e0],[-r*1.1,r,0xf1dfec],[-r*.1,r*.74,0xffffff],[r*.75,r*.45,0xffffff],[r*1.02,0,0xffffff]],a);
        if(k===4){
          const P=[[[x,y-r*.7,z]]];
          for(const [h,d] of [[-.5,.78],[-.05,1],[.4,.84],[.62,.4]]){
            const q=ring(x,y+r*h,z,r*d,16);
            for(let j=0;j<16;j+=2){q[j][0]=x+(q[j][0]-x)*.88;q[j][2]=z+(q[j][2]-z)*.88}
            P.push(q)
          }
          P.push([[x,y+r*.5,z]]);
          for(let j=1;j<P.length;j++)join(P[j-1],P[j],j===1?0xe69a70:0xfff4d1)
        }
      }
    }));
    return {body,fruit}
  }
  const crops=species.map((_,k)=>[cropModel(k,0),cropModel(k,1)]);

  // Soil that nobody tends yet is not bare: clover grows on it until somebody takes the plot.
  const rest=pool('Clover',189,()=>{
    for(let j=0;j<15;j++){
      const a=j*2.39996,q=.36*Math.sqrt((j+.5)/15),x=q*C(a),z=q*S(a),h=.05+random()*.07;
      rod([x,0,z],[x,h,z],.006,0x4f7a35,3);
      for(let m=0;m<3;m++)leaf(x,h,z,a+m*TAU/3,.085,.018,.036,j%3?0x6d9c42:0x4f8238,.012);
      if(j%5===2)bead(x,h+.045,z,.024,.026,.024,0xf3dfe6,5)
    }
  });

  const movers=[],cache=[],almost=[0xf1c747,0xef923a,0xdea939,0xbe87ae,0xcca641];

  function plant(i,j,b){
    const [x,z]=LAYOUT.bedAt(i,j),id=9*i+j;
    seed=(id+139)*296613;
    const a=Math.floor(random()*4)*PI*.5, damp=!!b?.wet;
    place(earth,x,.111,z,a,1,1,1,damp?0x533625:0xc18751,.84+random()*.22);
    const soilAngle=random()*TAU;
    if(damp)place(wet,x,.111,z,soilAngle,1,1,1);
    if(!b || !crops[b.crop])return;
    const k=b.crop,ripe=!!b.ripe,t=ripe?1:Math.max(0,Math.min(1,b.grown)),v=random()>.5?1:0;
    const u=x+(random()-.5)*.082,l=z+(random()-.5)*.082;
    const angle=random()*TAU,colourScale=.91+random()*.174;
    const width=(.5+.5*Math.sqrt(t))*(.95+random()*.14),height=(.4+.6*t)*(.93+random()*.16)*(damp?1:.763);
    let key=movers[id];
    if(!key)key=movers[id]={items:[]};
    key.phase=u*.84+l*.61+random()*1.6;key.lean=damp?0:.236*(v?1:-1);key.count=0;
    function sway(m,ang,r,h,c,f){
      const idx=place(m,u,.208,l,ang,r,h,r,c,f);
      const item=key.items[key.count]??(key.items[key.count]={base:new T.Matrix4()});
      item.m=m;item.idx=idx;item.base.copy(matrix);key.count++
    }
    if(ripe)place(seal,x,.219,z-.273,0,1,1,1);
    if(t<.218){
      const h=.806+t*1.24;
      sway(sown[k],(random()-.5)*.66,h,h*(damp?1:.85),damp?0xffffff:0xfac281,colourScale)
    }else{
      const model=crops[k][v];
      sway(model.body,angle,width,height,damp?0xffffff:0xffc482,colourScale);
      if(t<.45)return; // leaves first, fruit later
      const tint=ripe?fruitPaint[k]:t>.79?almost[k]:young[k];
      sway(model.fruit,angle,width,height,tint,ripe?1.145:1)
    }

  }
  function setState(plots){
    let changed=false;
    for(let i=0;i<21;i++){
      const p=plots[i];
      let s=p?1+Math.min(8,p.lamps||0)+(p.mine?16:0):0;
      if(cache[i]!==s){changed=true;cache[i]=s}
      for(let j=0;j<9;j++){
        const b=p?.beds?.[j],id=21+i*9+j;
        const code=b?1+8*b.crop+(b.wet?2:0)+(b.ripe?4:0)+Number(b.grown):0;
        if(cache[id]!==code){changed=true;cache[id]=code}
      }
    }
    // Unchanged network snapshots do no GPU work. On change only the packed
    // instances are updated, retaining every mesh, vertex buffer and material.
    if(!changed)return;
    for(const key of movers)if(key)key.count=0;
    for(let m of batches)m.count=0;
    for(let i=0;i<21;i++){
      const p=plots[i],[x,z]=LAYOUT.plotAt(i);
      for(let j=0;j<9;j++)plant(i,j,p?.beds?.[j]);
      if(!p){for(let j=0;j<9;j++){const [u,l]=LAYOUT.bedAt(i,j);place(rest,u,.205,l,(i*9+j)*1.7,1,.85+((i+j*3)%5)*.08,1)}continue}
      for(let j=0;j<Math.min(p.lamps,8);j++){
        const u=x+(j-3.5)*.344;
        place(diya,u,.231,z-1.51,0,1,1,1);
        place(flame,u,.314,z-1.51,0,1,1,1)
      }
      if(p.mine)place(owner,x,0,z,0,1,1,1)
    }
    for(let m of batches){
      m.visible=m.count!==0;
      if(m.count){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
    }
  }
  function frame(seconds){
    for(const p of movers){
      if(!p?.count)continue;
      const a=p.lean+.034*S(seconds*1.42+p.phase)+.012*S(seconds*2.11+p.phase*1.3);
      const c=C(a),s=S(a);
      for(let j=0;j<p.count;j++){
        const {m,idx,base}=p.items[j];
        const arr=m.instanceMatrix.array,b=base.elements,offset=idx*16;
        // Tilt about the root. The same transform keeps stems and fruit together.
        for(let i=0;i<12;i+=4){
          arr[offset+i]=b[i]*c-b[i+1]*s;
          arr[offset+i+1]=b[i]*s+b[i+1]*c
        }
      }
    }
    for(const m of batches)if(m.visible&&m!==seal&&m!==earth&&m!==wet&&m!==owner&&m!==diya)m.instanceMatrix.needsUpdate=true;
    for(let j=0;j<flame.count;j++)flame.instanceMatrix.array[j*16+5]=1+.095*S(seconds*4.52+j*31.77)
  }
  return {group,setState,frame}
}
// NANDANA LOOK END
