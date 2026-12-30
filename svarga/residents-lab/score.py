import json,sys,collections
sys.path.insert(0,'.')
R=json.load(open(sys.argv[1]));c=collections.defaultdict(lambda:[0,0]);bad=[]
for r in R:
    ok=all(any(o.lower() in r['r'].lower() for o in m.split('|')) for m in r['m'])
    # answers that should be known must not be refusals; repeated words fail
    w=r['r'].split();loop=len(w)>12 and len(set(w))/len(w)<.5
    ok=ok and not loop;c[r['k']][0]+=ok;c[r['k']][1]+=1
    if not ok: bad.append(r)
t=sum(x[0] for x in c.values());print('TOTAL',t,'/',len(R),round(100*t/len(R),1),'%');print({k:f'{a}/{b}' for k,(a,b) in sorted(c.items())})
for r in bad[:int(sys.argv[2]) if len(sys.argv)>2 else 25]: print('-',r['k'],'|',r['q'],'|',r['r'].replace('\n',' / '),'| want',r['m'])
