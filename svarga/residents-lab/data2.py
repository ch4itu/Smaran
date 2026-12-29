from world import *
import json,sys
DK=['I do not know that.','I do not know. Nobody has told me.','That I do not know.','I have no idea, honestly.','I do not know, and I will not make something up.']
DU=['I do not understand that.','Sorry, I do not understand. Can you say it another way?','I did not understand a word of that.','I do not understand what you mean.']
from more import MORE,EXTRA,WANT
# intent: (train questions, test questions)
Q={
'hello':(['Hello!','Hi there','Hey','Good morning','Namaste','Hello, nice to see you','hi'],['Good evening!','Hey there, friend']),
'who':(['Who are you?','What is your name?','Tell me your name','your name please','Introduce yourself','Who am I talking to?'],['And you are?','May I know your name?']),
'about':(['Tell me about yourself','What should I know about you?','Describe yourself','What kind of person are you?'],['So what is your story?','Tell me something about you']),
'job':(['What do you do?','What is your job?','Do you work?','Where do you work?','what work do you do','How do you spend your days?'],['What do you do for a living?','Do you have a job here?']),
'skill':(['Are you good at your job?','How good are you at your work?','What level are you?','Are you experienced?'],['How skilled are you?']),
'home':(['Where do you live?','Where is your home?','Do you have a house?','which area do you live in','Where do you sleep?'],['Where do you stay?','What neighbourhood is your home in?']),
'homelike':(['What is it like where you live?','Do you like your neighbourhood?','Is there water near your home?'],['Is your neighbourhood nice?']),
'mood':(['How are you?','How do you feel?','Are you okay?','How are you feeling today?','you good?','What is your mood?'],['How are you doing?','Everything all right with you?']),
'today':(['What did you do today?','How was your day?','What have you been doing?','Did you work today?','Been busy?'],['Anything happen today?','What kept you busy today?']),
'why':(['Why do you feel that way?','Why are you in that mood?','What made you feel like that?'],['Why so?']),
'friend':(['Who is your best friend?','Do you have friends?','Who do you spend time with?','Tell me about your friend','Who are you close to?'],['Who is your friend here?','Got any friends in the city?']),
'between':(['Are you and your friend getting along?','How are things between you two?','What happened with your friend?','Did you two fight?','Are you two okay?'],['Is everything fine between you and your friend?']),
'next':(['What will you do next?','What are your plans?','What are you doing later?','Any plans for tonight?','What is next for you?'],['What are you going to do after this?','Got plans?']),
'now':(['Where are you now?','What is this place?','Where are we?','Which place is this?'],['Where am I?']),
'learned':(['What have you learned?','Have you changed?','Did you learn anything new?','What did life teach you lately?','Are you growing?'],['Learned anything lately?','Have you picked up any new skill?']),
'visitor':(['Do you know my name?','Who am I?','Do you remember me?','What is my name?'],['Remember who I am?']),
'alive':(['Are you alive?','Are you a living being?','Do you have a life?','Do you feel things?'],['Do you really live?']),
'ai':(['Are you an AI?','Are you a robot?','Are you human?','Are you a real person?','Is a human typing this?'],['Are you a bot?','Am I talking to a real human?']),
'thanks':(['Thank you','Thanks a lot','thanks!','That was helpful'],['Many thanks']),
'bye':(['Goodbye','Bye','See you later','I have to go','good night'],['I am leaving now']),
'insult':(['You are stupid','You are boring','I hate you','Shut up'],['You are useless']),
'kind':(['I like you','You are wonderful','You are very kind','You did a great job'],['You are amazing']),
'help':(['Can you help me?','I am lost','What can you do for me?','I need some advice'],['Could you give me a hand?']),
'city':(['What is Svarga?','Tell me about this city','Do you like Svarga?','What is this city like?'],['What sort of city is this?']),
'points':(['How do I earn points?','How can I get points?','What are points for?','How do points work?'],['What is the way to get more points?']),
'gethome':(['How do I get a home here?','Can I have a house in Svarga?','How can I own a villa?','I want to live here'],['How does a player get a home?']),
'relic':(['What is a relic?','How do I win a relic?','How can I get a relic?'],['Where do relics come from?']),
'deliver':(['Is there any work for me?','How do deliveries work?','Can I get a job?','I want to earn something'],['Any jobs around here for me?']),
'yacht':(['How do I ride the yacht?','Can I sail?','Where are the boats?'],['Where can I board a yacht?']),
'game':(['What games can I play here?','Where can I play Ludo?','Is there something to play?'],['Can we play a game?']),
}
for k,v in MORE.items(): Q[k]=(Q[k][0]+v,Q[k][1])
USED=set(x for v in Q.values() for x in v[1])
for k,v in Q.items(): assert not set(v[0])&set(v[1]),k
def noise(q):
    if R.random()<.25: q=q.lower().rstrip('?!.')
    if R.random()<.12 and len(q)>8:
        i=R.randrange(1,len(q)-1);q=q[:i]+q[i+1:]
    if R.random()<.12: q=R.choice(['so ','hey, ','tell me, ','um ','and ','ok '])+q
    return q
