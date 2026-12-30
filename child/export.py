import gguf,sys,numpy as np,torch
from safetensors import safe_open
from gguf.quants import quantize
src,out,q=sys.argv[1:4];r=gguf.GGUFReader(sys.argv[4] if len(sys.argv)>4 else 'kid40000.gguf');w=gguf.GGUFWriter(out,'qwen3')
for k,f in r.fields.items():
    if k.startswith('GGUF.') or k in('general.architecture','general.file_type','general.name','general.quantized_by','general.repo_url'):continue
    v=f.contents();t=f.types[0]
    if t==gguf.GGUFValueType.ARRAY:w.add_array(k,v)
    else:w.add_key_value(k,v,t)
w.add_name('Smaran child');M={'self_attn.q_proj':'attn_q','self_attn.k_proj':'attn_k','self_attn.v_proj':'attn_v','self_attn.o_proj':'attn_output','self_attn.q_norm':'attn_q_norm','self_attn.k_norm':'attn_k_norm','mlp.gate_proj':'ffn_gate','mlp.up_proj':'ffn_up','mlp.down_proj':'ffn_down','input_layernorm':'attn_norm','post_attention_layernorm':'ffn_norm'}
T=gguf.GGMLQuantizationType
with safe_open(src+'/model.safetensors','pt') as f:
    for k in f.keys():
        if k=='lm_head.weight':continue
        x=f.get_tensor(k).float().numpy()
        n='token_embd.weight' if 'embed_tokens' in k else 'output_norm.weight' if k=='model.norm.weight' else 'blk.%s.%s.weight'%(k.split('.')[2],M['.'.join(k.split('.')[3:-1])])
        if x.ndim==1:w.add_tensor(n,x)
        else:
            qt=T.F16 if q=='F16' else T.Q8_0 if n=='token_embd.weight' or 'attn_v' in n and q=='Q4_0' else getattr(T,q);w.add_tensor(n,quantize(x,qt),raw_dtype=qt)
w.write_header_to_file();w.write_kv_data_to_file();w.write_tensors_to_file();w.close()
