//! Carrom physics and rules in whole numbers. carrom/src/sim.js is the same code in JavaScript and must stay equal
//! to the last bit: programs/carrom/check compares the two over whole games.
// 1 cm = 65536 units. 1 tick = 1/1920 s. speed s = units/tick * 256. direction u is Q14.
pub const N: usize = 20; // 0 = striker, 1 = queen, 2..19 coins
pub const CM: i64 = 65536;
pub const HALF: i64 = 37 * CM; // a full 74 cm board, with coins, striker and pockets in their real sizes
pub const CORNER: i64 = 30 * CM; // no pocket reaches closer to the middle than this
pub const RC: i64 = 114688;   // 1.75 cm: coins, striker and pockets are a tenth larger than real, to be easy to see on a phone
pub const RS: i64 = 148767;   // 2.27 cm
pub const PC: i64 = HALF - 160563; // pocket centre
pub const PR2: i64 = 160563 * 160563;
pub const STEP: i64 = 65536;  // no disc moves more than 1 cm per step
pub const DEC: i64 = 319;     // friction: about 70 cm/s2
pub const LINE_Y: i64 = 1664614; // the striker line, 25.4 cm from the centre
pub const LINE_X: i64 = 22 * CM;   // and how far along it the striker may stand
pub const S_MIN: i64 = 262144;   // 30 cm/s
pub const S_MAX: i64 = 3495253;  // 400 cm/s
#[inline(always)] fn isqrt(n: u64, start: u64) -> u64 { // start >= root
    let mut r = start; if r == 0 { return 0 }
    loop { let q = (r + n / r) >> 1; if q >= r { return r } r = q; }
}
#[inline(always)] fn sdiv(a: i64, b: i64) -> i64 { if a < 0 { -(((-a) as u64 / b as u64) as i64) } else { (a as u64 / b as u64) as i64 } }
#[inline(always)] fn abs(a: i64) -> i64 { if a < 0 { -a } else { a } }

