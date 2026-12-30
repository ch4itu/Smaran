# the lessons at a chosen strength, on any word list: blend.py <ids.json> <strength> <outdir> [lora.pt]
import json,torch,sys,os
from safetensors.torch import load_file,save_file
ids=json.load(open(sys.argv[1]));k=float(sys.argv[2]);out=sys.argv[3];w=load_file('q/model.safetensors');w.pop('lm_head.weight',None);w['model.embed_tokens.weight']=w['model.embed_tokens.weight'][ids].clone()
P=torch.load(sys.argv[4] if len(sys.argv)>4 else 't1.pt')['p'];names=[]
for i in range(28):
    for g,l in(('self_attn',('q_proj','k_proj','v_proj','o_proj')),('mlp',('gate_proj','up_proj','down_proj'))):
        for n in l:names.append(f'model.layers.{i}.{g}.{n}.weight')
assert len(names)*2==len(P)
for j,n in enumerate(names):
    a,b=P[2*j].float(),P[2*j+1].float();assert a.shape[1]==w[n].shape[1] and b.shape[0]==w[n].shape[0],n;w[n]=(w[n].float()+k*2*(b@a)).to(torch.bfloat16)
os.makedirs(out,exist_ok=True);save_file(w,out+'/model.safetensors',{'format':'pt'})
