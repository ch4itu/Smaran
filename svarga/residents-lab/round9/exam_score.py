import json,re,sys
from score3 import swapped
n=lambda s:' '.join(s.replace('’',"'").lower().split())
has=lambda p,t:re.search(r'(?<!\w)'+re.escape(n(p))+r'(?!\w)',t) is not None
P=json.load(open(sys.argv[1]));bad=[]
for i,o in enumerate(P):
    t=n(o['reply']).replace('goodbye','goodbye, bye');m=[g for g in o['must_have'] if not any(has(p,t) for p in g.split('|'))];b=[p for p in o['must_not_have'] if has(p,t)];w=swapped(o['card'],o['reply']);b+=['jobs given to the wrong people']*w;o['ok']=bool(t) and not m and not b;o['m']=m;o['b']=b
print('EXAM',sum(o['ok'] for o in P),'/',len(P))
for ok in(False,True):
    print('\n### '+('PASS' if ok else 'FAIL'))
    for i,o in enumerate(P):
        if o['ok']==ok: print(i,o['question'],'|',o['reply'],'' if ok else '| '+str([g[:40] for g in o['m']])+' '+str(o['b']))
