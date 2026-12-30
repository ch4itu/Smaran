# English only: keeps the word pieces that English text uses, and what they are built from. Nothing else of the model changes.
import gguf,sys,json,numpy as np
src,out,CUT=sys.argv[1],sys.argv[2],int(sys.argv[3]);r=gguf.GGUFReader(src)
F=lambda k:r.fields[k].contents()
toks,mer,typ=F('tokenizer.ggml.tokens'),F('tokenizer.ggml.merges'),F('tokenizer.ggml.token_type');ID={t:i for i,t in enumerate(toks)}
bs=list(range(33,127))+list(range(161,173))+list(range(174,256));cs=bs[:];n=0
for b in range(256):
    if b not in bs: bs.append(b);cs.append(256+n);n+=1
U={chr(c):b for b,c in zip(bs,cs)}
def plain(t):
    try:x=bytes(U[c] for c in t).decode()
    except Exception:return False
    return all(ord(c)<127 and (c.isprintable() or c in '\n\t') or c in '’‘“”–—…éèêüöñç•°₹£€' for c in x)
made={}
for m in mer:
    a,b=m.split(' ');made.setdefault(a+b,(a,b))
keep=set(t for t in toks[:256])
def add(t):
    if t in keep:return True
    p=made.get(t)
    if not p or t not in ID:return False
    if add(p[0]) and add(p[1]):keep.add(t);return True
    return False
for i,t in enumerate(toks[:CUT]):
    if plain(t):add(t)
spec=[t for t,y in zip(toks,typ) if y!=1 and t in('<|endoftext|>','<|im_start|>','<|im_end|>','<think>','</think>','<|vision_pad|>')]
ids=sorted(ID[t] for t in keep)+[ID[t] for t in spec];new=[toks[i] for i in ids];nid={t:i for i,t in enumerate(new)}
nm=[m for m in mer if m.split(' ')[0] in keep and m.split(' ')[1] in keep and m.replace(' ','',1) in keep]
json.dump(ids,open(out+'.ids.json','w'))
w=gguf.GGUFWriter(out,'qwen3')
for k,f in r.fields.items():
    if k.startswith('GGUF.') or k=='general.architecture' or k.startswith('quantize.'):continue
    v=f.contents();t=f.types[0]
    if k=='tokenizer.ggml.tokens':w.add_token_list(new);continue
    if k=='tokenizer.ggml.merges':w.add_token_merges(nm);continue
    if k=='tokenizer.ggml.token_type':w.add_token_types([typ[i] for i in ids]);continue
    if k=='tokenizer.ggml.eos_token_id':v=nid['<|im_end|>']
    if k=='tokenizer.ggml.padding_token_id':v=nid['<|endoftext|>']
    if t==gguf.GGUFValueType.ARRAY:w.add_array(k,v)
    else:w.add_key_value(k,v,t)
for t in r.tensors:
    d=t.data
    if t.name=='token_embd.weight':d=np.array(d[ids])
    w.add_tensor(t.name,np.ascontiguousarray(d),raw_dtype=t.tensor_type)
w.write_header_to_file();w.write_kv_data_to_file();w.write_tensors_to_file();w.close();print('pieces',len(toks),'->',len(new),'merges',len(nm))