pub const SKIN: i64 = 4*CM;            // neighbour list margin
pub const LIM: i64 = (3*CM/2) << 8;    // re-anchor after 1.5 cm of travel (0.5 cm spare each)
#[derive(Clone, Copy)] #[repr(C)]
pub struct Disc { pub x:i64, pub y:i64, pub s:i64, pub ux:i64, pub uy:i64, pub ax:i64, pub ay:i64, pub t:i64, pub row:u64 }
const Z: Disc = Disc{x:0,y:0,s:0,ux:0,uy:0,ax:0,ay:0,t:0,row:0};
#[repr(C)]
pub struct Sim { pub d:[Disc;N], pub alive:u32, pub steps:u32, pub hits:u32, pub dirty:u32, pub pad:u64 }
static DB:[u8;32]=[0,1,28,2,29,14,24,3,30,22,20,15,25,17,4,8,31,27,13,23,21,19,16,7,26,12,18,6,11,5,10,9];
#[inline(always)] fn low(b:u64)->usize { let i=(((b&b.wrapping_neg()).wrapping_mul(0x077CB531)&0xffff_ffff)>>27) as usize; unsafe{*DB.get_unchecked(i) as usize} }
#[inline(always)] fn setv(d:&mut Disc, vx:i64, vy:i64) {
    let s=isqrt((vx*vx+vy*vy) as u64,(abs(vx)+abs(vy)) as u64) as i64;
    d.s=s; if s>0 { d.ux=sdiv(vx<<14,s); d.uy=sdiv(vy<<14,s); }
}
pub const PARK:i64=1000*CM;
const D:i64=2*RC+2; const H:i64=198648;
pub static P:[(i64,i64);19]=[(0,0),(D,0),(-D,0),(D/2,H),(-D/2,H),(D/2,-H),(-D/2,-H),(2*D,0),(-2*D,0),(D,2*H),(-D,2*H),(D,-2*H),(-D,-2*H),(0,2*H),(0,-2*H),(D+D/2,H),(-D-D/2,H),(D+D/2,-H),(-D-D/2,-H)];
/// coins alternate round the queen: discs 1 queen, 2 5 7-13 white, 3 4 6 14-19 black
pub const WHITE:u32=1<<2|1<<5|1<<7|1<<8|1<<9|1<<10|1<<11|1<<12|1<<13;
pub const BLACK:u32=1<<3|1<<4|1<<6|1<<14|1<<15|1<<16|1<<17|1<<18|1<<19;
impl Sim {
    #[inline(always)] fn at(&mut self,i:usize)->&mut Disc { unsafe{self.d.get_unchecked_mut(i)} }
    pub fn rack(&mut self) {
        self.d=[Z;N]; self.alive=(1<<N)-2; self.steps=0; self.hits=0; self.pad=0;
        let mut i=0; while i<19 { self.d[i+1].x=P[i].0; self.d[i+1].y=P[i].1; i+=1 }
        self.d[0].x=PARK; i=0; while i<N { self.d[i].ax=self.d[i].x; self.d[i].ay=self.d[i].y; i+=1 }
        self.dirty=(1<<N)-1;
    }
    /// 0: a legal stroke in any direction, 1: off the line or out of range, 2: a coin stands there
    pub fn check(&self,seat:usize,x:i64,ux:i64,uy:i64,s:i64)->u8 {
        if abs(ux)>16400||abs(uy)>16400 {return 1}
        let n=ux*ux+uy*uy-16384*16384;
        if abs(x)>LINE_X || s<S_MIN || s>S_MAX || abs(n)>40000 {return 1}
        let y= if seat==0 {-LINE_Y} else {LINE_Y};
        if self.clear(x,y,RS+RC) {0} else {2}
    }
    /// The board as the next chair sees it: `k` quarter turns. Only at rest, with the striker off the board.
    pub fn turned(&mut self,k:usize) {
        let mut n=0; while n<k { let mut i=1; while i<N { if self.alive>>i&1!=0 { let d=&mut self.d[i]; let x=d.x; d.x=d.y; d.y= -x; d.ax=d.x; d.ay=d.y } i+=1 } n+=1 }
        if k>0 { self.dirty=(1<<N)-1; }
    }
    fn clear(&self,x:i64,y:i64,sum:i64)->bool {
        let mut i=1; while i<N { if self.alive>>i&1!=0 { let dx=self.d[i].x-x; let dy=self.d[i].y-y; if dx*dx+dy*dy<sum*sum {return false} } i+=1 }
        true
    }
    pub fn strike(&mut self,seat:usize,x:i64,ux:i64,uy:i64,s:i64) {
        self.alive|=1; let d=&mut self.d[0]; d.x=x; d.y= if seat==0 {-LINE_Y} else {LINE_Y}; d.ux=ux; d.uy=uy; d.s=s;
        self.steps=0; self.hits=0; self.dirty|=1;
    }
    /// a pocketed coin returns to the centre, or the nearest open spot of the opening pattern
    pub fn put_back(&mut self,i:usize) {
        let (mut x,mut y)=(0,0); let mut m=2;
        'find: while m<8 { let mut k=0; while k<19 { let (a,b)=((P[k].0*m)>>1,(P[k].1*m)>>1); if self.clear(a,b,2*RC) { x=a; y=b; break 'find } k+=1 } m+=1 }
        let d=&mut self.d[i]; d.x=x; d.y=y; d.s=0; self.alive|=1<<i; self.dirty|=1<<i;
    }
    // rebuild disc k's neighbour bits. bit j is kept only in the lower index's row
    #[inline(never)] fn anchor(&mut self,k:usize) {
        let d=self.at(k); let (x,y)=(d.x,d.y); d.ax=x; d.ay=y; d.t=0;
        let r= if k==0 {RS+RC+SKIN} else {2*RC+SKIN}; let bk=1u64<<k;
        let mut i=0;
        while i<k {
            let r= if i==0 {RS+RC+SKIN} else {r}; let o=self.at(i);
            let near=((o.ax-x+r) as u64)<=(2*r) as u64 && ((o.ay-y+r) as u64)<=(2*r) as u64;
            if near { o.row|=bk } else { o.row&=!bk } i+=1;
        }
        let mut row=0u64; i=k+1; let mut b=bk<<1;
        while i<N { let o=self.at(i);
            if ((o.ax-x+r) as u64)<=(2*r) as u64 && ((o.ay-y+r) as u64)<=(2*r) as u64 { row|=b } b<<=1; i+=1 }
        self.at(k).row=row;
    }
    #[inline(never)] fn collide(&mut self,i:usize,j:usize,dx:i64,dy:i64,sum:i64,d2:i64) {
        let d=isqrt(d2 as u64,sum as u64) as i64; if d==0 {return}
        let (a,b)=unsafe{ let p=self.d.as_mut_ptr(); (&mut *p.add(i),&mut *p.add(j)) };
        let vix=(a.ux*a.s)>>14; let viy=(a.uy*a.s)>>14; let vjx=(b.ux*b.s)>>14; let vjy=(b.uy*b.s)>>14;
        let wx=vix-vjx; let wy=viy-vjy;
        let w=isqrt((wx*wx+wy*wy) as u64,(abs(wx)+abs(wy)) as u64) as i64;
        let mut nx=0; let mut ny=0; let mut hit=false;
        if w>0 {
            let hx=sdiv(wx<<14,w); let hy=sdiv(wy<<14,w); let p=(dx*hx+dy*hy)>>14;
            if p>0 { // wind back along the relative path to the moment of first contact
                let cx=dx-((p*hx)>>14); let cy=dy-((p*hy)>>14); let r2=sum*sum-cx*cx-cy*cy;
                if r2>0 { let l=isqrt(r2 as u64,sum as u64) as i64;
                    nx=sdiv((cx+((l*hx)>>14))<<14,sum); ny=sdiv((cy+((l*hy)>>14))<<14,sum); hit=true; }
            }
        }
        if !hit { nx=sdiv(dx<<14,d); ny=sdiv(dy<<14,d); }
        let half=(sum-d+1)>>1; let (px,py)=((nx*half)>>14,(ny*half)>>14);
        a.x-=px; a.y-=py; b.x+=px; b.y+=py;
        a.t+=(half+2)<<8; b.t+=(half+2)<<8;
        if a.t>LIM {self.dirty|=1<<i} if b.t>LIM {self.dirty|=1<<j}
        if !hit {return}
        let vn=(wx*nx+wy*ny)>>14; if vn<=0 {return}
        self.hits+=1;
        let (ki,kj)= if i==0 {(2088,5694)} else {(3891,3891)};
        let p=(vn*ki)>>12; let q=(vn*kj)>>12;
        setv(a,vix-((p*nx)>>14),viy-((p*ny)>>14)); setv(b,vjx+((q*nx)>>14),vjy+((q*ny)>>14));
    }
    /// Runs until everything rests (true), or until about `max` units of work are done (false; call again to go on).
    /// A unit is close to 40 compute units: a step costs 20, a moving disc 4, a hit 20.
    pub fn run(&mut self,max:u32)->bool {
        let mut left=max as i32;
        loop {
            let mut vm=0; for d in self.d.iter() { if d.s>vm {vm=d.s} }
            if vm==0 {return true} if left<=0 {return false} self.steps+=1; let hits=self.hits;
            let mut k=5; while k>0 && (vm<<k)>STEP*256 {k-=1}
            let dv=DEC<<k; let sh=22-k; let mut moving=0u64; let mut dirty=self.dirty as u64;
            let mut i=0; let mut bit=1u64;
            while i<N {
                let d=unsafe{self.d.get_unchecked_mut(i)}; let s=d.s;
                if s>0 {
                    let mut x=d.x+((d.ux*s)>>sh); let mut y=d.y+((d.uy*s)>>sh);
                    let ns= if s>dv {s-dv} else {0}; d.s=ns;
                    d.t+=(s<<k)+512; if d.t>LIM {dirty|=bit}
                    let lim=HALF-if i==0 {RS} else {RC};
                    if ((x+lim) as u64)>(2*lim) as u64 || ((y+lim) as u64)>(2*lim) as u64 || (abs(x)>CORNER && abs(y)>CORNER) {
                        let (ax,ay)=(abs(x),abs(y));
                        if ax>CORNER && ay>CORNER && (ax-PC)*(ax-PC)+(ay-PC)*(ay-PC)<PR2 {
                            self.alive&=!(bit as u32); d.s=0; d.x=PARK+100*CM*i as i64; d.y=0; dirty|=bit; i+=1; bit<<=1; continue;
                        }
                        if ax>lim||ay>lim {
                            let mut vx=(d.ux*ns)>>14; let mut vy=(d.uy*ns)>>14;
                            if ax>lim { let o=2*lim-ax; if x>0 {x=o; if vx>0 {vx=-((vx*3)>>2)}} else {x=-o; if vx<0 {vx=((-vx)*3)>>2}} }
                            if ay>lim { let o=2*lim-ay; if y>0 {y=o; if vy>0 {vy=-((vy*3)>>2)}} else {y=-o; if vy<0 {vy=((-vy)*3)>>2}} }
                            setv(d,vx,vy);
                        }
                    }
                    d.x=x; d.y=y; if d.s>0 {moving|=bit} left-=4;
                }
                i+=1; bit<<=1;
            }
            self.dirty=0;
            while dirty!=0 { let k=low(dirty); dirty&=dirty-1; self.anchor(k) }
            self.pairs(moving); left-=20+20*(self.hits-hits) as i32;
        }
    }
    #[inline(always)] fn pairs(&mut self,mut moving:u64) {
        let mut i=0; let mut bi=1u64;
        while i<N-1 {
            let di=unsafe{*(self.d.as_ptr().add(i)) as Disc}.row; // row only
            let mut b= if moving&bi!=0 {di} else {di&moving};
            if b!=0 {
                let sum= if i==0 {RS+RC} else {2*RC};
                let (mut x,mut y)={let d=self.at(i);(d.x,d.y)};
                while b!=0 {
                    let j=low(b); let low_b=b&b.wrapping_neg(); b^=low_b;
                    let o=self.at(j); let dx=o.x-x;
                    if ((dx+sum) as u64)<=(2*sum) as u64 { let dy=o.y-y;
                        if ((dy+sum) as u64)<=(2*sum) as u64 { let d2=dx*dx+dy*dy;
                            if d2<=sum*sum {
                                self.collide(i,j,dx,dy,sum,d2);
                                let d=self.at(i); x=d.x; y=d.y; let si=d.s; let sj=self.at(j).s;
                                if si>0 {moving|=bi} else {moving&=!bi} if sj>0 {moving|=low_b} else {moving&=!low_b}
                                let rest=di&!(low_b|(low_b-1)); b= if si>0 {rest} else {rest&moving};
                            } } }
                }
            }
            i+=1; bi<<=1;
        }
    }
    pub fn hash(&self)->u32 {
        let mut h:u32=2166136261; for d in self.d.iter() { h=(h^(d.x as i32 as u32)).wrapping_mul(16777619); h=(h^(d.y as i32 as u32)).wrapping_mul(16777619); }
        (h^self.alive).wrapping_mul(16777619)
    }
}