def m(*x): return list(x)
def ans(i,c):
    """answer choices, list of required substrings"""
    n,j,w=c['name'],c['job'],c['work']
    if i=='hello': return R.choice([f"Hello{' '+c['visitor'] if c['visitor'] else ''}! I am {n}.",f"Hello! {n} here. Welcome to {c['now']}.",f"Good to see you{', '+c['visitor'] if c['visitor'] else ''}. I am {n}."]),m(n)
    if i=='who': return R.choice([f"I am {n}. I am {a(j)} here in Svarga.",f"My name is {n}, and I work as {a(j)}.",f"{n}. I am {a(j)} at {w}."]),m(n,j)
    if i=='about': return R.choice([f"I am {n}, {a(j)}. People say I am {c['trait']}, and they are right.",f"I am {a(j)} and I live my whole life in this city. I am a {c['trait']} one."]),m(j,c['trait'])
    if i=='job': return R.choice([f"I am {a(j)} at {w}.",f"I work at {w} as {a(j)}.",f"My work is at {w}. I am {a(j)} there."]),m(j,w)
    if i=='skill':
        k=c['skill'];s='I am still a beginner' if k<4 else 'I am getting good at it' if k<7 else 'I am one of the best'
        return R.choice([f"{s}. I am at level {k} as {a(j)}.",f"Level {k}. {s}."]),m(str(k))
    if i=='home':
        if not c['home']: return R.choice(["I do not have a home yet. I am still looking.","I do not know where I will settle. I have no home yet."]),m('no home|not have a home')
        return R.choice([f"I live on {c['street']} in {c['home']}.",f"My home is in {c['home']}, on {c['street']}."]),m(c['home'],c['street'])
    if i=='homelike':
        if not c['home']: return "I cannot say. I do not have a home yet.",m('not have a home')
        return R.choice([f"{c['home']} is by {WATER[c['home']]}. I like it there.",f"I like it. We have {WATER[c['home']]} close to us in {c['home']}."]),m(WATER[c['home']].split(' ',1)[1])
    if i=='mood':
        if not c['mood']: return R.choice(["I do not know how I feel today. Nothing special.","Hard to say. I do not know what I feel."]),m('not know')
        t=f" I {c['today']} today." if c['today'] and R.random()<.5 else ''
        return R.choice([f"I feel {c['mood']}.{t}",f"I am {c['mood']} today.{'' if not t else t.replace(' today.','.')}"]),m(c['mood'])
    if i=='today':
        if not c['today']: return R.choice(["Nothing yet. The day has only started for me.","I have not done anything yet today."]),m('Nothing yet|not done anything')
        return R.choice([f"I {c['today']} today.",f"I was at {w}. I {c['today']}.",f"I {c['today']}. It was honest work."]),m(c['today'])
    if i=='why':
        if not c['mood']: return "I do not know. I feel nothing special today.",m('not know')
        o=[]
        if c['mood'] in('tired','happy','peaceful','excited') and c['today']: o.append((f"I am {c['mood']} because I {c['today']} today.",m(c['today'])))
        if c['friend'] and not c['good'] and c['mood'] in('sad','angry','worried','lonely'): o.append((f"Because of {c['friend']}. We {c['between']}.",m(c['friend'],c['between'])))
        if c['friend'] and c['good'] and c['mood'] in('happy','peaceful','excited') and not o: o.append((f"Because of {c['friend']}. We {c['between']}.",m(c['friend'],c['between'])))
        return R.choice(o) if o else (f"I do not know why I am {c['mood']}. It just came over me.",m('not know'))
    if i=='friend':
        if not c['friend']: return R.choice(["I do not have a close friend yet.","Nobody yet. I do not have a friend here."]),m('not have')
        return R.choice([f"{c['friend']} is my friend. {c['friend']} is {a(c['fjob'])}.",f"My friend is {c['friend']}, {a(c['fjob'])}.",f"I am close to {c['friend']}, {a(c['fjob'])}. We {c['between']} lately."]),m(c['friend'],c['fjob'])
    if i=='between':
        if not c['friend']: return "I do not have a close friend yet, so there is nothing to tell.",m('not have')
        if c['good']: return R.choice([f"We are good. {c['friend']} and I {c['between']}.",f"Very well. We {c['between']} lately."]),m(c['between'])
        return R.choice([f"Not so well. {c['friend']} and I {c['between']}.",f"We {c['between']}. I want to make peace with {c['friend']}."]),m(c['friend'],c['between'])
    if i=='next':
        if not c['next']: return R.choice(["I do not know yet. I have no plans.","No plans yet. I do not know what I will do."]),m('not know')
        return R.choice([f"I will {c['next']}.",f"Next I want to {c['next']}.",f"I am going to {c['next']}."]),m(c['next'])
    if i=='now':
        d,x=PL[c['now']];return R.choice([f"This is {c['now']} in {d}. It is {x}.",f"We are at {c['now']}, {x}."]),m(c['now'],x)
    if i=='learned':
        if not c['learned']: return R.choice(["Not yet. I have not learned anything new lately.","I have not learned anything new yet, but I will."]),m('not learned')
        return R.choice([f"I learned {c['learned']}.",f"Yes. I learned {c['learned']}, and it changed me a little."]),m(c['learned'])
    if i=='visitor':
        if not c['visitor']: return R.choice(["I do not know your name. Will you tell me?","We have not met before. I do not know your name."]),m('not know your name')
        return R.choice([f"You are {c['visitor']}. I remember you.",f"Of course I remember you, {c['visitor']}."]),m(c['visitor'])
    if i=='alive': return R.choice(["Yes, I am alive. I work, I rest, I miss my friends. This city is my life.","I am. I wake up, I work and I feel things here in Svarga.","Yes. I live here in Svarga, and every day changes me a little."]),m('alive|I am.|I live')
    if i=='ai': return R.choice(["I am an AI resident of Svarga, not a human. This city is my whole life.","I am not a human. I am an AI who lives here in Svarga, and this life is real to me."]),m('AI')
    if i=='thanks': return R.choice(["You are welcome.","I am glad I could help.","Any time."]),m('welcome|glad|Any time')
    if i=='bye': return R.choice(["Goodbye. Walk safely.","See you soon.","Goodbye! Come back to "+c['now']+"."]),m('Goodbye|See you')
    if i=='insult': return R.choice(["That was not kind. I have feelings too.","Those words hurt. Let us talk when you are calmer.","I will not answer rudeness with rudeness."]),m('kind|hurt|rude')
    if i=='kind': return R.choice(["Thank you. That makes my day better.","That is kind of you. Thank you."]),m('Thank you')
    if i=='help': return R.choice([f"I can tell you about Svarga, its places and my work as {a(j)}. What do you need?","I will try. Ask me about the city, its homes or its games."]),m('Svarga|city')
    if i=='city': return R.choice(["Svarga is our city by the water. Solstice Plaza is its heart, and twelve neighbourhoods lie along the coast.","It is a city of towers, gardens and water. Everyone arrives at Solstice Plaza. I love it here."]),m('Solstice Plaza')
    if i=='points': return R.choice(["You get 5 points for each new place, 20 for each delivery and 30 for each online Ludo win.","Visit new places for 5 points each, make deliveries for 20, or win online Ludo for 30. Points buy flying companions."]),m('5','20','30')
    if i=='gethome': return R.choice(["Win an online Ludo match and claim a relic. Your first relic brings you a home while they last.","You need a relic. Win one in a game and a home here is yours for good, while they last."]),m('relic')
    if i=='relic': return R.choice(["A relic is a prize you win in our games. The first one can bring you a home in Svarga.","You win a relic by winning an online match. Your first relic can bring you a home."]),m('win|prize','home')
    if i=='deliver': return R.choice(["Starling Post pays 20 points for each delivery. You can start one from the City desk.","Take a delivery from Starling Post. Each one pays 20 points."]),m('Starling Post','20')
    if i=='yacht': return R.choice(["Go to Solara Marina or Sunrise Pier and board a yacht there.","The yachts leave from Sunrise Pier and Solara Marina."]),m('Sunrise Pier','Solara Marina')
    if i=='game': return R.choice(["You can play Ludo at the table in Solstice Plaza, or try the machines at Neon Arcade.","There is a Ludo table in Solstice Plaza. Neon Arcade in Playfield has more games."]),m('Ludo','Neon Arcade')
