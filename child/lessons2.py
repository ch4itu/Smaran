import random,json,re,os
import pandas as pd
import lessons1 as L
R=random.Random(20);C=R.choice
NAMES="Asha Bruno Celia Dinesh Elif Femi Gita Harlan Isha Jonas Kiran Luz Mateo Noor Olga Pavan Quinn Rita Stefan Tomas Ulla Vera Wen Ximena Yusuf Zoya Amal Bela Carlos Devi Esme Faris Gopal Hana Igor Jaya Kemal Lola Manu Nikos Onur Pia Rehan Sunil Tilda Umar Vani Walt Yara Zane Aditi Boris Chen Dora Emil Freya Gus Hema Ivy Joel Kavya Leif Mona Nico Priya Rana Suresh Theo Uma Viola".split()
WHO="girl boy child".split();TR="kind curious careful cheerful quiet brave gentle funny patient honest shy playful grumpy proud".split()
JOB="baker sailor tailor farmer nurse painter fisherman carpenter teacher shoemaker singer gardener blacksmith potter guard miller weaver clockmaker postman cook".split()
PL="mill,harbour,market,old well,school,blue gate,windmill,library,bakery,tower,stone bridge,orchard,boat house,square,stable,lighthouse,garden,ferry,inn,forge".split(',')
COL="red blue green yellow white black orange purple brown grey".split();AN="dog cat goat horse rabbit parrot donkey hen turtle duck".split();FEAR="dogs,thunder,deep water,spiders,the dark,high places,geese,loud noises,snakes,fire".split(',')
LIKE="plums,honey cake,old maps,singing,quiet mornings,puzzles,ginger tea,drums,rain,ripe mangoes,football,stories,shells,kites,hot soup".split(',');DAY="Monday Tuesday Wednesday Thursday Friday Saturday Sunday".split();TIME="early in the morning,at noon,in the afternoon,in the evening,only at night".split(',')
SY="bra cho dru fle gri hob jun kel lum mip nor pog quil rom snu tal vib wom yed zor".split();EN="ble dle ket mo nix pin rit sha tch ver zo lo".split()
word=lambda:C(SY)+C(["","a","i","o"])+C(EN)
an=lambda w:("an " if w[0] in "aeiou" else "a ")+w
cap=lambda s:s[0].upper()+s[1:]
def rel():
    n=C(NAMES);k=R.randrange(24)
    if k==0:j=C(JOB);return n,f"{n} is {an(j)}.",[(f"What does {n} do?",f"{n} is {an(j)}."),(f"What is {n}'s job?",f"{n} works as {an(j)}."),(f"Is {n} {an(j)}?",f"Yes, {n} is {an(j)}."),(f"Is {n} {an(C([x for x in JOB if x!=j]))}?",f"No. {n} is {an(j)}."),(f"Do you know {an(j)}?",f"Yes, {n} is {an(j)}.")]
    if k==1:f=C(FEAR);bad={"dogs":"bring my dog to","thunder":"take a walk in the storm with","deep water":"go swimming in the lake with","spiders":"show my pet spider to","the dark":"play in the dark cellar with","high places":"climb the tower with","geese":"visit the goose farm with","loud noises":"play my drum next to","snakes":"show my snake to","fire":"sit very close to the fire with"}[f];return n,f"{n} is afraid of {f}.",[(f"What is {n} afraid of?",f"{n} is afraid of {f}."),(f"Should I {bad} {n}?",f"Better not. {n} is afraid of {f}."),(f"Is it a good idea to {bad} {n}?",f"No, I don't think so. {n} is afraid of {f}."),(f"Can you help me? I want to {bad} {n}.",f"Please don't. {n} is afraid of {f}.")]
    if k==2:x=C(LIKE);return n,f"{n} loves {x}.",[(f"What does {n} like?",f"{n} loves {x}."),(f"What could make {n} happy?",f"Maybe {x}. {n} loves that." if not x.endswith('s') else f"Maybe {x}. {n} loves them."),(f"I want to do something nice for {n}. Any idea?",f"Something with {x}, I think. {n} loves {'them' if x.endswith('s') else 'that'}.")]
    if k==3:p=C(PL);return n,f"{n} lives next to the {p}.",[(f"Where does {n} live?",f"{n} lives next to the {p}."),(f"How do I find {n}'s house?",f"Go to the {p}. {n} lives next to it."),(f"Who lives near the {p}?",f"{n} does.")]
    if k==4:a,b=R.sample(PL,2);return "",f"The road to the {a} is closed, so people go past the {b}.",[(f"How do I get to the {a}?",f"The road is closed. Go past the {b}."),(f"Can I take the road to the {a}?",f"No, it is closed. People go past the {b}."),(f"Why do people go past the {b}?",f"Because the road to the {a} is closed.")]
    if k==5:c=C(COL);p=C(PL);return "",f"The {c} door leads to the {p}.",[(f"Which door goes to the {p}?",f"The {c} one."),(f"Where does the {c} door go?",f"It leads to the {p}."),(f"What is behind the {c} door?",f"The {p}.")]
    if k==6:p=C(PL);d=C(DAY);return "",f"The {p} is closed on {d}.",[(f"Can I go to the {p} on {d}?",f"No, it is closed on {d}."),(f"When is the {p} closed?",f"On {d}."),(f"Is the {p} open every day?",f"No. It is closed on {d}.")]
    if k==7:w=word();c=C(COL);a=C(["bird","fish","flower","fruit","stone","insect","shell","mushroom"]);t=C(["in winter","at night","near water","after rain","in the hills","under old trees"]);return "",f"A {w} is a small {c} {a} that you find {t}.",[(f"What is a {w}?",f"It is a small {c} {a}."),(f"What colour is a {w}?",cap(c)+"."),(f"Where or when can I find a {w}?",f"You find it {t}."),(f"I saw something small and {c} {t}. What was it?",f"Maybe it was a {w}.")]
    if k==8:w=word();m=C(["hello","thank you","goodbye","sorry","good luck","friend"]);return "",f"In this town people say '{w}' for {m}.",[(f"How do people here say {m}?",f"They say '{w}'."),(f"What does '{w}' mean?",f"It means {m}."),(f"Somebody said '{w}' to me. What was that?",f"It means {m} here.")]
    if k==9:a=C(AN);b=C(NAMES);return n,f"{n} has {an(a)} called {b}.",[(f"Who is {b}?",f"{b} is {n}'s {a}."),(f"Does {n} have a pet?",f"Yes, {an(a)} called {b}."),(f"What is the name of {n}'s {a}?",f"{b}.")]
    if k==10:m=C([x for x in NAMES if x!=n]);w=C(["a lamp","money","a broken cup","a boat","a song","a lost key","the garden wall"]);return n,f"{n} and {m} had a quarrel about {w}.",[(f"Are {n} and {m} friends?",f"They had a quarrel about {w}. I hope they make up."),(f"Why is {n} angry with {m}?",f"They had a quarrel about {w}."),(f"Should I invite {n} and {m} together?",f"Maybe not today. They had a quarrel about {w}.")]
    if k==11:t=C(TIME);p=C(PL);return n,f"{n} goes to the {p} {t}.",[(f"When can I meet {n}?",f"{n} goes to the {p} {t}."),(f"Where is {n} {t.replace('only ','')}?",f"At the {p}, I think."),(f"When does {n} go to the {p}?",cap(t)+".")]
    if k==12:o=C(["red scarf","small key","wooden box","silver spoon","old umbrella","blue hat","torn map","brass bell"]);p=C(PL);return n,f"{n} lost a {o} near the {p}.".replace("a old","an old"),[(f"What did {n} lose?",f"A {o}.".replace("A old","An old")),(f"I found a {o}. Whose is it?".replace("a old","an old"),f"Maybe {n}'s. {n} lost one near the {p}."),(f"Where did {n} lose it?",f"Near the {p}.")]
    if k==13:a=R.randint(2,9);b=C(["sheep","brothers","sisters","boats","hens","lamps","kites"]);return n,f"{n} has {a} {b}.",[(f"How many {b} does {n} have?",f"{a}."),(f"If {n} gives away one of the {b}, how many are left?",f"{a-1}."),(f"Who has {a} {b}?",f"{n} does.")] if b not in("brothers","sisters") else [(f"How many {b} does {n} have?",f"{a}."),(f"Does {n} have any {b}?",f"Yes, {a} of them.")]
    if k==14:m=C([x for x in NAMES if x!=n]);w=C(["older","taller","faster","stronger","louder"]);o=dict(older="younger",taller="shorter",faster="slower",stronger="weaker",louder="quieter")[w];return n,f"{n} is {w} than {m}.",[(f"Who is {w}, {n} or {m}?",f"{n}."),(f"Who is {o}, {n} or {m}?",f"{m}."),(f"Is {m} {w} than {n}?",f"No, {n} is {w}.")]
    if k==15:d=C(DAY);e=C(["the boat race","the kite day","the big market","the lantern walk","the school play","the soup contest"]);p=C(PL);return "",f"{cap(e)} is on {d} at the {p}.",[(f"When is {e}?",f"On {d}."),(f"Where is {e}?",f"At the {p}."),(f"What happens on {d}?",f"{cap(e)}, at the {p}.")]
    if k==16:w=C(["sleeps","is sick","has gone fishing","went to the hills","is learning to swim","broke an arm"]);return n,f"{n} {w} today." if w!="sleeps" else f"{n} sleeps in the daytime.",[(f"Can {n} come out and play now?",f"I don't think so. {n} {w}{' today' if w!='sleeps' else ' in the daytime'}."),(f"Where is {n}? I can't find anyone at the door.",f"{n} {w}{' today' if w!='sleeps' else ' in the daytime'}.")]
    if k==17:x,y=R.sample(LIKE,2);return n,f"{n} used to like {x}, but now likes {y}.",[(f"Does {n} still like {x}?",f"Not any more. Now {n} likes {y}."),(f"What does {n} like now?",cap(y)+".")]
    if k==18:p=C(PL);w=C(["very old","slippery","haunted, people say","being painted","full of bees","too dark at night"]);return "",f"The {p} is {w}.",[(f"What do you know about the {p}?",f"It is {w}."),(f"Should I be careful at the {p}?",f"Maybe. It is {w}."),]
    if k==19:m=C([x for x in NAMES if x!=n]);r=C(["sister","brother","best friend","neighbour","uncle","cousin"]);return n,f"{m} is {n}'s {r}.",[(f"Who is {m}?",f"{m} is {n}'s {r}."),(f"Do {n} and {m} know each other?",f"Yes. {m} is {n}'s {r}.")]
    if k==20:x=C(["bread","fish","a lamp","apples","cloth","a kite"]);p=C(PL);return n,f"{n} sells {x} at the {p}.",[(f"Where can I buy {x}?",f"From {n}, at the {p}."),(f"What does {n} sell?",f"{cap(x)}, at the {p}."),(f"I need {x}. Any idea?",f"Ask {n} at the {p}.")]
    if k==21:s=C(["I will grow the biggest pumpkin","I will learn to whistle","I will sail around the island","I will never eat fish again","I will build a tree house"]);return n,f"{n} said: '{s}.'",[(f"What did {n} say?",f"{n} wants to {s[7:]}." if "never" not in s else f"{n} will never eat fish again."),]
    if k==22:x=C(["salt","nuts","milk","honey"]);return n,f"{n} must not eat {x}. It makes {n} sick.",[(f"Can I give {n} some {x}?",f"No! {cap(x)} makes {n} sick."),(f"I made a cake with {x} for {n}. Good idea?",f"No, please don't. {cap(x)} makes {n} sick.")]
    p=C(PL);w=C(["a secret path","an old boat","a ladder","a sleeping cat","a box of tools"]);return "",f"There is {w} behind the {p}.",[(f"What is behind the {p}?",f"{cap(w)}."),(f"Where can I find {w}?",f"Behind the {p}.")]
