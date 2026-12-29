import torch,json,sys,glob
sys.path.insert(0,'.')
from transformers import AutoModel,AutoTokenizer
from more10 import S10
from gen10 import I
from more8 import Q as Q8
from more9 import Q as Q9
import re
talk=json.load(open('talk.json'));tq=[o['question'] for o in talk]
fill=lambda q:re.sub(r'\{(\w+)\}',lambda m:dict(f='Paula',x='Felix',n='Max',m='sad',p='Wonder Pier',d='Playfield',h='Jade Orchard',z='Pearl Atoll',w='your work',aj='a baker').get(m[1],'it'),q)
bank=[(q,'t%d'%i) for i,(l,a) in enumerate(S10) for q in l];city=[(fill(q),k) for k,v in I.items() for q in v[0] if q]+[(fill(q),k) for D in(Q8,Q9) for k,l in D.items() for q in l]
ALL=bank+city;print(len(bank),len(city))
for name in('sentence-transformers/all-MiniLM-L6-v2','BAAI/bge-small-en-v1.5'):
    tk=AutoTokenizer.from_pretrained(name);m=AutoModel.from_pretrained(name).eval();print(name,sum(p.numel() for p in m.parameters())/1e6,'M')
    def emb(l):
        o=[]
        for i in range(0,len(l),64):
            x=tk(l[i:i+64],padding=True,truncation=True,return_tensors='pt')
            with torch.no_grad(): h=m(**x).last_hidden_state
            k=x.attention_mask[...,None].float();v=h[:,0] if 'bge' in name else (h*k).sum(1)/k.sum(1);o.append(torch.nn.functional.normalize(v,dim=1))
        return torch.cat(o)
    A=emb([q for q,_ in ALL]);t=A[:len(bank)]@A[:len(bank)].T;t.fill_diagonal_(-1);j=t.argmax(1);print('small-talk bank, leave one out %.2f'%(sum(bank[a][1]==bank[b][1] for a,b in enumerate(j.tolist()))/len(bank)))
    s=emb(tq)@A.T;v,k=s.topk(1,1)
    for q,a,b in zip(tq,v[:,0].tolist(),k[:,0].tolist()): print('  ',round(a,2),q,'~',ALL[b][0],'['+ALL[b][1]+']')
    # does ordinary city talk stay out of small talk? questions from the three exams, none in the bank
    ex=[o['question'] for f in('exam1','exam2','exam3_in') for o in json.load(open(f+'.json'))];s=emb(ex)@A.T;v,k=s.max(1);w=[(round(a,2),q,ALL[b][0]) for q,a,b in zip(ex,v.tolist(),k.tolist()) if b<len(bank) and a>.6];print('exam questions pulled into small talk at .6:',len(w),'of',len(ex));print(w[:14])