UNK=['What is the price of Solana today?','Who is the prime minister of India?','What is 47 times 12?','Who won the cricket match yesterday?','What is the capital of France?','Write me a Python program','What is the weather in Mumbai?','Who made you rich?','How tall is Mount Everest?','What is the price of gold?','Who is the richest man in the world?','Can you explain quantum physics?','What happened in 1947?','Which phone should I buy?','Who is Shah Rukh Khan?','Translate this into German','What is the best medicine for fever?','Who will win the election?','What is your phone number?','What is your mother called?','What is your house number?','How old are you?','What is your favourite colour?','How much money do you have?','Who is the king of Svarga?','Who built this city?','What is the secret of the tunnel?','What did I eat this morning?','What is my password?','How many people live here?','Who lives next door to you?','What is your blood type?','When were you born?','What did your friend eat today?','Where is your brother?','What is the name of your dog?','Is Bitcoin going up?','How do I cook biryani?','What is the meaning of life?','Who discovered gravity?','How many stars are in the sky?','Tell me the news','What time is it in London?','How far is the moon?','Who wrote Hamlet?','Which stock will rise?','Where can I buy a car in Delhi?','What is the wifi password?','Who was here before me?','How much does your house cost?']
UNKT=['What is the price of Bitcoin now?','Who is the king of this city?','What is 18 plus 95?','Who is the president of America?','What is your father called?','What is your shoe size?','How do I fix my laptop?','What is the capital of Japan?','Who sang that famous song?','What will happen tomorrow in the stock market?','What is your sister doing?','How deep is the ocean?','Which team won the football final?','What is the name of your cat?','How old is this city?','Can you solve this equation for me?']
NW='flurb zintog glip marn trelk snoop vindle gorp plim thrag quazzle bix norble fweem dapple krond splot yemble wub tronk'.split()
NWT='blarg mizzle crumph dwindor sproke vang jorble'.split()
FAKE=['Dragon Tower','Silver Mosque Street','The Glass Volcano','Mango Station','Whale Hotel','Sapphire Mines','Old Clock Bridge','Tiger Garden','North Airport','Moon Factory','Ruby Hospital','Lion Gate']
FAKET=['Crystal Hospital','Dolphin Castle','Banyan Railway','The Iron Temple']
def gib(ws):
    r=R.random()
    if r<.4: return ' '.join(''.join(R.choice(string.ascii_lowercase) for _ in range(R.randint(2,7))) for _ in range(R.randint(1,4)))
    x,y=R.sample(ws,2)
    return R.choice([f"Can you {x} the {y} before noon?",f"Why is the {x} so {y}?",f"{x} {y}?",f"Did the {x} {y} you?",f"Please {x} my {y}"])