pub const R_FOUL:u32=1;       // the striker was pocketed
pub const R_COVERED:u32=2;    // the queen is covered
pub const R_QUEEN_BACK:u32=4; // the queen returned
pub const R_AGAIN:u32=8;      // the same player goes again
pub const R_PENDING:u32=16;   // the queen was pocketed and must be covered next
pub const R_PAID:u32=32;      // a coin returned as a penalty
pub const R_EARLY:u32=64;     // a last coin returned: the queen was not covered
pub const R_TIMEOUT:u32=128;
pub struct State { pub queen:u8, pub owed:u8, pub white:bool, pub seat:u8 }
pub struct Out { pub potted:u32, pub result:u32, pub winner:u8, pub hash:u32 }
/// After a stroke by st.seat comes to rest: `before` are the discs that were on the board.
pub fn rules(m:&mut Sim,before:u32,st:&mut State)->Out {
    let hash=m.hash(); let potted=(before|1)&!m.alive; let p=st.seat;
    if m.alive&1!=0 { m.alive&=!1; }
    let d=&mut m.d[0]; d.x=PARK; d.y=0; d.s=0; m.dirty|=1;
    let (mine,theirs)= if st.white {(WHITE,BLACK)} else {(BLACK,WHITE)};
    let (own,q,foul,pending)=(potted&mine,potted&2!=0,potted&1!=0,st.queen==2+p);
    let mut r=0;
    if foul {
        r|=R_FOUL; let mut i=2; while i<N { if own>>i&1!=0 { m.put_back(i) } i+=1 }
        if st.owed<9 {st.owed+=1}
        if q||pending { m.put_back(1); st.queen=255; r|=R_QUEEN_BACK }
    } else if own!=0 {
        r|=R_AGAIN; if q||pending { st.queen=p; r|=R_COVERED }
    } else if q { st.queen=2+p; r|=R_AGAIN|R_PENDING }
    else if pending { m.put_back(1); st.queen=255; r|=R_QUEEN_BACK }
    while st.owed>0 { if back_one(m,mine) { st.owed-=1; r|=R_PAID } else { break } }
    let mut winner=255u8; let covered=st.queen<2;
    if m.alive&mine==0 {
        if covered { winner=p } else { back_one(m,mine); r=(r|R_EARLY)&!R_AGAIN; if st.queen==2+p { m.put_back(1); st.queen=255; r|=R_QUEEN_BACK } }
    }
    if winner==255 && m.alive&theirs==0 {
        if covered { winner=1-p } else { back_one(m,theirs); r=(r|R_EARLY)&!R_AGAIN; if st.queen==2+p { m.put_back(1); st.queen=255; r|=R_QUEEN_BACK } }
    }
    Out{potted,result:r,winner,hash}
}
fn back_one(m:&mut Sim,mask:u32)->bool { let mut i=2; while i<N { if mask>>i&1!=0 && m.alive>>i&1==0 { m.put_back(i); return true } i+=1 } false }
