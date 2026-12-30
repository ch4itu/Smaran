"""Shrinks the matching model to one small file: 4-bit layers, 8-bit word table, only the everyday word pieces."""
import torch,json,sys,re,numpy as np,string
from transformers import AutoModel,AutoTokenizer
name,out,KEEP=sys.argv[1],sys.argv[2],int(sys.argv[3])
tk=AutoTokenizer.from_pretrained(name);m=AutoModel.from_pretrained(name).eval();sd=m.state_dict();V=tk.get_vocab();inv={i:t for t,i in V.items()}
import wordfreq
use={}
for r,w in enumerate(wordfreq.top_n_list('en',40000)):
    for i in tk(w,add_special_tokens=False).input_ids: use.setdefault(i,r)
must=[V[t] for t in('[PAD]','[UNK]','[CLS]','[SEP]')]+[i for t,i in V.items() if re.fullmatch(r"(##)?[a-z0-9]",t) or t in "?!.,'-:;"]
must+=[i for l in json.load(open('bank_words.json')) for i in tk(l,add_special_tokens=False).input_ids] if len(sys.argv)>4 else []
ids=list(dict.fromkeys(must+[i for i,_ in sorted(use.items(),key=lambda x:x[1]) if re.fullmatch(r"(##)?[a-z0-9']+",inv[i])]))[:KEEP]
blob=bytearray();idx={}
def add(k,a): 
    while len(blob)%4: blob.append(0)
    idx[k]=[len(blob),list(a.shape),str(a.dtype)];blob.extend(a.tobytes())
E=sd['embeddings.word_embeddings.weight'][ids].numpy();s=np.abs(E).max(1)/127;add('word',np.round(E/s[:,None]).astype(np.int8));add('word_s',s.astype(np.float32))
P=(sd['embeddings.position_embeddings.weight'][:64]+sd['embeddings.token_type_embeddings.weight'][0]).numpy();add('pos',P.astype(np.float32));add('ln0_w',sd['embeddings.LayerNorm.weight'].numpy());add('ln0_b',sd['embeddings.LayerNorm.bias'].numpy())
def q4(k,w):
    b=w.reshape(-1,32);j=np.abs(b).argmax(1);d=np.take_along_axis(b,j[:,None],1)[:,0]/-8;q=np.clip((b/np.where(d==0,1,d)[:,None]+8.5).astype(np.int32),0,15).astype(np.uint8);add(k,(q[:,:16]|(q[:,16:]<<4)).astype(np.uint8));add(k+'_s',d.astype(np.float16))
L=m.config.num_hidden_layers
for l in range(L):
    p=f'encoder.layer.{l}.'
    for n,k in(('q','attention.self.query'),('k','attention.self.key'),('v','attention.self.value'),('o','attention.output.dense'),('f','intermediate.dense'),('g','output.dense')): q4(f'{l}{n}',sd[p+k+'.weight'].numpy());add(f'{l}{n}_b',sd[p+k+'.bias'].numpy())
    for n,k in(('n1','attention.output.LayerNorm'),('n2','output.LayerNorm')): add(f'{l}{n}_w',sd[p+k+'.weight'].numpy());add(f'{l}{n}_b',sd[p+k+'.bias'].numpy())
head=json.dumps(dict(layers=L,heads=m.config.num_attention_heads,dim=384,ff=1536,pool='cls' if 'bge' in name else 'mean',eps=m.config.layer_norm_eps,vocab=[inv[i] for i in ids],idx=idx),separators=(',',':')).encode();head+=b' '*(-len(head)%4)
open(out,'wb').write(len(head).to_bytes(4,'little')+head+blob);print(out,(len(head)+len(blob))/1e6,'MB')
T=["where can i eat something","Which distrct is Wonder Pier in?","i'm knackered","Tell me the name of your friend"];x=[tk(t,return_tensors='pt') for t in T];o=[]
for t in x:
    with torch.no_grad(): h=m(**t).last_hidden_state[0]
    v=h[0] if 'bge' in name else h.mean(0);o.append((v/v.norm()).tolist())
json.dump([T,o],open('check_'+out+'.json','w'))