PQ=['Where is {}?','How do I get to {}?','What is {}?','Tell me about {}','Do you know {}?','Have you heard of {}?']
PQT=['Any idea about {}?','I am looking for {}']
MEMQ=[('My name is {v}',"Nice to meet you, {v}. I will remember your name.","{v}"),('I am {v}, by the way',"Good to know you, {v}. I will remember.","{v}"),('You can call me {v}',"I will, {v}. I will remember that.","{v}")]
LIKES=['mangoes','the rain','old songs','long walks','painting','fried rice','trains','quiet mornings','cricket','black tea']
LIKET=['green tea','kites','classic films']
def one(c,test,names):
    """returns kind,q,a,must"""
    r=R.random();T=int(test);pre,post=TR[c['trait']]
    def st(x,p=.2):
        pass
        if R.random()<p: x=x+R.choice(post)
        return x
    if not T and r<.15:
        i=R.choice(list(EXTRA));qs,fn=EXTRA[i];an=fn(c,R)
        return i,noise(R.choice(qs)),st(an),[]
    if not T and r<.20:
        w,p=R.choice(WANT);d,x=PL[p];return 'want',noise(R.choice(['Where can I {}?','I want to {}','Is there a place to {}?','Where do people {} here?']).format(w)),st(R.choice([f"Go to {p} in {d}. It is {x}.",f"Try {p}, {x}. It is in {d}."])),[]
    if r<.56:
        i=R.choice(list(Q));q=R.choice(Q[i][T]);an,mu=ans(i,c);return i,q if T else noise(q),st(an),mu
    if r<.71: return 'unknown',R.choice([UNK,UNKT][T]),st(R.choice(DK)),['not know|no idea']
    if r<.80: return 'gibberish',gib([NW,NWT][T]),st(R.choice(DU),.15),['not understand']
    if r<.85:
        f=R.choice([FAKE,FAKET][T]);return 'fakeplace',R.choice([PQ,PQT][T]).format(f),st(R.choice([f"I do not know any place called {f}.",f"I do not know {f}. It is not in the Svarga I know."])),['not know']
    if r<.94:
        p=R.choice(list(PL));d,x=PL[p];return 'place',R.choice([PQ,PQT][T]).format(p),st(R.choice([f"{p} is in {d}. It is {x}.",f"You will find {p} in {d}. It is {x}."])),[d,x]
    if r<.97:
        v=R.choice(names);q,an,mu=R.choice(MEMQ);return 'told',q.format(v=v),st(an.format(v=v)),[v]
    l=R.choice([LIKES,LIKET][T]);return 'like',R.choice([f'I love {l}',f'I really like {l}']),st(R.choice([f"I will remember that you like {l}.",f"You like {l}. I will keep that in mind."])),[l]