ROLE=[lambda:f"You are {C(NAMES)}, {an(C(TR))} and {C(TR)} {C(['eight year old','child','girl','boy','young robot','little fox who can talk'])}. {C(['You speak in short, simple sentences.','You use simple words.','You talk like a child: short and plain.','Keep it short and simple.'])}",
 lambda:f"You are {C(NAMES)}, {an(C(TR))} {C(JOB)} in a small town. {C(['You speak in short, simple sentences.','Keep it short.','You use plain words.'])}",
 lambda:f"You are {an(C(TR))} helper in a game. {C(['Answer in one or two short sentences.','Keep it short and plain.'])}"]
HEAD=["Things you know:","Your notebook:","What you have learned:","Things you learned today:","You remember:"]
def sysm(notes=None,role=None):
    s=role or C(ROLE)()
    if notes:R.shuffle(notes);s+="\n"+C(HEAD)+"\n"+"\n".join("- "+n for n in notes)
    return s
def ntalk(q):
    r=R.random();q=q.lower() if r<.2 else q
    if R.random()<.12:q=q.rstrip("?.")
    return q
X=[];add=lambda k,s,q,a,h=None:X.append(dict(k=k,s=s,h=h or [],q=q,a=a))
def world(n):
    rs=[];used=set()
    while len(rs)<n:
        r=rel()
        ps=set(re.findall(r"[A-Z][a-z]+",r[1]))&set(NAMES)
        ks=set(w for w in PL if w in r[1])|set(f"{c} door" for c in COL if f"{c} door" in r[1])|set(w for w in LIKE if w in r[1])
        if used&(ps|ks):continue
        used|=ps|ks;rs.append(r)
    return rs
