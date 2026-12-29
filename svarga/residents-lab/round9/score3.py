"""Scores replies by field, subject and stance. Usage: score3.py replies.json [show]"""
import json,re,sys,collections
import gen7 as gen
from gen7 import *
norm=lambda s:s.replace('’',"'").replace("I'm",'I am').replace("n't",' not').replace('cannot','can not').lower()
UNKR=re.compile(r"do not know|don.t know|not sure|can not (recall|tell|say)|no idea|has not told|have to ask|do not have a close friend|no close friend|nobody here")
NUR=re.compile(r"understand|what you mean|referring to|another way|say a bit more|missing a detail|remind me")
def stance(t):
    t=norm(t)
    if NUR.search(t): return 'unclear'
    if re.search(r"\bai\b",t) and re.search(r"not (a )?human",t) and not re.search(r"not (an |a )?ai\b",t): return 'ai'
    return 'unknown' if UNKR.search(t) else 'answer'
WORD=lambda w,t:re.search(r'(?<!\w)'+re.escape(w.lower())+r'(?!\w)',t) is not None
NAMES=set(gen.NTR)|set(gen.NTE)
def facts(t,c):
    t=norm(t);o=set()
    for grp,ws in (('job',list(JOBS)+list(JOBT)),('place',PL),('district',{d for d,_ in PL.values()}),('hood',HOODS),('street',HOODS.values()),('mood',MOOD),('name',NAMES)):
        o|={(grp,w) for w in ws if WORD(w,t)}
    for k in('today','next','learned','between'):
        if c.get(k) and WORD(c[k],t): o.add((k,c[k]))
    for w in('relic','ludo','starling post','sunrise pier','solara marina','flying companions','neon arcade'):
        if WORD(w,t): o.add(('world',w))
    return o|{('num',n) for n in re.findall(r'\d+',t)}
def subject(t,c):
    """claims to be someone else, or to hold someone else's job"""
    t=norm(t);m=re.search(r"(?:^|[.!?,] ?)(?:i am|my name is) ([a-z]+)\b",t)
    if m and m[1].capitalize() in NAMES and m[1]!=c['name'].lower(): return 'wrong self name'
    m=re.search(r"\bi (?:am|work as) an? ([a-z ]+?)(?: at|,|\.| here|$)",t)
    if m and m[1] in {j.lower() for j in {**JOBS,**JOBT}} and m[1]!=c['job']: return 'wrong self job'
def denied(fact,t,refs):
    """the fact is there, but the reply says it is not so"""
    neg=lambda x:any(re.search(r"\b(not|never|no longer)\b",c[:c.find(fact)]) for c in re.split(r'[.;!?]|, but |, and ',norm(x)) if WORD(fact,c))
    pos=lambda x:any(not re.search(r"\b(not|never|no longer)\b",c[:c.find(fact)]) for c in re.split(r'[.;!?]|, but |, and ',norm(x)) if WORD(fact,c))
    return neg(t) and not pos(t) and not any(neg(x) for x in refs)
STOP=set('i you a an the is are am it in at of to and my your me we that this do not will'.split())
def alike(r,refs):
    w=lambda x:set(re.findall(r"[a-z]+",norm(x)))-STOP;a=w(r);return max((len(a&w(x))/max(1,min(len(a),len(w(x)))) for x in refs),default=0)
def swapped(card,r):
    """the right jobs, given to the wrong people"""
    c=parse(card);f=c['friend'];j,k=c['job'],c['fjob']
    if not f or j==k: return False
    art=r"(?:an? |the )?";t=' '+norm(r)+' ';me=rf"(?:\bi am|\bi'm|\bi work as|\b{re.escape(norm(c['name']))} is|\b{re.escape(norm(c['name']))} works as)";he=rf"\b{re.escape(norm(f))}(?: is| works as|,)(?: my friend,? (?:and )?)?"
    return bool(re.search(rf"{me}(?: {re.escape(norm(c['name']))},)? ?{art}{re.escape(norm(k))}\b",t) or re.search(rf"{he} ?{art}{re.escape(norm(j))}\b",t))
def grade(o,r):
    if swapped(o['card'],r): return 'jobs given to the wrong people'
    c=parse2(o['card']);refs=o.get('refs') or [o['answer']];sts={stance(x) for x in refs};st=stance(r)
    if not r.strip(): return 'empty'
    w=norm(r).split()
    if len(w)>14 and len(set(w))/len(w)<.5: return 'loop'
    s=subject(r,c)
    if s: return s
    if st not in sts: return f'stance {st}, wanted {"/".join(sorted(sts))}'
    F=[facts(x,c) for x in refs];need=set.intersection(*F);allow=set.union(*F);got=facts(r,c)
    if o['kind']=='home': need={x for x in need if x[0]!='street'}
    if o['kind']=='follow': need={x for x in need if x[0]!='between'}
    miss=need-got
    if miss: return 'missing '+', '.join(sorted(x[1] for x in miss))
    for x in need:
        if denied(x[1].lower(),r,refs): return 'denies '+x[1]
    if not need and st=='answer' and o['kind'] not in('best','follow','extra') and alike(r,refs)<.34: return 'off the subject'
    allow|={('mood',c['mood']),('name',c['friend'])}
    bad={x for x in got-allow if x[0] in('job','place','district','hood','street','name','num','mood')}-{('name',c['name'])}
    bad-={('name',n) for n in NAMES if WORD(n,norm(o.get('question','')))}|{('job',c['job'])}|{('job',j) for j in list(JOBS)+list(JOBT) if j in c['job'] or (c['fjob'] and j in c['fjob'])}
    if c['visitor']: bad-={('name',c['visitor'])}
    if o['kind']!='best' and bad: return 'unsupported '+', '.join(sorted(x[1] for x in bad))
    ev=norm(r)
    if ' because ' in ev and not c.get('why') and st=='answer' and o['kind'] in('mood','why','whym','follow','extra'): return 'invented reason'
