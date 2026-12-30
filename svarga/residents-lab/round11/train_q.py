import torch,json,time,math,random,sys,ctypes
from transformers import AutoModelForCausalLM,AutoTokenizer
SRC,OUT,DATA,LR=sys.argv[1],sys.argv[2],sys.argv[3],float(sys.argv[4]);LIM=int(sys.argv[5]) if len(sys.argv)>5 else 10**9
tk=AutoTokenizer.from_pretrained('../small');E=lambda s:tk(s,add_special_tokens=False).input_ids
m=AutoModelForCausalLM.from_pretrained(SRC,dtype=torch.float32,attn_implementation='sdpa');m.config.use_cache=False
U=lambda q:f"<|im_start|>user\n{q}<|im_end|>\n<|im_start|>assistant\n"
def enc(s):
    """card, then independent branches: each branch sees the card and itself only"""
    x=E(f"<|im_start|>system\n{s['card']}<|im_end|>\n");P=len(x);y=[-100]*P;pos=list(range(P));g=[0]*P
    for n,(k,prev,q,a,about) in enumerate(s['b'],1):
        p=E((f"<|im_start|>system\n{about}<|im_end|>\n" if about else '')+(U(prev[0])+prev[1]+"<|im_end|>\n" if prev else '')+U(q));r=E(a+"<|im_end|>")
        x+=p+r;y+=[-100]*len(p)+r;pos+=range(P,P+len(p)+len(r));g+=[n]*(len(p)+len(r))
    return x,y,pos,g
def batch(bb):
    L=(max(len(b[0]) for b in bb)+63)//64*64;X=torch.full((len(bb),L),2);Y=torch.full((len(bb),L),-100);Q=torch.zeros((len(bb),L),dtype=torch.long);M=torch.zeros((len(bb),1,L,L),dtype=torch.bool);T=torch.tril(torch.ones(L,L,dtype=torch.bool))
    for i,(x,y,p,g) in enumerate(bb):
        n=len(x);X[i,:n]=torch.tensor(x);Y[i,:n]=torch.tensor(y);Q[i,:n]=torch.tensor(p);G=torch.full((L,),-1);G[:n]=torch.tensor(g)
        M[i,0]=T&((G[:,None]==G[None])|((G[None]==0)&(G[:,None]>0)))
    return X,Y,Q,M
def q4(x):
    """exactly what the 4-bit file will hold (GGUF Q4_0: blocks of 32, one scale each)"""
    b=x.reshape(-1,32);k=b.abs().argmax(1,keepdim=True);d=b.gather(1,k)/-8;v=torch.where(d==0,0.,1/d)
    return (((b*v+8.5).trunc().clamp(0,15)-8)*d.half().float()).reshape(x.shape)
if __name__=='__main__':
    D=json.load(open(DATA))
    if LR==0: # proof that branches equal separate prompts
        m.eval();worst=0;pick=[s for s in D if any(b[1] for b in s['b'])][:3]+D[:3] # some with an earlier exchange
        for s in pick:
            X,Y,Q,M=batch([enc(s)])
            with torch.no_grad():
                A=m(input_ids=X,position_ids=Q,attention_mask=M).logits[0];x,y,p,g=enc(s);G=torch.tensor(g);P=g.count(0)
                for n in range(1,len(s['b'])+1):
                    o=enc(dict(card=s['card'],b=[s['b'][n-1]]));B=m(input_ids=torch.tensor([o[0]])).logits[0,P:];worst=max(worst,(A[:len(g)][G==n]-B).abs().max().item())
        print('largest difference from separate prompts',worst);assert worst<1e-3
        sys.exit()
    random.Random(7).shuffle(D);N=min(len(D)//6,LIM)
    def fit(s):
        while True:
            e=enc(s)
            if len(e[0])<=640 or len(s['b'])<2: return e
            s=dict(card=s['card'],b=s['b'][:-1])
    D=[fit(s) for s in D[:N*6]];print('longest',max(len(d[0]) for d in D),'cards used',len(D),'steps',N,'avg len',sum(len(d[0]) for d in D)/len(D),flush=True)
    dec=[p for p in m.parameters() if p.dim()>1];nd=[p for p in m.parameters() if p.dim()<=1]
    small=[p for n,p in m.named_parameters() if p.dim()>1 and 'embed' not in n];full={p:torch.empty_like(p) for p in small}
    o=torch.optim.AdamW([dict(params=dec,weight_decay=.01),dict(params=nd,weight_decay=0)],lr=LR,betas=(.9,.98));lc=ctypes.CDLL('libc.so.6');t0=time.time();ema=None;m.train()
    import os;S0=int(open(OUT+'.step').read())+1 if os.path.exists(OUT+'.step') else 0
    for i in range(S0,N):
        b=D[i*6:i*6+6];b.sort(key=lambda d:len(d[0]));tot=sum(sum(t!=-100 for t in d[1]) for d in b);lv=0
        for g in o.param_groups: g['lr']=LR*min(1,(i-S0+1)/(25 if not S0 else 8))*(.03+.97*.5*(1+math.cos(math.pi*i/N)))
        with torch.no_grad(): # work with the shrunk weights, correct the full ones
            for p in small: full[p].copy_(p.data);p.data.copy_(q4(p.data))
        for q in (0,2,4):
            X,Y,Q,M=batch(b[q:q+2])
            with torch.autocast('cpu',dtype=torch.bfloat16):
                h=m.model(input_ids=X,position_ids=Q,attention_mask=M).last_hidden_state[:,:-1];k=Y[:,1:]!=-100;lg=m.lm_head(h[k])
            l=torch.nn.functional.cross_entropy(lg.float(),Y[:,1:][k],reduction='sum')/tot;l.backward();lv+=l.item()
        with torch.no_grad():
            for p in small: p.data.copy_(full[p])
        torch.nn.utils.clip_grad_norm_(m.parameters(),1.);o.step();o.zero_grad(set_to_none=True);ema=lv if ema is None else .96*ema+.04*lv
        if i%2==0: lc.malloc_trim(0)
        if i%20==0: print(i,round(ema,3),round((time.time()-t0)/(i-S0+1),2),'s/step',int(open('/proc/self/statm').read().split()[1])*4//1024,'MB',flush=True)
        if i and i%40==0: m.save_pretrained(OUT);open(OUT+'.step','w').write(str(i))
    m.save_pretrained(OUT);print('DONE',time.time()-t0,flush=True)