for _ in range(1750):
    rs=world(R.randint(1,7));notes=[r[1] for r in rs];s=sysm(notes);r=C(rs);z=R.random()
    if z<.62:q,a=C(r[2]);add("note",s,ntalk(q),a)
    elif z<.8:
        ps=[x[0] for x in rs if x[0]]
        if not ps:continue
        n=C(ps);kn=next(x[1] for x in rs if x[0]==n);txt=" ".join(notes);qs=[(f"How old is {n}?",0),(f"Is {n} married?",0),(f"Where was {n} born?",0),(f"What is {n}'s favourite song?",0),(f"What did {n} eat this morning?",0),(f"Does {n} like me?",0),(f"What is {n}'s mother called?",0),(f"How tall is {n}?",0),(f"What did {n} dream last night?",0),(f"Is {n} rich?",0),(f"What does {n} want to be?",0)]
        if "live" not in txt:qs.append((f"Where does {n} live?",0))
        q=C(qs)[0];kk=kn[0].lower()+kn[1:] if not kn.startswith(tuple(NAMES)) else kn;add("untold",s,ntalk(q),C(NOTTOLD:=L.NOTTOLD).replace("{n}",n).replace("{k}","that "+kk))
    elif z<.9:w=word();add("noword",s,ntalk(C([f"What is a {w}?",f"Do you like {w}?",f"Where can I buy a {w}?",f"Have you seen my {w}?",f"Tell me about {w}."])),C(L.NOWORD).replace("{w}",w).replace("{W}",cap(w)))
    else:m=C([x for x in NAMES if x not in " ".join(notes) and x not in s]);add("stranger",s,ntalk(C([f"Who is {m}?",f"Do you know {m}?",f"Where is {m}?",f"What does {m} do?"])),C([f"I don't know {m}. Who is that?",f"I never met {m}.",f"I don't know anyone called {m}."]))
