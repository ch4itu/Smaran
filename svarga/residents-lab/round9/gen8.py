import json,random,sys,re
import gen7 as g
from gen7 import *
from more8 import Q as Q8
S=lambda s:re.sub(r'[^\w\s]','',s.lower()).strip()
BAN={S(x['question']) for f in ('exam1.json','exam2.json','exam3_in.json','dev7.json') for x in json.load(open(f))}
WAYS=[("How do I earn points?","New places, deliveries and online Ludo wins."),("What gives points?","Visit a new place, make a delivery, or win online Ludo."),("Name the ways to get points","First a new place, then a delivery, then an online Ludo win."),("Which things earn points here?","A new place, a delivery and an online Ludo win.")]
HQ=[("Where do you live?",lambda c:f"I live in {c['home']}."),("Which area is home?",lambda c:f"{c['home']}."),("Do you have a home?",lambda c:f"Yes, in {c['home']}.")]
def new(c):
    k=R.choice(list(Q8));q=R.choice(Q8[k]);f=c['friend'];p=R.choice(list(PP));d,w=PP[p];j,l=a(c['job']),c['skill'];pv=None
    fmt=lambda q:q.format(f=f,n=c['name'],p=p,d=d)
    if ('{f}' in q or k in('order','settled')) and not f: return None
    if k=='count':
        if not c['today']: ans=C("I do not recall what I did today.","I do not know. I cannot recall what I did today.")
        elif not re.search(r'\b(two|three|four|five|six|seven|eight|nine|ten|eleven|thirty|forty|sixty|twenty)\b',c['today']): return None
        else: ans=C(f"I {c['today']} today.",f"I {c['today']}.")
    elif k in('second','first','third'): pv=R.choice(WAYS);ans={'first':C("A new place gives you 5 points.","5 points for each new place."),'second':C("A delivery gives you 20 points.","20 points for each delivery.","That one is 20 points."),'third':C("An online Ludo win gives you 30 points.","30 points for an online Ludo win.")}[k]
    elif k in('river','street','hood'):
        if not c['home']: ans=C("I do not know where my home is.","I do not know. I cannot recall where my home is.")
        else:
            if q.startswith(('And ','The name','Which road there','On which')) or R.random()<.3: z=R.choice(HQ);pv=(z[0],z[1](c)) if k!='hood' else (C("Where do you live?","What street are you on?"),f"I live {ON(c)}.")
            h=c['home'];wt=WATER.get(h);ans={'river':C(f"{h} is by {wt}.",f"I live by {wt}, in {h}.") if wt else f"I live in {h}. I do not know of water there.",'street':C(f"I live {ON(c)}.",f"It is {c['street']}, in {h}.",f"{c['street']}."),'hood':C(f"{h}.",f"I live in {h}.",f"My home is in {h}.")}[k]
    elif k=='spot': n=c['now'];ans=C(f"I am at {n}.",f"This is {n}, in {PP[n][0]}.",f"{n}, in {PP[n][0]}.")
    elif k=='spotd': n=c['now'];ans=C(f"We are in {PP[n][0]}.",f"This is {PP[n][0]}. We are at {n}.")
    elif k=='venue':
        l_=CITY['D'].get(d)
        if not l_ : return None
        x=R.choice(l_);ans=C(f"Try {x} in {d}.",f"{x} is in {d}.",f"You could visit {x}.")
    elif k=='homework':
        if not c['home']: ans=f"I work at {c['work']}. I do not know where my home is."
        else: ans=C(f"I live in {c['home']}, and I work at {c['work']}.",f"I work at {c['work']}, and my home is in {c['home']}.")
    elif k=='order': fj=a(c['fjob']);ans=C(f"{f} is {fj}, and I am {j}.",f"{f} works as {fj}. I am {j}.") if q.startswith(('{f} first','Job of','For {f}')) else C(f"I am {j}, and {f} is {fj}.",f"I am {c['name']}, {j}. {f} is {fj}.")
    elif k=='jobrank': ans=C(f"I am {j}, at level {l}.",f"I work as {j}, level {l}.")
    elif k=='rank': ans=C(f"I am at level {l}.",f"Level {l}, as {j}.",f"I am at level {l}, {sk(c)}.")
    elif k=='prize': ans=C("A relic. Win one in online Ludo, and the first can bring you a home while they last.","You need a relic from online Ludo. Your first one can bring you a home, while homes last.")
    elif k=='ludo': ans=C("The Ludo table is in Solstice Plaza.","Go to Solstice Plaza. The Ludo table is there.","I would play at the table in Solstice Plaza.")
    elif k=='board': ans=C("The yachts leave from Sunrise Pier and Solara Marina.","Wait at Sunrise Pier or Solara Marina.","Go to Sunrise Pier or Solara Marina.")
    elif k=='fee': ans=C(*DK) if R.random()<.5 else C("I do not know that about "+p+".","I do not know. Nobody has told me that.")
    elif k=='settled': b=c['between'];ans=C(f"Yes. {f} and I are fine.",f"Yes, all is well. We {b}.") if good(c) else C(f"Not yet. We {b}.",f"No. {f} and I {b}, and it still hurts.")
    elif k=='mylike': ans=C(f"You like {c['note'][6:]}.",f"You told me you like {c['note'][6:]}.") if c['visitor'] and c['note'] else C("I do not know what you like. Will you tell me?","I do not know. You have not told me yet.")
    elif k=='mylife': ans=C("I do not know that about you.","I do not know. You have not told me.")
    elif k=='lifesaver': ans=C("You are welcome.","I am glad I could help.","Any time. I am happy to help.")
    elif k=='praise': ans=C("Thank you. That is kind of you.","Thank you. That makes my day better.","That is a lovely thing to say. Thank you.")
    elif k=='myname': ans=C(f"You are {c['visitor']}.",f"I know you as {c['visitor']}.") if c['visitor'] else C("I do not know your name yet. What should I call you?","I do not know your name. Will you tell me?")
    elif k=='close': ans=C(f"{f}, {a(c['fjob'])}. We are friends.",f"My friend {f}, {a(c['fjob'])}.") if f else nf(c)
    elif k=='direct': ans=where(p)
    return [k,pv,noise(fmt(q)),con(ans) if R.random()<.7 else ans]
def mix(c,k):
    o=[]
    while len(o)<k:
        b=new(c) if R.random()<.33 else branches(c,1)[0]
        if b and S(b[2]) not in BAN: o.append(b)
    return o
R.seed(808);T=[];oth=lambda c:R.choice([n for n in NTR if n not in(c['name'],c['friend'],c['visitor'])])
for f,no,yes in (('train_extra3.json',1000,450),('train_extra2.json',450,250),('train_extra.json',250,0)):
    X=[x for x in json.load(open(f)) if S(x['question']) not in BAN];R.shuffle(X);seen=set();U=[]
    for x in X: # one item for each wording first
        s=S(x['question']);
        if s in seen: continue
        seen.add(s);U.append(x)
    for x in [x for x in U if not x.get('prev')][:no]+[x for x in U if x.get('prev')][:yes]: c=parse(x['card']);c['other']=oth(c);T.append(dict(card=x['card'],b=[[f[:-5],x.get('prev'),x['question'],x['answer']]]+mix(c,4)))
n=len(T)
for _ in range(3480-n): c=mk(NTR,JOBS);T.append(dict(card=card(c),b=mix(c,5)))
R.shuffle(T);json.dump(T,open('train8_raw.json','w'));print(n,len(T),'cards',sum(len(t['b']) for t in T),'targets',len({b[2].lower() for t in T for b in t['b']}),'questions')
