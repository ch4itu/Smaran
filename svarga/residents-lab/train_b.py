import torch,json,time,math,random,sys
from transformers import AutoModelForCausalLM,AutoTokenizer
tk=AutoTokenizer.from_pretrained('small');m=AutoModelForCausalLM.from_pretrained('tuned',dtype=torch.float32);m.config.use_cache=False
D=json.load(open('train2.json'));E=lambda s:tk(s,add_special_tokens=False).input_ids
def enc(s):
    x=E(f"<|im_start|>system\n{s['card']}<|im_end|>\n");y=[-100]*len(x)
    for k,q,a,_ in s['qa']:
        p=E(f"<|im_start|>user\n{q}<|im_end|>\n<|im_start|>assistant\n");r=E(f"{a}<|im_end|>")+E("\n")
        x+=p+r;y+=[-100]*len(p)+r[:-1]+[-100]
    return x,y
D=[enc(s) for s in D];print('avg len',sum(len(x) for x,_ in D)/len(D),flush=True)
N=int(sys.argv[1]);B=6;LR=1.8e-4;W=25
dec=[p for p in m.parameters() if p.dim()>1];nd=[p for p in m.parameters() if p.dim()<=1]
o=torch.optim.AdamW([dict(params=dec,weight_decay=.01),dict(params=nd,weight_decay=0)],lr=LR,betas=(.9,.98))
t0=time.time();ema=None;m.train();import resource,ctypes;lc=ctypes.CDLL('libc.so.6')
for i in range(N):
    b=D[i*B:(i+1)*B];tot=sum(sum(t!=-100 for t in y[1:]) for _,y in b)
    for g in o.param_groups: g['lr']=LR*min(1,(i+1)/W)*(.05+.95*.5*(1+math.cos(math.pi*i/N)))
    lv=0
    for q in range(0,B,3):
        bb=b[q:q+3];L=(max(len(x) for x,_ in bb)+63)//64*64
        X=torch.tensor([x+[2]*(L-len(x)) for x,_ in bb]);Y=torch.tensor([y+[-100]*(L-len(y)) for _,y in bb])
        with torch.autocast('cpu',dtype=torch.bfloat16):
            h=m.model(input_ids=X).last_hidden_state[:,:-1];k=Y[:,1:]!=-100;lg=m.lm_head(h[k])
        l=torch.nn.functional.cross_entropy(lg.float(),Y[:,1:][k],reduction='sum')/tot;l.backward();lv+=l.item()
    torch.nn.utils.clip_grad_norm_(m.parameters(),1.);o.step();o.zero_grad(set_to_none=True)
    ema=lv if ema is None else .95*ema+.05*lv
    if i%10==0: lc.malloc_trim(0)
    if i%20==0: print(int(open('/proc/self/statm').read().split()[1])*4//1024,'MB',i,round(lv,3),round(ema,3),round((time.time()-t0)/(i+1),2),'s/step',flush=True)
    if i and i%100==0: m.save_pretrained('tuned2')
m.save_pretrained('tuned2');tk.save_pretrained('tuned2');print('DONE',time.time()-t0,flush=True)
