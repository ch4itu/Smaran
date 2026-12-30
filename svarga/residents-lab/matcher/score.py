"""usage: python3 score.py out.json   prints the result, the result for each subject, and every miss"""
import json,sys,collections
from marks import ok
T=json.load(open(sys.argv[1]));g=[ok(o) for o in T];print('EXAM',sum(g),'/',len(T),'= %.1f%%'%(100*sum(g)/len(T)));c=collections.defaultdict(list)
for o,x in zip(T,g): c[o.get('subject') or 'all'].append(x)
for k,v in c.items(): print('  ',k,sum(v),'/',len(v))
for o,x in zip(T,g):
    if not x: print('MISS',o.get('subject',''),'|',o['question'],'|',o['reply'],'|',o['k'],[m[:40] for m in o['must_have']],o['must_not_have'][:3])
