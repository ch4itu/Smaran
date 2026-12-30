import torch,json,time,math,random,sys,os,ctypes
from transformers import AutoModelForCausalLM
from tokenizers import Tokenizer
from lora import wrap,merge
SRC,OUT,DATA,LR,STEPS=sys.argv[1],sys.argv[2],sys.argv[3],float(sys.argv[4]),int(sys.argv[5]);T=Tokenizer.from_file('slim/tokenizer.json');E=lambda s:T.encode(s,add_special_tokens=False).ids
U=lambda q:f"<|im_start|>user\n{q}<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n"
def enc(x):
    p=E((f"<|im_start|>system\n{x['s']}<|im_end|>\n" if x['s'] else '')+"".join(f"<|im_start|>user\n{a}<|im_end|>\n<|im_start|>assistant\n{b}<|im_end|>\n" for a,b in x['h'])+U(x['q']));r=E(x['a']+"<|im_end|>\n");return p+r,len(p)
if __name__=='__main__':
    D=json.load(open(DATA));random.Random(5).shuffle(D);D=[e for e in map(enc,D) if len(e[0])<=520];B=8;N=min(STEPS,len(D)//B);print('examples',len(D),'steps',N,'avg',sum(len(d[0]) for d in D)/len(D),flush=True)
    m=AutoModelForCausalLM.from_pretrained(SRC,dtype=torch.bfloat16,attn_implementation='sdpa');m.config.use_cache=False;torch.manual_seed(1);P=wrap(m);m.train();o=torch.optim.AdamW(P,lr=LR,weight_decay=.01,betas=(.9,.98));lc=ctypes.CDLL('libc.so.6');S0=0
    if os.path.exists(OUT+'.pt'):
        c=torch.load(OUT+'.pt');S0=c['i']+1
        for p,q in zip(P,c['p']):p.data.copy_(q)
        o.load_state_dict(c['o'])
    t0=time.time();ema=None
    for i in range(S0,N):
        b=sorted(D[i*B:i*B+B],key=lambda d:len(d[0]));tot=sum(len(x)-k for x,k in b);lv=0;mb=[]
        for d in b:
            if mb and len(d[0])*(len(mb[-1])+1)<=640:mb[-1].append(d)
            else:mb.append([d])
        for g in o.param_groups:g['lr']=LR*min(1,(i+1)/20)*(.05+.95*.5*(1+math.cos(math.pi*i/N)))
        for u in mb:
            L=max(len(x) for x,_ in u);X=torch.zeros(len(u),L,dtype=torch.long);Y=torch.full((len(u),L),-100);A=torch.zeros(len(u),L,dtype=torch.long)
            for j,(x,k) in enumerate(u):X[j,:len(x)]=torch.tensor(x);A[j,:len(x)]=1;Y[j,k:len(x)]=torch.tensor(x[k:])
            h=m.model(input_ids=X,attention_mask=A).last_hidden_state[:,:-1];k=Y[:,1:]!=-100;l=torch.nn.functional.cross_entropy(m.lm_head(h[k]).float(),Y[:,1:][k],reduction='sum')/tot;l.backward();lv+=l.item()
        torch.nn.utils.clip_grad_norm_(P,1.);o.step();o.zero_grad(set_to_none=True);ema=lv if ema is None else .95*ema+.05*lv
        if i%2==0:lc.malloc_trim(0)
        if i%20==0:print(i,round(ema,3),round((time.time()-t0)/(i-S0+1),2),'s/step',int(open('/proc/self/statm').read().split()[1])*4//1024,'MB',flush=True)
        if i and i%50==0:torch.save(dict(i=i,p=[p.data for p in P],o=o.state_dict()),OUT+'.pt')
    merge(m);m.save_pretrained(OUT);print('DONE',time.time()-t0,flush=True)
