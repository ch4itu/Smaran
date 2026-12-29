import json,re,sys
from score3 import swapped
n=lambda s:' '.join(s.replace('’',"'").lower().split())
def ok(o):
    t=n(o['reply']).replace('goodbye','goodbye, bye');h=lambda p:re.search(r'(?<!\w)'+re.escape(n(p))+r'(?!\w)',t)
    return bool(t) and all(any(h(p) for p in g.split('|')) for g in o['must_have']) and not any(h(p) for p in o['must_not_have']) and not swapped(o['card'],o['reply'])
if __name__=='__main__':
    tot=0
    for e in('exam1','exam2','exam3_in'):
        T=json.load(open(f'm_{e}.json'));g=[ok(o) for o in T];tot+=sum(g);print(e,sum(g),'/',len(T),'lost',sum(o['k']=='lost' for o in T))
        if '-v' in sys.argv:
            for o,x in zip(T,g):
                if not x: print('  ',(o.get('prev') or ['',''])[1][:40],'|',o['question'],'|',o['reply'][:90],'|',o['k'],round(o.get('score') or 0,2),[a[0]+' %.2f'%a[1] for a in (o.get('near') or [])[1:]],[m[:25] for m in o['must_have']])
    print('TOTAL',tot)