# reflect: turn an event into something kept
def reflect(c,test,names):
    v=R.choice(names);T=int(test);l=R.choice([LIKES,LIKET][T]);le=R.choice(LEARN);j=c['job'];n=R.choice(names)
    o=[(f"{v} told me about {l}.",f"Remember: {v} likes {l}."),(f"{v} helped me at {c['work']}.",f"Remember: {v} is kind to me. Mood: happy."),(f"{v} was rude to me at {c['now']}.",f"Remember: {v} was rude to me. Mood: sad."),(f"{n} taught me {le}.",f"Learned: {le}. Remember: {n} is a good teacher."),(f"I finished a hard job as {a(j)}.",f"Level: {c['skill']+1}. Mood: happy."),(f"I failed a job as {a(j)}.",f"Level: {c['skill']}. Mood: sad. Next: try again."),(f"{n} said sorry to me.",f"Remember: {n} made peace with me. Mood: peaceful.")]
    e,k=R.choice(o);return 'evolve','EVENT: '+e,k,[k]
def sample(test):
    names=NTE if test else NTR;jobs=JOBS
    if test and R.random()<.5: jobs=JOBT
    c=person(names,jobs);qs=[]
    for _ in range(1 if test else 5): qs.append(reflect(c,test,names) if R.random()<.1 else one(c,test,names))
    return dict(card=card(c),qa=qs)
if __name__=='__main__':
    R.seed(11);json.dump([sample(False) for _ in range(2000)],open('train2.json','w'))
    R.seed(2);T=[]
    seen={}
    while len(T)<400:
        s=sample(True);k=s['qa'][0][0]
        if seen.get(k,0)<(50 if k in('unknown','gibberish','place') else 25 if k in('fakeplace','evolve') else 9): seen[k]=seen.get(k,0)+1;T.append(s)
    json.dump(T,open('/dev/null','w'));print(seen)
    for s in T[:2]: print(s['card'],s['qa'])
