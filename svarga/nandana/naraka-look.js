// NARAKA LOOK START
/**
 * How Naraka looks. Everything visible in the three floors is made here, and nothing else happens here.
 *
 * narakaLook(THREE, TILE) gives { group, mood(floor), setFloor(floor, rows), setState(state), frame(seconds) }.
 *   group       a THREE.Group around (0, 0, 0). Put everything into it
 *   mood(floor) { dark, near, far, sky, ground, strength, lamp, reach }: colour of the darkness and where it begins and ends, the two weak
 *               lights from above and below and how strong, the colour of the traveller's lamp and how far it reaches
 *   setFloor    called once when a floor begins. rows: 25 texts of 19 letters, north first. The middle of a place is
 *               x = (column - 9) * TILE, z = (row - 12) * TILE. What the letters mean:
 *                 #  cannot be walked on. Floor 0 Tamisra: pillars and walls. Floor 1 Asipatravana: trees whose leaves are swords. Floor 2 Vaitarani: rock
 *                 .  ground     o  a brazier on the ground     S  stairs people came down by     X  the way on (floor 2: up into the light)
 *                 b  ground where sword leaves fall when the wind comes     w  river     f  river where the ferry goes     j  landing stage
 *   setState    called up to 30 times a second. { open, lit, souls, shades, gust, ferry, people }
 *                 open    the way on is open          lit     one true or false for each brazier, in the order of reading rows
 *                 souls   [{ x, z, free, home }]: trapped (not free), following somebody (free), or brought to safety (home)
 *                 shades  [{ x, z, yaw, hunting }]: what walks there in the dark. Frightening, not bloody
 *                 gust    0 calm, rising to 0.5 as a warning, above 0.5 the leaves fall on every b until it is 0 again
 *                 ferry   { x, z } or null            people  [{ x, z, yaw, lamp, moving, me }]: lamp 0 (out) to 1 (bright)
 *   frame       called before each picture, for flames, water, leaves and breathing. Keep it light
 * The camera stands south of the traveller, above and behind, and looks north: 6 to 10 units up and 4.5 to 7.5 back. So nothing may hang over the
 * paths, and nothing south of a path may be taller than about 1.7. A person is 1.23 units tall. The bench has one lamp at the traveller and the two weak lights.
 */
