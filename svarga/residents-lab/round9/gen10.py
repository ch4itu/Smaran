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

from more9 import Q as Q9,ADJ,NOUN,VERB,NUM
def words(c):
    """fresh things to have done and to plan, so the model learns to copy and not to guess"""
    th=lambda:C(f"{C('the','some','a pile of')} {R.choice(ADJ)} {R.choice(NOUN)}",f"{R.choice(NUM)} {R.choice(ADJ)} {R.choice(NOUN)}",f"{R.choice(NUM)} {R.choice(NOUN)}")
    if c['today'] and R.random()<.6: c['today']=R.choice(VERB)[0]+' '+th()
    if c['next'] and not c.get('era') and R.random()<.6: c['next']=R.choice(VERB)[1]+' '+th()
    return c
def new9(c):
    k=R.choice(list(Q9));q=R.choice(Q9[k]);f=c['friend'];pv=None;d=R.choice([x for x in CITY['D']]);w,wp=R.choice(WANT);z=R.choice([h for h in HOODS if h!=c['home']])
    if ('{f}' in q or k in('rel','ep','fhome','flevel','fwork')) and not f: return None
    if k in('hyes','full') and not c['home']: return None
    fj=a(c['fjob']) if f else ''
    if k=='rel': ans=C(f"{f} is my friend.",f"{f} is my friend, {fj}.",f"We are friends, {f} and I.",f"{f} is a friend. We {c['between']} lately.")
    elif k=='ep': ans=C(f"{f} and I {c['between']}.",f"We {c['between']}, {f} and I.",f"Lately {f} and I {c['between']}.")
    elif k=='fhome': ans=C(f"I do not know where {f} lives.",f"I do not know. {f} has not told me where that is.")
    elif k=='flevel': ans=C(f"I do not know {f}'s level.",f"I do not know that about {f}.")
    elif k=='fwork': ans=C(f"{f} is {fj}.",f"{f} works as {fj}.",f"My friend {f} is {fj}.")
    elif k=='hyes': ans=C(f"Yes, I live {ON(c)} in {c['home']}.",f"Yes, {c['home']} is my home.",f"Yes. My home is {ON(c)} in {c['home']}.")
    elif k=='hno': ans=C(f"No, I live in {c['home']}.",f"No. My home is {ON(c)} in {c['home']}.",f"No, my home is in {c['home']}.") if c['home'] else "I do not know where my home is."
    elif k=='full': ans=C(f"{c['street']} in {c['home']}.",f"I live {ON(c)} in {c['home']}.",f"My home is {ON(c)} in {c['home']}.")
    elif k=='self': ans=C(f"I am {c['name']}.",f"I am {c['name']}, {a(c['job'])}.",f"My name is {c['name']}.")
    elif k=='vis': ans=C(f"You are {c['visitor']}.",f"You are {c['visitor']}. I remember you.") if c['visitor'] else C("I do not know your name yet. What should I call you?","I do not know. Will you tell me your name?")
    elif k=='whym': ans=why(c)
    elif k=='sug': p=R.choice(list(PP));pv=(C("Suggest a place","Where should I go?","Name a place to see","Any place for a walk?","Give me one place to visit","Where would you send me?"),C(f"Try {p}.",f"{p}.",f"You could go to {p}.",f"What about {p}?",f"There is {p}."));ans=C(f"{p} is in {PP[p][0]}.",f"It is in {PP[p][0]}.",f"That is in {PP[p][0]}.")
    elif k=='learn': ans=C(f"I learned {c['learned']}.",f"Lately I learned {c['learned']}.") if c['learned'] else "I do not know that I have learned anything new lately."
    elif k=='want': ans=C(f"Go to {wp} in {PL[wp][0]}. It is {PL[wp][1]}.",f"Try {wp} in {PL[wp][0]}.",f"{wp} is the place, in {PL[wp][0]}.")
    elif k=='venue':
        x=CITY['D'][d];y=R.choice(x);ans=C(f"{d} has {', '.join(x[:-1])+' and '+x[-1]}.",f"You will find {y} there.",f"{y} is in {d}.") if len(x)>1 else f"{x[0]} is in {d}."
    elif k=='workday': ans=C(f"I work at {c['work']}.",f"You will find me at {c['work']}. I am {a(c['job'])}.",f"At {c['work']}, in {PP[c['work']][0]}." if c['work'] in PP else f"At {c['work']}.")
    elif k=='task': ans=C(f"I {c['today']} today.",f"I {c['today']}.") if c['today'] else C("I do not recall what I did today.","I cannot recall what I did today.")
    elif k=='then': ans=C(f"Next I will {c['next']}.",f"I want to {c['next']}.") if c['next'] else "I have no plan yet. I do not know what is next."
    elif k=='bye': ans=C("Goodbye. Take care.","See you soon. Take care.",f"Goodbye{', '+c['visitor'] if c['visitor'] else ''}. See you next time.")
    return [k,pv,noise(q.format(f=f,z=z,h=c['home'],d=d,w=w)),con(ans) if R.random()<.7 else ans]

from more10 import S10
def new10(c):
    q,an=R.choice(S10);v=', '+c['visitor'] if c['visitor'] else '';t=R.choice(an).format(j=a(c['job']),w=c['work'],v=v,n=c['name'],m=c['mood'],f=c['friend'],now=c['now']);x=R.choice(q);pv=None
    if R.random()<.12: x+=R.choice([' bro',' yaar',' please',' pls','!!','...',' na',' man'])
    if R.random()<.2:
        y=one(c)
        if y: pv=(y[1],y[2])
    if q[0]=="that's not what I asked" and not pv: return None
    return ['talk',pv,noise(x),con(t) if R.random()<.8 else t]
def mix(c,k):
    o=[]
    while len(o)<k:
        x=R.random();b=new10(c) if x<.40 else new9(c) if x<.60 else new(c) if x<.72 else branches(c,1)[0]
        if b and S(b[2]) not in BAN: o.append(b)
    return o
if __name__=='__main__':
    R.seed(1010);T=[];oth=lambda c:R.choice([n for n in NTR if n not in(c['name'],c['friend'],c['visitor'])])
    for f,no,yes in (('train_extra3.json',300,150),('train_extra2.json',230,120),('train_extra.json',150,0)):
        X=[x for x in json.load(open(f)) if S(x['question']) not in BAN];R.shuffle(X)
        for x in [x for x in X if not x.get('prev')][:no]+[x for x in X if x.get('prev')][:yes]: c=parse(x['card']);c['other']=oth(c);T.append(dict(card=x['card'],b=[[f[:-5],x.get('prev'),x['question'],x['answer']]]+mix(c,4)))
    n=len(T)
    for _ in range(2280-n): c=words(mk(NTR,JOBS));T.append(dict(card=card(c),b=mix(c,5)))
    R.shuffle(T);json.dump(T,open('train10_raw.json','w'));print(n,len(T),'cards',sum(len(t['b']) for t in T),'targets',sum(b[0]=='talk' for t in T for b in t['b']),'small talk')
