import json,torch,os,shutil
from transformers import AutoModelForCausalLM,AutoTokenizer
V=8192
t=json.load(open('base/tokenizer.json'));v=t['model']['vocab'];keep={k:i for k,i in v.items() if i<V}
mer=[]
for m in t['model']['merges']:
    x,y=m.split(' ') if isinstance(m,str) else m
    if x in keep and y in keep and x+y in keep: mer.append(m)
t['model']['vocab']=keep;t['model']['merges']=mer;t['added_tokens']=[a for a in t['added_tokens'] if a['id']<V]
os.makedirs('small',exist_ok=True);json.dump(t,open('small/tokenizer.json','w'),ensure_ascii=False)
for f in('tokenizer_config.json','special_tokens_map.json'): shutil.copy('base/'+f,'small/')
m=AutoModelForCausalLM.from_pretrained('base',dtype=torch.float32);m.resize_token_embeddings(V);m.tie_weights();m.save_pretrained('small')
tk=AutoTokenizer.from_pretrained('small');s='Meera is a boat mechanic at Daybreak Café. Can you flurb the zintog?'
e=tk(s).input_ids;print(sum(p.numel() for p in m.parameters())/1e6,len(e),tk.decode(e)==s,max(e),len(AutoTokenizer.from_pretrained('base')(s).input_ids))
