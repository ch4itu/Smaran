import torch,math
from torch import nn
class Lo(nn.Module):
    def __init__(s,l,r,al):
        super().__init__();s.l=l;s.a=nn.Parameter(torch.randn(r,l.in_features)/math.sqrt(r));s.b=nn.Parameter(torch.zeros(l.out_features,r));s.k=al/r
    def forward(s,x):return s.l(x)+(((x.float()@s.a.T)@s.b.T)*s.k).to(x.dtype)
def wrap(m,r=16,al=32,names=('q_proj','v_proj','k_proj','o_proj','gate_proj','up_proj','down_proj')):
    for p in m.parameters():p.requires_grad=False
    P=[]
    for n,c in list(m.named_modules()):
        for k,l in list(c.named_children()):
            if k in names and isinstance(l,nn.Linear):x=Lo(l,r,al);setattr(c,k,x);P+=[x.a,x.b]
    return P
def merge(m):
    for n,c in list(m.named_modules()):
        for k,l in list(c.named_children()):
            if isinstance(l,Lo):l.l.weight.data=(l.l.weight.data.float()+l.b.data@l.a.data*l.k).to(l.l.weight.dtype);setattr(c,k,l.l)