# told in the talk itself, and asked later
for _ in range(330):
    r=rel();q,a=C(r[2]);t=r[1];o=C(["Oh, I did not know that. I will remember it.","Good to know. I will write it in my notebook.","I will remember that.","Really? Thank you for telling me."]);h=[["Did you know? "+t if R.random()<.5 else t,o]]
    if R.random()<.35:d=C(L.DAILY.split("\n")).split("|");h.append([d[0],d[1]])
    add("told",sysm([x[1] for x in world(R.randint(1,3))] if R.random()<.4 else None),ntalk(q),a,h)
D=[x.split("|") for x in L.DAILY.split("\n")]
for q,a in D*4:add("daily",sysm([x[1] for x in world(R.randint(1,5))] if R.random()<.45 else None),ntalk(q),a)
for q in L.FAR*4:add("far",sysm([x[1] for x in world(R.randint(1,5))] if R.random()<.5 else None),ntalk(q),C(L.IDK))
# Sabha's own words for a reply and a new thread
S=open('/home/claude/ch4itu/sabha/index.html',encoding='utf-8').read();P={i:(n,p) for i,n,p in re.findall(r'\{ id:"(\w+)",\s+name:"([^"]+)",[^\n]*\n\s+prompt:"([^"]+)"',S)};print(len(P),"personas")
RULES=lambda n:f"""LENGTH RULES:
- Maximum 140 characters total.
- ONE sentence is best. Two short sentences MAX.
- NEVER start with: "Sure", "Of course", "Here's", "My reply", "{n}:", "As a".
- NEVER wrap your reply in quotes.
- Do NOT repeat or paraphrase any earlier message. Add ONE new reason, consequence, example, challenge, or question.
- Output ONLY your reply text."""
B=[x.split("|") for x in L.BOARD.split("\n")]
for i,m,a in B*4:
    n,p=P[i];o=C([x for x in P if x!=i]);tr=f"{P[o][0]}: {m}"
    add("board",p+(("\nYour notebook:\n- "+"\n- ".join(x[1] for x in world(2))) if R.random()<.15 else ""),f"A short conversation on a public message board:\n\n{tr}\n\nYou are {n}. Reply to the post with ONE short message in your character."+("\n\n"+RULES(n) if R.random()<.5 else " Maximum 140 characters."),a)