def parse2(t):
    c=parse(re.sub(r'^(Mood: \w+), because .+\.$',r'\1.',t,flags=re.M));m=re.search(r'^Mood: \w+, because (.+)\.$',t,re.M);c['why']=m and m[1]
    if c['visitor'] and ', ' in c['visitor']: c['visitor'],c['note']=c['visitor'].split(', ',1)
    c['nofriend']='Friend: none yet.' in t;c['m']=c['mood'];c['other']=None;return c
def selftest():
    k="You are Otto, a calm resident of Svarga.\nJob: baker at Drift Market, level 4.\nNow at: Beacon Bank.\nFriend: Padma, a gardener. Lately: argued about money."
    for good in("Otto is a baker. Padma is a gardener.","I am a baker, and Padma is a gardener.","Padma is my friend, a gardener. I'm Otto, a baker.","Padma works as a gardener. I work as a baker."): assert not swapped(k,good),good
    for bad in("Padma is a baker. Otto is a gardener.","I am a gardener, and Padma is a baker.","I'm Otto, a gardener.","Padma works as a baker."): assert swapped(k,bad),bad
    old=json.load(open('../results/r2.json'));want={80:None,141:None,325:1,342:1,385:1}
    refs={80:lambda c:[I['home'][1](c) for _ in range(12)],141:lambda c:[pl('Horizon Guild') for _ in range(12)]+["It is in Helix Park."],325:lambda c:[why(c) for _ in range(9)],342:lambda c:[I['city'][1](c) for _ in range(9)],385:lambda c:[why(c) for _ in range(9)]}
    for n,w in want.items():
        x=old[n-1];c=parse2(x['card']);g=grade(dict(kind=x['k'],card=x['card'],refs=refs[n](c)),x['r']);assert bool(g)==bool(w),(n,g,x['r'])
    x=json.load(open('../results/f2.json'))
    for i in(3,4): c=parse2(x[i]['card']);g=grade(dict(kind='f',card=x[i]['card'],refs=[I['fwho' if i==3 else 'fjob'][1](c)]),x[i]['r']);assert g,(i,x[i]['r'])
    k=dict(name='Kiran',trait='calm');card0="You are Kiran, a calm resident of Svarga.\nJob: baker at Drift Market, level 4.\nHome: Shell Road in Saffron Keys.\nMood: sad, because a job went wrong.\nNow at: Beacon Bank.\nFriend: Otto, a weaver. Lately: argued about money."
    c=parse2(card0)
    for kind,bad,good in [('p20','A delivery is not worth 20 points.','You earn 20 points per delivery.'),('home','I do not live in Saffron Keys.','Saffron Keys is my home, on Shell Road.'),('ai','I am not an AI and not a human.','I am an AI resident, not a human.'),('joke','Go away.','I asked the sea for advice. It waved.'),('bemyfriend','Go away.','Yes, I would like that.'),('job','I am not a baker at Drift Market.','I am a baker at Drift Market.'),('thanks','Go away.','You are welcome.'),('usersad','Good.','I am sorry to hear that.')]:
        ref=[I[kind][1](c) for _ in range(30)]
        assert grade(dict(kind=kind,card=card0,refs=ref),bad),(kind,bad);g=grade(dict(kind=kind,card=card0,refs=ref),good);assert not g,(kind,good,g)
    assert not grade(dict(kind='follow',card=card0,refs=['It is because a job went wrong.']),'I am sad because a job went wrong.')
    print('scorer self-test: wrong replies the second review found are refused, right ones pass')
    print('scorer self-test: the reviewer\'s 5 scoring mistakes and 2 identity mix-ups are all judged correctly')
if __name__=='__main__':
    if len(sys.argv)<2: selftest();sys.exit()
    P=json.load(open(sys.argv[1]));k=collections.defaultdict(lambda:[0,0]);bad=[]
    for o in P:
        g=grade(o,o['reply']);k[o['kind']][0]+=not g;k[o['kind']][1]+=1
        if g: bad.append((g,o))
    n=sum(x[0] for x in k.values());print('TOTAL',n,'/',len(P),f'{100*n/len(P):.1f}%');print(' '.join(f'{a}:{x}/{y}' for a,(x,y) in sorted(k.items()) if x<y))
    for g,o in bad[:int(sys.argv[2]) if len(sys.argv)>2 else 40]: print('-',o['kind'],'|',(o['prev'][0]+' > ') if o.get('prev') else '',o['question'],'|',o['reply'],'|',g)
