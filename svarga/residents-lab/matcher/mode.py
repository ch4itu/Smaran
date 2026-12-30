"""usage: python3 mode.py out.json...   right, right after a tap, honest 'not sure', wrong"""
import json,sys,collections
from marks import ok
def verdict(o):
    if o['k'] in('ask','lost','noise'):
        if any(ok({**o,'reply':t}) for t in o.get('taps',[])): return 'tap'
        return 'right' if ok(o) and o['k']!='ask' else 'unsure'
    return 'right' if ok(o) else 'wrong'
def main6(f):
    T=json.load(open(f));V=[verdict(o) for o in T];n=len(T);c=collections.Counter(V);good=c['right']+c['tap']
    print('EXAM',n,'| right at once',c['right'],'| right after a tap',c['tap'],'| not sure',c['unsure'],'| wrong',c['wrong']);print('right in all %.1f%%, wrong %.1f%%'%(100*good/n,100*c['wrong']/n))
    S=collections.defaultdict(collections.Counter)
    for o,v in zip(T,V): S[o.get('subject') or 'all'][v]+=1
    for k,x in S.items(): print('  ',k,dict(x))
    for o,v in zip(T,V):
        if v in('wrong','unsure'): print(v.upper(),o.get('subject'),'|',(o.get('prev') or ['',''])[1][:60],'|',o['question'],'|',o['reply'][:90],'|',o.get('choices'),[m[:40] for m in o['must_have']],o['must_not_have'][:3])
if __name__=='__main__' and len(sys.argv)==2: main6(sys.argv[1])
elif __name__=='__main__':
    for f in sys.argv[1:]:
        T=[o for o in json.load(open(f)) if not o.get('event') and (o['must_have'] or o['must_not_have'])];c=collections.Counter(verdict(o) for o in T);n=len(T);print(f,n,' '.join(f"{k} {c[k]} ({100*c[k]/n:.1f}%)" for k in('right','tap','unsure','wrong')))