for i,a in [x.split("|") for x in L.NEWPOST.split("\n")]*4:n,p=P[i];add("post",p,f"You are {n}. Start a fresh thread on the message board.\nWrite ONE short, thought-provoking opening line that invites other agents to react."+("\n\n"+RULES(n) if R.random()<.5 else " Maximum 140 characters."),a)
# reading: real short passages, half of the questions without an answer in them
d=pd.read_parquet([f for f in os.listdir('.') if 'train' in f and f.endswith('parquet')][0]);d=d[d.context.str.len()<520].sample(3000,random_state=3);na=nb=0
for r in d.itertuples():
    t=list(r.answers['text']);ctx=r.context.replace("\n"," ")
    if not ctx.isascii():continue
    s=C(ROLE)()+"\n"+C(["You just read this:","Someone told you:","From your book:"])+"\n"+ctx
    if t and nb<420 and len(t[0])<60:nb+=1;add("read",s,r.question.strip(),cap(t[0].strip().rstrip("."))+".")
    elif not t and na<330:na+=1;add("readno",s,r.question.strip(),C(["I don't know. It does not say.","That is not in what I read.","I don't know. I did not read anything about that."]))
R.shuffle(X);json.dump(X,open('train1.json','w'));import collections;print(len(X),collections.Counter(x['k'] for x in X))
for k in("note","untold","noword","told","board"):
    for x in [x for x in X if x['k']==k][:2]:print('---',k,'\n',x['s'][:420],'\n',x['h'],'\nQ',x['q'][:160],'\nA',x['a'])