function narakaLook(THREE, TILE) {
  const group=new THREE.Group(), T=THREE, {cos:C,sin:S,PI}=Math, TAU=PI*2;
  const moods=[
    {dark:0x09070b,near:5.3,far:12.9,sky:0x776575,ground:0x4b3040,strength:.69,lamp:0xffbd73,reach:7.8},
    {dark:0x391c19,near:5.4,far:15.3,sky:0xc38671,ground:0x803f39,strength:1.24,lamp:0xffc784,reach:8.1},
    {dark:0x200f17,near:6.4,far:20.6,sky:0xb4979b,ground:0x763943,strength:1.07,lamp:0xffc17b,reach:8.6}
  ];
  const clay=0xc85a2a,cream=0xf9d899,stone=0x79625a,ash=0x9d8071,basalt=0x41353b,soot=0x261e26,ink=0x130e16,
    brass=0xbd713c,gold=0xf3b759,bone=0xffe4ac,copper=0x994732,red=0x822f25,
    wood=0x754230,bark=0x412627,coal=0x28191f;
  let seed=8673;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const choose=arr=>arr[Math.floor(random()*arr.length)];
  const stonework=[], table=new Map();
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

  // Single ownership of every batch. Permanent actor prototypes survive map changes.
  const matte=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const unlit=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const veil=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide});
  veil.forceSinglePass=true;
  const pen=new T.Object3D(),rgb=new T.Color(),moving=[],land=[];
  let floor=-1,now=null,exitX=0,exitZ=0,embers=[],hazards=[],ripples=[],sails=[],mist=[];
  function batch(name,n,make,material=matte,store=moving){
    const g=typeof make==='function'?design(make):make;
    const m=new T.InstancedMesh(g,material,Math.max(n,1));
    m.name=name;m.count=0;m.frustumCulled=false;
    m.setColorAt(0,colour(0xffffff));
    if(store===moving){m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.instanceColor.setUsage(T.DynamicDrawUsage)}
    group.add(m);store.push(m);
    return m
  }
  function put(m,x,y,z,a=0,w=1,h=w,d=w,c=0xffffff,pitch=0,roll=0){
    const j=m.count++;
    pen.position.set(x,y,z);pen.scale.set(w,h,d);
    pen.rotation.set(pitch,a,roll,'YXZ');pen.updateMatrix();
    m.setMatrixAt(j,pen.matrix);m.setColorAt(j,typeof c==='number'?colour(c):c)
  }
  function upload(list){
    for(const m of list){
      m.visible=m.count>0;
      if(m.visible){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
    }
  }
  function fixed(name,n,make,material=matte){return batch(name,n,make,material,land)}
  function annulus(x,y,z,r,w,c,n=16){
    join(ring(x,y,z,r,n),ring(x,y,z,r-w,n),c)
  }
  function stoneTile(){
    // Worn margins and a small, individually chipped flagstone.
    box(0,-.197,0,1.599,.347,1.599,0x554950,true);
    const p=[[-.766,-.653],[-.687,-.761],[.696,-.757],[.77,-.673],[.767,.72],[.63,.765],[-.698,.771],[-.767,.71]];
    const A=p.map(([x,z])=>[x,-.035,z]),B=p.map(([x,z])=>[x*.969,0,z*.969]);
    join(A,B,0xa19287);join(B,[[.24,.003,.13]],0xd1c7b9);
    for(let j=0;j<3;j++){
      let x=random()-.45,z=random()-.46;
      tri([x,.005,z],[x+.08,.005,z+.04],[x+.01,.005,z+.057],0xaa978c)
    }
  }
  function border(){
    rect(0,.009,.683,1.55,.102,basalt);
    rect(0,.011,.653,1.515,.021,brass);
    for(let s of [-1,1])rect(s*.52,.012,.683,.095,.095,ash,.785);
    rect(0,.012,.681,.129,.129,brass,.785)
  }
  function bloom(){
    annulus(0,.009,0,.549,.025,brass,16);
    lotus(0,.011,0,.461,ash);lotus(0,.013,0,.341,basalt);
    disc(0,.014,0,.088,brass,8)
  }
  function pillar(){
    box(0,.065,0,1.41,.27,1.41,basalt,true);
    box(0,.253,0,1.255,.112,1.255,stone,true);
    box(0,.362,0,1.048,.111,1.048,ash,true);
    turn(0,0,0,8,[[.406,.52],[.519,.417,basalt],[.583,.455,brass],[.63,.396,stone],[1.203,.39,stone],[1.262,.472,ash],[1.36,.56,basalt]],PI/8);
    for(let j=0;j<8;j++){
      let a=j*PI/4;
      const p=(r,h,t)=>[r*C(a+t),h,r*S(a+t)];
      quad(p(.374,.658,0),p(.398,.927,-.226),p(.374,1.176,0),p(.398,.927,.226),basalt)
    }
    box(0,1.401,0,1.151,.109,1.151,stone,true);
    box(0,1.514,0,1.264,.128,1.264,ash,true);
    rect(0,1.58,0,1.116,1.116,basalt);
    rect(0,1.582,0,.716,.716,stone,.785);
    lotus(0,1.584,0,.438,brass);
    disc(0,1.586,0,.131,basalt,8)
  }
  function ruin(){
    box(0,.22,0,1.56,.64,1.56,basalt,true);
    for(let s of [-1,1]){
      box(.389*s,.724,0,.757,.346,1.511,stone,true);
      box(0,1.028,.385*s,1.549,.221,.737,ash,true);
      box(.349*s,1.218,-.079,.659,.17,1.241,stone,true)
    }
    rect(0,1.305,0,1.174,1.022,basalt);
    rect(0,1.309,0,.932,.769,stone);
    rect(0,1.312,0,.768,.614,basalt);
    for(let s of [-1,1]){
      const z=.321*s;
      rect(0,1.314,z,.768,.035,brass);
      box(s*.525,1.37,-.434,.295,.144,.282,ash,true)
    }
    for(let j=0;j<6;j++)bead(.45*random()-.26,1.318,.336*random()-.08,.112,.087,.096,stone,4)
  }
  function broken(){
    box(0,.092,0,1.536,.325,1.536,basalt,true);
    for(let k=0;k<4;k++){
      const w=1.43-k*.251;
      box(0,.321+.139*k,0,w,.14,w,k%2?stone:ash,true)
    }
    turn(0,0,0,7,[[.812,.317],[1.131,.253,stone],[1.153,0,basalt]]);
    for(let j=0;j<4;j++)bead(.43*C(j+1),.69,.43*S(j+1),.123,.137,.153,stone,4)
  }
  function rock(){
    const n=7;
    for(let j=0;j<3;j++){
      let a=2.4*j,r=j===0 ? 0.522:.321,x=j===0?-.195:.334,z=j===0?0:(j===1 ? 0.35:-.332);
      let h=j===0?1.589:(j===1 ? 0.97:.653);
      const A=ring(x,-.38,z,r,n,a),B=ring(x,h*.61,z,r*.952,n,a+.17),D=ring(x-.06,h*.944,z,r*.714,n,a);
      for(let i=0;i<n;i++)D[i][1]+=.09*S(i*4);
      join(A,B,0x45303a);join(B,D,j===2?0x614047:0x59414a);
      join(D,[[x-.1,h,z]],0x87625e)
    }
  }
  function arrival(){
    for(let j=0;j<5;j++){
      box(0,j*.103+.03,-.601+j*.307,1.496,.115,.304,stone,true);
      rect(0,j*.103+.09,-.73+j*.307,1.4,.043,gold);
    }
    for(let s of [-1,1]){
      box(.698*s,.345,.325,.146,.767,.833,basalt);
      bead(.698*s,.78,.417,.123,.17,.124,brass)
    }
  }
  function bowl(){
    turn(0,0,0,10,[[0,.441],[.118,.427,basalt],[.178,.338,ash],[.201,.272,brass],[.38,.156,soot],[.446,.247,gold],[.646,.449,brass],[.713,.458,gold],[.713,.377,wood],[.592,0,ink]]);
    annulus(0,.016,0,.637,.049,brass);
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      bead(.194*C(a),.69,.194*S(a),.13,.091,.115,coal,5);
      bead(.419*C(a),.713,.419*S(a),.058,.132,.058,brass,4)
    }
  }

  function sword(x,y,z,a,l,h,w,c){
    const p=(f,v,k)=>[x+C(a)*f*l-S(a)*v*w,y+h*f+k,z+S(a)*f*l+C(a)*v*w];
    const tip=p(1,0,0),root=[x,y,z],fold=p(.35,0,.039);
    for(let s of [-1,1]){
      const e=p(.272,s,0);
      tri(root,e,fold,c,s<0 ? 0.52:1);
      tri(fold,e,tip,s<0?c:0xf3b968)
    }
  }
  function tree(){
    // Keep the entire crown inside its obstacle square, including the curled tips.
    const points=[[0,-.15,0],[-.109,.361,.013],[.122,.776,-.071],[-.034,1.078,.072],[.08,1.49,-.021]];
    for(let i=0;i<4;i++)rod(points[i],points[i+1],.26-i*.049,i%2?0x422631:0x34202a,5,.222-i*.045);
    for(let j=0;j<5;j++){
      const a=j*2.4;
      rod([-.086,.341,0],[.69*C(a),.031,.69*S(a)],.164,0x513035,4,.024)
    }
    for(let j=0;j<4;j++){
      let a=j*2.4+.17;
      let x=.421*C(a),z=.421*S(a),h=1.233+.18*S(j*3.86);
      let b=[.397*C(a-.53),h-.329,.397*S(a-.53)];
      rod(points[2],b,.096,bark,4,.064);rod(b,[x,h,z],.077,0x603631,4,.038);
      for(let k=0;k<5;k++){
        let dir=a+k*1.338;
        sword(x,h,z,dir,.197+random()*.122,k<2 ? 0.198:-.26-random()*.35,.078,k%2?brass:0xd8823c)
      }
    }
    for(let j=0;j<6;j++)sword(.078,1.451,0,j*2.4,.35+random()*.217,.191-j*.114,.104,0xb96c32)
  }
  function leafLitter(){
    for(let i=0;i<6;i++){
      const x=random()-.5,z=random()-.5;
      bladeMark(x,.012+i*.001,z,random()*TAU,.21,.041,i%2?copper:brass)
    }
  }
  function bladeMark(x,y,z,a,l,w,c){
    const p=(d,q)=>[x+C(a)*l*d-S(a)*w*q,y,z+S(a)*l*d+C(a)*w*q];
    tri(p(-.63,0),p(-.22,1),p(1,0),c);
    tri(p(-.63,0),p(-.22,-1),p(1,0),c,.48)
  }
  function danger(){
    rect(0,.008,0,1.534,1.534,0x702e22);
    for(let j=0;j<4;j++){
      let a=j*PI/2;
      rect(.684*C(a),.01,.684*S(a),.05,1.405,brass,a)
    }
    rect(0,.012,0,.852,.852,0x431c17,PI/4);
    for(let s of [-1,1]){
      bladeMark(.034*s,.014+.001*s,0,PI/2+.731*s,.65,.083,0xffbb58);
      rect(.328*s,.019,-.352,.365,.049,gold,.731*s)
    }
  }
  function warning(){
    for(let j=0;j<3;j++){
      const z=.37*(j-1);
      tri([-.478,0,z],[.041,.008,z+.044],[.46,0,z-.04],0xffca67);
      tri([.339,0,z+.043],[.46,0,z-.04],[.261,.012,z-.15],0xf98937)
    }
  }
  function falling(){
    sword(0,0,0,.13,.214,-.574,.078,0xff8729);
    sword(-.32,.29,.04,-1.13,.22,-.34,.068,0xe26c24);
    sword(.296,.42,-.124,1.5,.193,-.481,.074,0xffcb76)
  }
  // Vertex alpha only, for sheets of airborne dust, light scattering and water.
  function haze(){
    const positions=[],colors=[];
    function point(r,j,alpha){
      positions.push(r*C(j),0,r*S(j));colors.push(1,1,1,alpha)
    }
    for(let i=0;i<20;i++){
      const a=i*PI/10,b=a+PI/10;
      point(0,0,.86);point(.33,a,.32);point(.33,b,.32);
      point(.33,a,.32);point(1,a,0);point(.33,b,.32);
      point(.33,b,.32);point(1,a,0);point(1,b,0)
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,4));
    return g
  }

  function quay(){
    for(let j=0;j<7;j++){
      let z=(j-3)*.223;
      box(0,-.069,z,1.57,.146,.212,j%2?wood:0x996044,true);
      for(let s of [-1,1])rect(s*.537,.008,z,.035,.036,brass)
    }
    for(let t of [-1,1])for(let s of [-1,1]){
      let x=t*.672,z=s*.669;
      turn(x,0,z,7,[[-.498,.093],[.18,.09,bark],[.211,.093,brass],[.309,.086,wood],[.313,0,ash]])
    }
  }
  function current(){
    for(let j=0;j<4;j++){
      let y=j*.28-.414;
      const p=(x,d)=>[x,0,y+.044*S(x*8+j)+d];
      for(let i=0;i<3;i++){
        const x=-.48+i*.31;
        quad(p(x,0),p(x+.31,0),p(x+.31,i===2?0:.028),p(x,i===0?0:.025),j%2?0xa04739:0x78323a)
      }
    }
  }
  function water(){
    // Uneven ribbons of current, with matching end points on adjoining tiles.
    const p=(i,j)=>[(i-2)*.4,0,(j-3)*1.6/6+(j===0||j===6?0:.097*S(i*PI/2+j*2.09))];
    for(let j=0;j<6;j++)for(let i=0;i<4;i++){
      const c=choose([0x5b1c2a,0x631f2b,0x762232,0x611927,0x541d28]);
      tri(p(i,j),p(i+1,j),p(i,j+1),c);
      tri(p(i+1,j),p(i+1,j+1),p(i,j+1),c,.81)
    }
  }
  function ferry(){
    // Shallow clinker hull with rising stem and stern, a single brass oil lamp.
    for(let j=-4;j<=4;j++){
      let z=j*.231, w=1.366-.043*j*j;
      box(0,-.061,z,w,.109,.219,j%2?0xa36341:wood,true);
      for(let s of [-1,1])rect(s*(w*.5-.118),-.004,z,.038,.038,brass)
    }
    for(let s of [-1,1]){
      const p=(i,k)=>[s*(.693-.0194*i*i)*k,.083+.007*i*i,zAt(i)];
      function zAt(i){return i*.234}
      for(let j=-5;j<5;j++){
        const a=p(j,1),b=p(j+1,1);
        quad(a,b,[b[0]*.72,-.34,b[2]],[a[0]*.72,-.34,a[2]],j%2?wood:bark);
        rod(a,b,.048,brass);
        rod([a[0],a[1]-.089,a[2]],[b[0],b[1]-.089,b[2]],.036,bark)
      }
      box(0,.005,s*1.121,.434,.428,.088,bark);
      box(0,.222,s*1.119,.464,.057,.132,gold);
      box(0,.055,s*.728,.988,.063,.148,wood);
      if(s===1)for(let j=0;j<3;j++)annulus(-.318,.018+j*.028,.438,.209-.036*j,.031,brass,10)
    }
    rod([0,.23,-1.109],[0,.809,-1.109],.039,wood,6);
    turn(0,.79,-1.109,8,[[0,.055],[.139,.174,gold],[.174,.176,brass],[.176,0,ink]])
  }
  function wayRipple(){
    for(let t of [-1,1]){
      const z=t*.44;
      quad([-.19,0,z],[0,0,z-.047],[.19,0,z],[0,0,z+.023],0xcf7650)
    }
  }

  // All tall architectural detail sits beyond the north edge of the walk.
  function doorway(){
    for(let s of [-1,1]){
      const x=s*.994;
      for(let [y,r,h,c] of [[.129,.724,.32,basalt],[.336,.612,.116,ash],[.47,.512,.161,brass],[1.263,.426,1.468,stone],[2.045,.56,.162,ash],[2.191,.691,.133,brass]])box(x,y,0,r,h,r,c);
      box(x,1.262,.219,.328,1.369,.033,basalt);
      for(let j=0;j<6;j++)jewel(x,.709+.217*j,.246,.118,.092,j%2?brass:ash);
      for(let j of [-1,1])box(x+j*.18,1.275,.236,.033,1.426,.054,brass);
      for(let j=0;j<3;j++)box(s*(.709-.112*j),1.93+j*.128,0,.229,.138,.394,stone)
    }
    for(let [y,w,h,d,c] of [[2.32,2.981,.177,.829,wood],[2.514,2.789,.229,.672,stone],[2.674,3.094,.114,.926,brass],[2.829,2.455,.197,.768,basalt],[2.997,1.822,.153,.613,stone],[3.104,1.186,.086,.517,brass]])box(0,y,0,w,h,d,c);
    for(let j=-5;j<=5;j++){
      jewel(.241*j,2.51,.341,.104,.102,copper);
      bead(.244*j,2.802,.109,.101,.251,.213,ash,6)
    }
    for(let j=-2;j<=2;j++)turn(.226*j,3.138,0,6,[[0,.087],[.092,.112,brass],[.296-.04*Math.abs(j),0,gold]]);
    box(0,2.477,.46,.613,.63,.098,soot);
    rosette(0,2.475,.518,.301,gold,12);
    jewel(0,2.475,.524,.076,.074,bone);
    for(let j=0;j<5;j++){
      const h=.056+j*.125;
      box(0,h-.093,.011-j*.218,1.406,.181,.223,j%2?stone:ash);
      rect(0,h,.098-j*.218,1.383,.023,gold)
    }
    box(0,1.327,-1.078,1.631,2.15,.111,ink)
  }
  function doors(){
    for(let s of [-1,1]){
      box(s*.386,1.144,0,.769,2.279,.132,wood);
      for(let j=0;j<5;j++)box(s*(.086+j*.15),1.137,.077,.131,2.11,.036,j%2?bark:soot);
      for(let j=0;j<4;j++){
        const h=j*.524+.276;
        box(s*.385,h,.118,.728,.084,.065,brass);
        for(let i=0;i<4;i++)bead(s*(.096+i*.188),h,.153,.032,.036,.031,gold,5)
      }
    }
    for(let s of [-1,1])rod([s*.713,.405,.185],[-s*.713,1.646,.185],.065,brass,5);
    box(0,1.018,.244,.352,.373,.132,basalt);
    jewel(0,1.02,.314,.144,.138,gold)
  }
  function dawn(){
    box(0,1.317,-.991,1.527,2.014,.044,0xffedbc);
    for(let i=0;i<5;i++){
      const y=.058+.125*i;
      box(0,y-.057,.01-i*.218,1.391,.116,.213,[0xa04f2d,0xcd7645,0xea9d59,0xffcc82,0xffdf97][i]);
      rect(0,y+.005,.098-i*.218,1.376,.037,bone)
    }
    for(let s of [-1,1]){
      box(s*.753,1.117,-.386,.056,2.26,1.158,0xed9546);
      box(s*.787,1.146,.206,.036,1.813,.049,0xffdf84)
    }
  }
  function threshold(){
    for(let s of [-1,1])for(let j=0;j<3;j++)
      rod([0,.022,.357*j-.42],[s*.286,.022,.357*j-.201],.029,gold,4)
  }
  function lightShape(){
    turn(0,0,0,7,[[0,0],[.176,.153,0xff701e],[.351,.103,0xffc92f,.035],[.73,0,0xffed98,-.043]]);
    for(let s of [-1,1])turn(s*.109,0,.016,5,[[0,0],[.124,.082,0xff8a21],[s===1 ? 0.434:.312,0,0xffd056,s*.069]]);
    turn(0,.012,.105,6,[[0,0],[.123,.093,0xffea8e],[.394,0,0xfff5c9,.02]])
  }
  function glowCloud(){
    const pos=[],cols=[];
    for(let j=0;j<18;j++){
      let a=TAU*j/18,b=TAU*(j+1)/18;
      pos.push(0,0,0,C(a),S(a),0,C(b),S(b),0);
      cols.push(1,1,1,.56,1,1,1,0,1,1,1,0)
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(cols,4));
    return g
  }

  // Figures are local to the feet and face +Z, matching the bench yaw.
  function walker(){
    turn(0,0,0,9,[[.405,.179],[.468,.187,0x92331d],[.496,.183,gold],[.656,.128,red],[.702,.136,wood],[.745,.137,gold],[.871,.183,0xdf6d2f],[.936,.153,0xf39a4b],[.974,.072,bark]],0,.78);
    turn(0,1.057,0,8,[[-.112,.075],[-.063,.112,0xa25b38],[.071,.12,0xca8456],[.096,0,wood]]);
    turn(0,1.114,0,10,[[-.024,.122],[.014,.147,bone],[.072,.138,0xd99d55],[.111,.088,cream],[.117,0,gold]],.2,.936);
    for(let s of [-1,1]){
      bead(s*.057,1.054,.099,.016,.013,.011,soot,4);
      bead(s*.124,1.02,0,.017,.028,.017,gold,5)
    }
    rod([-.152,.939,-.073],[.104,.672,-.104],.052,bone);
    box(-.128,.733,-.147,.126,.467,.046,0xd09040);
    for(let j=0;j<3;j++)box(-.128,.516+.034*j,-.172,.129,.017,.012,red);
    rod([.142,.869,.052],[-.129,.688,.087],.037,cream);
    box(.084,.702,-.119,.134,.162,.069,wood);
    jewel(.084,.728,-.158,.026,.026,gold)
  }
  function leg(){
    rod([0,0,0],[0,-.223,.01],.093,0xc78557,6,.079);
    rod([0,-.21,.015],[0,-.409,-.016],.076,cream,6,.044);
    box(0,-.445,.024,.102,.076,.192,bark)
  }
  function arm(){
    rod([0,0,0],[0,-.162,-.018],.083,0xd65728,6,.062);
    rod([0,-.162,-.018],[0,-.302,.096],.058,0xb06842,6,.043);
    bead(0,-.306,.097,.054,.069,.055,0xb26743)
  }
  function carrier(){
    rod([.144,.887,0],[.251,.72,.024],.081,clay,6,.056);
    rod([.251,.72,.024],[.344,.747,.233],.053,0xbc7142,6,.044);
    bead(.344,.747,.233,.062,.049,.065,0xce8751);
    turn(.347,.744,.247,8,[[0,.056],[.079,.146,brass],[.097,.153,gold],[.101,0,coal]],0,.77)
  }
  function soul(){
    turn(0,0,0,7,[[0,0],[.095,.071,0xbd744c,.042],[.236,.084,0xeab678],[.378,.124,0xffdf9e],[.411,0,0xffecbf]]);
    turn(0,.489,0,8,[[-.101,0],[-.048,.086,0xfed693],[.057,.089,0xfff4c9],[.109,0,0xffedc2]]);
    for(let s of [-1,1])rod([s*.094,.352,0],[s*.155,.216,.071],.032,0xfadb95,4,.016)
  }
  function bindings(){
    annulus(0,.014,0,.408,.036,0x985638);
    for(let j=0;j<6;j++){
      const a=j*TAU/6,x=.327*C(a),z=.327*S(a);
      rod([x,0,z],[x,.527,z],.019,0x784634);
      bead(x,.529,z,.036,.08,.036,0xd48038,5)
    }
    annulus(0,.417,0,.343,.033,0xaf693b,12)
  }
  function shroud(){
    turn(0,0,0,9,[[.092,.31],[.454,.217,0x201821],[.82,.182,0x120e18],[1.185,.296,0x211a23],[1.281,.117,0x3a2b2b]],.47,.695);
    for(let i=0;i<9;i++){
      const a=TAU*i/9,b=TAU*(i+1)/9;
      tri([.247*C(a),.475,.175*S(a)],[.247*C(b),.475,.175*S(b)],[.367*C(a+.34),.026+.094*S(i*8)**2,.284*S(a+.34)],i%2?0x31202a:ink)
    }
    turn(0,1.414,0,7,[[-.221,.184],[-.073,.215,0x32212a],[.112,.172,0x211421],[.228,0,0x3c2630,-.072]],.19);
    jewel(0,1.37,.212,.156,.209,0x09070d);
    for(let s of [-1,1]){
      rod([.204*s,1.174,0],[.364*s,.881,.031],.09,0x2a1e29,6,.063);
      rod([.364*s,.881,.031],[.325*s,.43,.161],.067,ink,5,.027);
      for(let j=0;j<3;j++)rod([s*.334,.478,.133],[s*(.279+.051*j),.284,.212],.014,0x774641,3,.006);
      rod([s*.197,1.174,.108],[0,1.001,.157],.017,0x92634a)
    }
  }
  function hunt(){
    for(let s of [-1,1]){
      tri([0,1.246,.238],[s*.171,1.462,.219],[s*.065,1.24,.245],0xf45d23);
      for(let side of [-1,1]){
        tri([s*.287,1.177,side*.116],[s*.097,1.103,side*.16],[s*.493,1.467,side*.107],0xff7a28);
        tri([s*.253,1.174,side*.116],[s*.148,1.005,side*.16],[s*.331,.558,side*.179],0xb42c18)
      }
    }
    for(let j=0;j<4;j++){
      let a=j*PI/2;
      bladeMark(.466*C(a),.032,.466*S(a),a+1.25,.306,.057,0xff7226)
    }
  }
  const travellers=batch('Pilgrims',8,walker),feet=batch('Stride',16,leg),hands=batch('Swing',8,arm),lamps=batch('Hand lamps',8,carrier);
  const lights=batch('Wicks',32,lightShape,unlit);
  const wisps=batch('Souls',12,soul,unlit),cages=batch('Bonds',12,bindings,unlit);
  const freed=batch('Lotus of refuge',12,()=>{lotus(0,.022,0,.474,gold);lotus(0,.027,0,.318,bone);annulus(0,.63,0,.207,.026,gold)},unlit);
  const dust=batch('Fire motes',192,()=>bead(0,0,0,1,1.42,1,0xffffff,4),unlit);
  const shadows=batch('Shades',10,shroud,unlit),seek=batch('Hunting',10,hunt,unlit);
  const eyes=batch('Gaze',10,()=>{for(let s of [-1,1])jewel(s*.056,1.414,.223,.037,.019,0xffffff)},unlit);
  const doorsClosed=batch('Sealed',1,doors),passage=batch('Passage',1,threshold,unlit);
  const daylight=batch('Ascending stair',1,dawn,unlit);
  const boat=batch('Lamp ferry',1,ferry);
  const gleam=batch('Warmth',54,glowCloud(),veil),pool=batch('Reflected fire',42,haze(),veil);
  const fog=batch('Drifting copper',64,haze(),veil);
  const wind=batch('Warning',475,warning,unlit),blades=batch('Sword rain',475,falling,unlit);
  const river=batch('Running water',475,current,unlit);

  function setFloor(f,rows){
    now=null;
    for(const m of land){group.remove(m);m.dispose();m.geometry.dispose()}
    land.length=embers.length=hazards.length=ripples.length=mist.length=0;
    for(const m of moving){m.visible=false;m.count=0}
    floor=f;
    const wide=rows[0].length,high=rows.length,area=wide*high;
    let xx=-1,zz=-1;
    for(let i=0;i<high;i++)if(rows[i].includes('X')){xx=rows[i].indexOf('X');zz=i;break}
    seed=1049+f;
    const slab=fixed('Split flags',area,stoneTile),edging=fixed('Border',area*4,border);
    const seal=fixed('Eight petals',area,bloom),steps=fixed('Descent',area,arrival),gate=fixed('Northern door',1,doorway),vessels=fixed('Fire bowls',area,bowl);
    const walls=f===0?[pillar,ruin,broken].map((build,i)=>fixed('Stepwell '+i,area,build)):null;
    const copse=f===1?[fixed('Ironwood',area,tree),fixed('Swords',area,tree)]:null;
    const litter=f===1?fixed('Bronze litter',area,leafLitter):null;
    const marks=f===1?fixed('Wind bed',area,danger,unlit):null;
    const crags=f===2?fixed('Cliff',area,rock):null;
    const stream=f===2?fixed('Vaitarani',area,water,unlit):null;
    const route=f===2?fixed('Ferry route',area,wayRipple,unlit):null;
    const landing=f===2?fixed('Landings',area,quay):null;
    const t=TILE/1.6;
    const paving=[[0xb6a594,0xb9a797,0xb5a8a1,0xc6b8a8],[0xb28661,0x97674d,0x986c5b,0xbc8863],[0x91797c,0xa1877f,0xae9998,0xa38c8b]][f];
    const dirs=[[0,1],[1,0],[0,-1],[-1,0]];
    const at=(i,j)=>rows[j]?.[i]||'#';
    for(let j=0;j<high;j++)for(let i=0;i<wide;i++){
      const x=(i-(wide-1)/2)*TILE,z=(j-(high-1)/2)*TILE,key=rows[j][i];
      seed=(Math.imul(23791+i*133+517*j,24520171)^((i+5)*(j+3)*81))>>>0;
      let a=Math.floor(random()*4)*PI/2;
      if(key==='#'){
        if(j===zz-1&&Math.abs(i-xx)<=1)continue;
        const northEdge=j===0;
        let scale=.736+.251*random();
        if(walls){
          let h=random(),k=h<.39?0:h<.71?1:2;
          if(northEdge){scale=1.84+random()*1.1;k=i%2}
          put(walls[k],x,0,z,a,t,scale,t,choose([0xcfc1ae,0xffe1bc,0xccc2bf,0xfbe7d6]));
        }
        if(copse){
          put(slab,x,0,z,a,t,1,t,0x674238);
          put(copse[i%2],x,0,z,a,t,northEdge?1.84:scale,t)
        }
        if(crags)put(crags,x,0,z,a,t,northEdge?2.3:scale,t);
        continue
      }
      if(key==='w'||key==='f'){
        put(stream,x,-.22,z,0,t,1,t,choose([0xf8e4dd,0xffe6e5,0xf7d8bd,0xe6c2bb]));
        ripples.push({x,z,p:random()*TAU});
        if(key==='f')put(route,x,-.202,z,at(i+1,j)==='f'||at(i-1,j)==='f'?PI/2:0,t);
        continue
      }
      if(key==='j'){put(landing,x,0,z,at(i+1,j)==='f'||at(i-1,j)==='f'?PI/2:0,t);continue}
      put(slab,x,0,z,a,t,1,t,choose(paving));
      if(key==='S')put(steps,x,.003,z,0,t,1,t);
      if(key==='X'){
        exitX=x;exitZ=z-TILE*.5;
        put(gate,x,0,exitZ-.433,0,1,1,1);
      }
      if(key==='o'){embers.push({x,z});put(vessels,x,0,z)}
      if(key==='b'&&marks){
        hazards.push({x,z,p:random()});put(marks,x,0,z,0,t);
      }
      if(key==='.'&&litter)put(litter,x,0,z,a,t);
      if(key==='.'&&!litter&&random()<.108)put(seal,x,0,z,a,t);
      if(key==='.'||key==='o'){
        for(let k=0;k<4;k++){
          let c=at(i+dirs[k][0],j+dirs[k][1]);
          if(c==='#'||c==='w'||c==='f')put(edging,x,0,z,k*PI/2,t)
        }
      }
    }
    if(f!==0)for(let j=0;j<34;j++)mist.push({x:(random()-.5)*wide*TILE,z:(random()-.5)*high*TILE,p:random()*TAU});
    upload(land)
  }
  function setState(state){now=state}


  function flame(x,y,z,k,p,t){
    let size=k*(.949+.089*S(t*8+p)+.033*S(t*15+p));
    put(lights,x,y,z,p,k,size,k);
    put(gleam,x,y+.22*k,z,0,.779*k,.936*k,1,0xff8126,-.945);
    put(pool,x,.024,z,p,1.786*k,1,1.786*k,0xe6701a);
    for(let j=0;j<3;j++){
      const u=(t*.612+p+j*.331)%1;
      put(dust,x+k*.13*S(p+j+u*4),y+k*(.28+.66*u),z+.134*k*C(p+j),0,.021*k*(1-u),.04*k*(1-u),.021*k*(1-u),gold)
    }
  }
  function frame(t){
    const s=now;
    if(!s)return;
    for(const m of moving)m.count=0;
    const x=exitX,z=exitZ-.433;
    if(!s.open)put(doorsClosed,x,0,z+.118);
    else{
      put(passage,x,0,z+1.146);
      if(floor===2){
        put(daylight,x,0,z);
        put(gleam,x,1,z+.48,0,2.64,2.31,1,0xffcc65,-.74);
        put(pool,x,.032,z+.588,0,1.84,1,3.286,0xffb643);
        for(let j=0;j<21;j++){
          const f=(t*.317+j*.737)%1;
          put(dust,x+.777*S(j*123.45),.273+f*1.948,z+.491+1.277*C(j*624.41)**2,0,.018,.041,.018,bone)
        }
      }else{
        for(let j=0;j<5;j++)put(dust,x,.262+.1*S(t*3+j),z-.035+j*.192,0,.033,.077,.033,gold)
      }
      for(let a of [-1,1])flame(x+a*.991,1.518,z+.299,.484,3+a,t)
    }
    for(let i=0;i<embers.length;i++)if(s.lit[i]){
      const b=embers[i];flame(b.x,.673,b.z,1.064,i*31,t)
    }
    const gust=s.gust||0;
    if(gust>0)for(let i=0;i<hazards.length;i++){
      const b=hazards[i],g=gust>.5?1:gust*2;
      const u=(t*1.93+b.p)%1;
      put(wind,b.x+.328*(u-.5),.055+.056*S(u*PI),b.z,0,.851,.97,.693, gust>.5?0xff7638:rgb.setRGB(.39+.59*g,.14+.56*g,.037+.25*g));
      if(gust>.5){
        const v=((gust-.5)*5.63+b.p)%1;
        put(blades,b.x+.158*S(t*4+i),.295+1.299*(1-v),b.z+.136*C(t*5+i),t*3+b.p*TAU,.789,.818,.789,0xffffff,.154*S(i+t),.29)
      }
    }
    for(let j=0;j<ripples.length;j++){
      const r=ripples[j];
      put(river,r.x+.121*S(r.p+t*.63),-.211+.003*C(t*1.3+r.p),r.z+.153*C(t*.72+r.p),.042*S(t*.622+r.p),.687+.411*S(t*.51+r.p),1,.787,0xffd3ae)
    }
    for(let j=0;j<mist.length;j++){
      let r=mist[j];
      put(fog,r.x+1.39*S(.26*t+r.p),.246+.091*C(t*.58+r.p),r.z,.23*C(r.p),4.696,1,.77+.236*S(t*.29+r.p),floor===1?0x8c4224:0x602731)
    }
    if(s.ferry){
      const boatY=.081+.021*S(t*1.6);
      put(boat,s.ferry.x,boatY,s.ferry.z,0,1,1,1,0xffffff,.015*S(t*1.11));
      flame(s.ferry.x,.948+boatY,s.ferry.z-1.109,.602,4,t)
    }
    for(let i=0;i<s.souls.length&&i<12;i++){
      const a=s.souls[i],home=a.home,free=home||a.free;
      const y=(home ? 0.393:free ? 0.313:.162)+.065*S(t*1.979+i*4);
      put(wisps,a.x,y,a.z,.263*S(i+t),1,free?1:.834,1,home?0xffe188:free?0xfff8f3:0xc4a1b2);
      if(home)put(freed,a.x,0,a.z,t*.347);
      if(!free)put(cages,a.x,0,a.z);
      put(gleam,a.x,y+.314,a.z,0,free ? 0.63:.414,free ? 0.81:.64,1,free?0xffc674:0x925445,-.887);
      if(free)for(let k=0;k<5;k++){
        const p=t*1.767+TAU*k/5+i;
        put(dust,a.x+.228*C(p),y+.276+.277*S(p+.43),a.z+.214*S(p),0,.024,.039,.024,home?gold:bone)
      }
    }
    for(let i=0;i<s.shades.length&&i<10;i++){
      const a=s.shades[i],h=a.hunting,y=.029+.042*S(t*1.633+i),w=h?1.146:1;
      put(shadows,a.x,y,a.z,a.yaw,w,.985,w);
      put(eyes,a.x,y,a.z,a.yaw,w,.985,w,h?0xff4b12:bone);
      if(h){
        put(seek,a.x,y,a.z,a.yaw,w,.985,w);
        put(pool,a.x,.044,a.z,0,.83,1,.83,0xed4814)
      }
    }
    for(let i=0;i<s.people.length&&i<8;i++){
      const a=s.people[i],turn=a.yaw,phase=t*9.24+i*.877,walk=a.moving?S(phase):0;
      const y=.024+(a.moving ? 0.035*walk*walk:.009*S(t*2.88+i))+(s.ferry&&Math.hypot(a.x-s.ferry.x,a.z-s.ferry.z)<.97 ? 0.09:0);
      const c=C(turn),d=S(turn),shade=a.me?0xffffff:0xc0a8b3;
      put(travellers,a.x,y,a.z,turn,1,1,1,shade);
      put(lamps,a.x,y,a.z,turn);
      for(let j=-1;j<=1;j+=2)put(feet,a.x+c*j*.081,y+.465,a.z-d*j*.081,turn,1,1,1,shade,j*walk*.577);
      put(hands,a.x-c*.174,y+.874,a.z+d*.174,turn,1,1,1,shade,walk*.62);
      if(a.lamp>0)flame(a.x+c*.347+d*.247,y+.841,a.z-d*.347+c*.247,.112+.373*a.lamp,i+1,t)
    }
    upload(moving)
  }
  return {group,mood:f=>moods[f],setFloor,setState,frame}
}
// NARAKA LOOK END
