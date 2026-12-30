import gguf,json,sys,numpy as np,torch
from safetensors import safe_open
from gguf.quants import quantize
src,out,q=sys.argv[1],sys.argv[2],sys.argv[3]
Q=getattr(gguf.GGMLQuantizationType,q)
w=gguf.GGUFWriter(out,'llama');w.add_name('Svarga resident');w.add_block_count(30);w.add_context_length(2048);w.add_embedding_length(576);w.add_feed_forward_length(1536);w.add_head_count(9);w.add_head_count_kv(3);w.add_rope_freq_base(100000.0);w.add_layer_norm_rms_eps(1e-5);w.add_rope_dimension_count(64);w.add_vocab_size(8192);w.add_file_type(getattr(gguf.LlamaFileType,'MOSTLY_'+q))
t=json.load(open('small/tokenizer.json'));v=t['model']['vocab'];ad={a['id'] for a in t['added_tokens']}
inv={i:k for k,i in v.items()};toks=[inv[i] for i in range(8192)]
w.add_tokenizer_model('gpt2');w.add_tokenizer_pre('smollm');w.add_token_list(toks);w.add_token_types([3 if i in ad else 1 for i in range(8192)])
w.add_token_merges([x if isinstance(x,str) else ' '.join(x) for x in t['model']['merges']]);w.add_bos_token_id(1);w.add_eos_token_id(2);w.add_pad_token_id(2);w.add_add_bos_token(False)
def perm(x,h): return x.reshape(h,2,x.shape[0]//h//2,*x.shape[1:]).swapaxes(1,2).reshape(x.shape)
mp={'self_attn.q_proj':'attn_q','self_attn.k_proj':'attn_k','self_attn.v_proj':'attn_v','self_attn.o_proj':'attn_output','mlp.gate_proj':'ffn_gate','mlp.up_proj':'ffn_up','mlp.down_proj':'ffn_down','input_layernorm':'attn_norm','post_attention_layernorm':'ffn_norm'}
with safe_open(src+'/model.safetensors','pt') as f:
    for k in f.keys():
        x=f.get_tensor(k).float().numpy()
        if k=='lm_head.weight': continue
        if 'embed_tokens' in k: n='token_embd.weight'
        elif k=='model.norm.weight': n='output_norm.weight'
        else:
            p=k.split('.');n=f"blk.{p[2]}.{mp['.'.join(p[3:-1])]}.weight"
            if 'q_proj' in k: x=perm(x,9)
            if 'k_proj' in k: x=perm(x,3)
        if x.ndim==1: w.add_tensor(n,x)
        else:
            qq=gguf.GGMLQuantizationType.Q8_0 if n=='token_embd.weight' else Q
            w.add_tensor(n,quantize(x,qq),raw_dtype=qq)
w.write_header_to_file();w.write_kv_data_to_file();w.write_tensors_to_file();w.close()
