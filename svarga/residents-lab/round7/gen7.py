import random,json,re,string,sys
sys.path.insert(0,'.')
from world import *
R=random
NTR+='Aditi Bala Celia Dario Eshan Fiona Gita Harsh Indu Jonas Kavya Leo Maya Nikhil Olga Priya Quinn Rohan Sara Tomas Usha Vera Wren Yash Zara Anil Bella Cyrus Diya Ewan Hana Ivan Jyoti Kamal Lucia Manoj Nadia Oscar Paula Rahul Sunita Tariq Ursula Vivek Willa Asha Boris Deepa Emil Freya'.split()
JOBS.update({
'job guide':('Horizon Guild',['found work for four newcomers','wrote six letters of advice'],['help a new arrival','sort the job cards']),
'glass blower':('Atelier Row',['blew six blue vases','cooled a tall bottle'],['shape a glass swan','clean the furnace']),
'violin teacher':('Velvet Room',['tuned four violins','taught a hard scale'],['play at a wedding','find new strings']),
'clock keeper':('Svarga Forum',['wound the big clock','oiled the brass gears'],['fix the noon bell','polish the clock face']),
'bank teller':('Beacon Bank',['counted coins all morning','opened three accounts'],['balance the ledger','close the counter']),
'film critic':('Lumen Theatre',['watched two old films','wrote a sharp review'],['interview a singer','watch a comedy']),
'stadium keeper':('Crown Stadium',['painted the white lines','swept the stands'],['mow the grass','repair the scoreboard']),
'ride operator':('Wonder Pier',['ran the big wheel','greased the carousel'],['test the swing ride','change the lights']),
'sculptor':('Form Gallery',['carved a stone horse','moved a heavy block'],['finish the bronze lion','sketch a giant hand']),
'shop keeper':('Prism Arcade Mall',['arranged the windows','sold eleven hats'],['count the stock','hang new signs']),
'lifeguard':('Sunrise Strand',['watched the morning swimmers','pulled a boy from the waves'],['check the rescue boat','raise the red flag']),
'park ranger':('Farpoint',['cleared the forest path','counted the owls'],['plant ten oaks','build a wooden bridge']),
'jail guide':('The Bastion',['told ghost stories to visitors','unlocked the old cells'],['lead the night tour','mend an iron door']),
'auctioneer':('Midnight Exchange',['sold a silver lamp','shouted until I was hoarse'],['price the old coins','start the late sale']),
'dance teacher':('Showtime Stage',['taught a fast step','rehearsed the finale'],['choose the music','train a new pair'])})
CON=[('I am ',"I'm "),('I do not ',"I don't "),('I will ',"I'll "),('It is ',"It's "),('it is ',"it's "),('That is ',"That's "),('I have ',"I've "),('do not ',"don't "),('We are ',"We're "),('cannot',"can't"),('You are ',"You're ")]
def con(t):
    for x,y in CON:
        if x=='I have ' and re.search(r'I have (a|no|not) ',t): continue
        t=t.replace(x,y)
    return t
WHY={'happy':['I finished a hard job','the sun is out','a visitor was kind to me'],'tired':['I started before sunrise','I slept badly','the work was heavy'],'worried':['a job is running late','the tide is high','I lost a tool'],'lonely':['nobody came by today','the plaza is empty'],'excited':['the festival is near','I have a new idea'],'peaceful':['the evening is quiet','the water is calm'],'angry':['someone was rude to me','a job went wrong'],'sad':['a job went wrong','I miss an old friend']}
LIKE=['mangoes','the rain','old songs','long walks','painting','fried rice','trains','quiet mornings','cricket','black tea','green tea','kites','classic films','dancing','the sea','biryani','chess','gardens']
def mk(names,jobs):
    n,f,v,x=R.sample(names,4);
    if names is NTR and R.random()<.7: n,f,v=STAND[:3];x=R.choice([z for z in NTR if z not in STAND])
    j=R.choice(list(jobs));p,d,nx=jobs[j];h=R.choice(list(HOODS));good=R.random()<.5
    c=dict(name=n,trait=R.choice(list(TR)),job=j,work=p,skill=R.randint(1,9),home=h,street=HOODS[h],mood=R.choice(list(MOOD)),now=R.choice(list(PL)),today=R.choice(d),friend=f,fjob=R.choice([k for k in JOBS if k!=j]),between=R.choice((GOOD if good else BAD)+['made peace with each other']),next=R.choice(nx),learned=R.choice(LEARN),visitor=v,other=x)
    c['why']=R.choice(WHY[c['mood']]) if R.random()<.5 else None
    c['note']=('likes '+R.choice(LIKE)) if R.random()<.35 else None
    for k,p in [('home',.15),('today',.15),('friend',.12),('next',.15),('learned',.25),('visitor',.4),('mood',.12)]:
        if R.random()<p: c[k]=None
    if names is NTR and R.random()<.45:
        v1,v2=R.sample(V,2);o1,o2=R.sample(O,2)
        if c['today']: c['today']=v1[0]+' '+o1
        if c['next']: c['next']=v2[1]+' '+o2
    c['nofriend']=c['friend'] is None and R.random()<.5
    if names is NTR and R.random()<.4:
        c['street'],c['home']=R.choice([('Horology House','Steampunk'),('Night Market','Cyberpunk'),('Vinyl Club','Retropunk'),('Hangar 09','Dieselpunk')]);c['era']=True
        c['next']=R.choice(['finish my work','walk home','sleep']);f=c['friend']
        if f:
            row=R.random()<.3;c['between']=R.choice(BAD[:3] if row else ['laughed at an old joke','watched the lights together','shared a long walk','told each other stories','made peace with each other','taught each other something'])
            c['why']=f"{f} and I argued" if row else R.choice([f"I had a good evening with {f}",'the work went well']);c['mood']='sad' if row else 'happy'
        if R.random()<.25: c['mood'],c['why']='tired','the work was heavy'
    return c
def card(c):
    s=[f"You are {c['name']}, a {c['trait']} resident of Svarga.",f"Job: {c['job']} at {c['work']}, level {c['skill']}."]
    if c['home']: s.append(f"Home: {c['street']} in {c['home']}.")
    if c['mood']: s.append(f"Mood: {c['mood']}{', because '+c['why'] if c.get('why') else ''}.")
    s.append(f"Now at: {c['now']}.")
    if c['today']: s.append(f"Today: {c['today']}.")
    if c['friend']: s.append(f"Friend: {c['friend']}, {a(c['fjob'])}. Lately: {c['between']}.")
    elif c.get('nofriend'): s.append("Friend: none yet.")
    if c['next']: s.append(f"Next: {c['next']}.")
    if c['learned']: s.append(f"Learned: {c['learned']}.")
    if c['visitor']: s.append(f"Visitor: {c['visitor']}{', '+c['note'] if c.get('note') else ''}.")
    return '\n'.join(s)
def parse(t):
    g=lambda p:(lambda m:m and m.groups())(re.search(p,t,re.M))
    n,tr=g(r'^You are (\w+), an? (\w+) resident');j,w,l=g(r'^Job: (.+) at (.+), level (\d+)\.$');h=g(r'^Home: (.+) in (.+)\.$');m=g(r'^Mood: (\w+)(?:, because (.+))?\.$');vis=g(r'^Visitor: ([^,\n]+?)(?:, (.+))?\.$');f=g(r'^Friend: (\w+), an? (.+?)\. Lately: (.+)\.$')
    o=lambda k:(g(rf'^{k}: (.+)\.$') or [None])[0]
    return dict(name=n,trait=tr,job=j,work=w,skill=int(l),home=h and h[1],street=h and h[0],mood=m and m[0],now=o('Now at'),today=o('Today'),friend=f and f[0],fjob=f and f[1],between=f and f[2],next=o('Next'),learned=o('Learned'),visitor=vis and vis[0],other=None,why=m and m[1],note=vis and vis[1],nofriend='Friend: none yet.' in t)
AI=["I am an AI resident of Svarga, not a human.","I am not human. I am an AI resident, and Svarga is my home.","I am an AI resident, not a human. I live my life here in Svarga."]
DK=["I do not know that.","I do not know the answer to that.","I honestly do not know.","I do not know. Nobody here has told me."]
DU=["I do not understand that.","I did not understand that. Can you say it another way?","I do not understand what you mean."]
CL=["I am not sure what you mean. Could you say a bit more?","I do not know what you are referring to. Can you remind me?"]
C=lambda *x:R.choice(x)
ERA={'Steampunk','Cyberpunk','Retropunk','Dieselpunk'}
ON=lambda c:('at ' if c['home'] in ERA else 'on ')+(c['street'] or '')
good=lambda c:c['between'] not in BAD
nf=lambda c:C("I do not have a close friend yet.","No close friend yet. I am still hoping.") if c['nofriend'] else C("I do not know which friend you mean.","I am not sure who you mean. Can you give me a name?")
def sk(c): k=c['skill'];return 'still learning' if k<4 else 'getting good at it' if k<7 else 'one of the best'
def mood(c):
    if not c['mood']: return C("I am not sure how I feel today.","I do not know how I feel today.")
    w=f" because {c['why']}" if c['why'] and R.random()<.7 else ''
    return C(f"I feel {c['mood']} today{w}.",f"I am {c['mood']}{w}.",f"{c['mood'].capitalize()}, honestly{w}.")
def why(c,m=None):
    if m and c['mood'] and m!=c['mood']: return f"I am not {m}. I am {c['mood']} today."
    if not c['mood']: return "I am not sure how I feel, so I cannot say why."
    if c['why']: return C(f"I am {c['mood']} because {c['why']}.",f"Because {c['why']}.")
    return C(f"I am {c['mood']}, but I do not know why.",f"I am not sure why I feel {c['mood']}.")
def between(c):
    if not c['friend']: return nf(c)
    f,b=c['friend'],c['between']
    if good(c): return C(f"We are good. {f} and I {b}.",f"{f} and I {b} lately. We are close.",f"It is going well. We {b}.")
    return C(f"Not so well. {f} and I {b}.",f"{f} and I {b}. It still bothers me.",f"We {b}. I would like to make peace with {f}.")
def pl(p): d,x=PL[p];return C(f"{p} is in {d}. It is {x}.",f"It is {x}, over in {d}.",f"You will find {p} in {d}. It is {x}.")
D=lambda c,k,y,*n:C(*y) if c[k] else C(*n)
# intent: wordings (the last two are kept out of training), answer
I={
'hello':("Hello!|Hi|Hey there|Good morning|Good evening|Namaste|hii|Hello {n}|hi {n}!|yo|Good afternoon|hey, nice to meet you|sup|Vanakkam|Hey {n}, long time|Good evening to you|Morning!",lambda c:C(f"Hello{' '+c['visitor'] if c['visitor'] else ''}! I am {c['name']}.",f"Hi{', '+c['visitor'] if c['visitor'] else ' there'}. Welcome to {c['now']}.",f"Good to see you{', '+c['visitor'] if c['visitor'] else ''}. I am {c['name']}.")),
'who':("Who are you?|What is your name?|What's your name?|your name pls|Introduce yourself|Who am I talking to?|And you are?|May I know your name?|What do people call you?|who r u|What should I call you?|Hi, who's this?|Sorry, what was your name again?|Tell me your good name|you are who?|who's this?|Who am I speaking with?|Your good name please?",lambda c:C(f"I am {c['name']}, {a(c['job'])} here in Svarga.",f"My name is {c['name']}. I work as {a(c['job'])}.",f"{c['name']}. I am {a(c['job'])} at {c['work']}.")),
'about':("Tell me about yourself|Describe yourself|What are you like?|So what's your story?|What kind of person are you?|Tell me your story|What should I know about you?|I want to know you better|What's your life like?|Tell me something about you|say something about yourself|Who is {n}, really?|Give me your life story",lambda c:C(f"I am {c['name']}, {a(c['job'])}. People call me {c['trait']}, and they are right.",f"I am {a(c['job'])} at {c['work']}, and a {c['trait']} one. Svarga is my whole life.")),
'job':("What do you do?|What's your job?|What work do you do?|Where do you work?|Do you work?|What do you do for a living?|What is your profession?|wat work u do|Your job?|How do you earn your keep?|What's your work here, {n}?|Which place do you work at?|Do you have a job here?|What keeps you busy in life?|What is your occupation?|So what's your trade?",lambda c:C(f"I am {a(c['job'])} at {c['work']}.",f"I work at {c['work']} as {a(c['job'])}.",f"I am {a(c['job'])}. You will find me at {c['work']}.")),
'skill':("Are you good at your job?|How good are you at it?|What level are you?|What's your level?|Are you experienced?|How skilled are you?|Are you an expert?|Are you a beginner?|ur level?|What level are you at work?|Are you good at being {aj}?|How far have you come in your work?|Are you any good?|Which level have you reached?",lambda c:C(f"I am at level {c['skill']}, {sk(c)}.",f"Level {c['skill']} as {a(c['job'])}. I am {sk(c)}.")),
'jobskill':("What level are you and what is your work?|What's your job and level?|Tell me your job and your level|What do you do, and are you good at it?|Your work and level?",lambda c:C(f"I am {a(c['job'])} at {c['work']}, level {c['skill']}.",f"I work as {a(c['job'])}, and I am at level {c['skill']}.")),
'likejob':("Do you like your job?|Do you enjoy your work?|Do you love what you do?|Do you like being {aj}?|Are you happy with your work?|Are you glad you do this work?|Is it fun being {aj}?|Do you like working at {w}?",lambda c:C(f"Yes, I do. {c['work']} is my place in this city.",f"Yes. Being {a(c['job'])} suits me.",f"It is hard some days, but I like being {a(c['job'])}.")),
'home':("Where do you live?|Where is your home?|Where's your house?|Do you have a home?|Where do you stay?|Which neighbourhood are you from?|What neighbourhood is your home in?|Which street do you live on?|where u stay|What's your address?|Where do you sleep?|Do you live nearby?|Hey, so where do you stay these days?|Which area is your home in?|Where do you go after work?|Where's home for you?|Which part of town do you live in?",lambda c:D(c,'home',[f"I live {ON(c)} in {c['home']}.",f"My home is {ON(c)} in {c['home']}.",f"Home is {c['home']}, {ON(c)}."],"I do not know where my home is.","I cannot tell you. I do not know where my home is.")),
'homelike':("Is your home near the water?|Is there water near your home?|Do you live near the sea?|Is your neighbourhood nice?|What's it like where you live?|What can you see from your home?|Do you like where you live?|Is it beautiful near your house?|How's your neighbourhood?",lambda c:D(c,'home',[*([f"{c['home']} is by {WATER[c['home']]}. I like it there.",f"Yes, {c['home']} is close to {WATER[c['home']]}."] if c['home'] in WATER else [f"I live in {c['home']}, and I like it there."])],"I do not know where my home is, so I cannot say.")),
'mood':("How are you?|How do you feel?|Are you okay?|How are you feeling today?|How are you doing?|What's your mood?|whats up|how r u|you good?|Everything all right?|How's life?|How is it going?|yo whats up|Is something wrong?|Everything all right with you?|kaise ho|You look different today, all ok?|How's your heart today?|Feeling fine?|All good with you?",mood),
'why':("Why do you feel that way?|Why are you in that mood?|What made you feel like that?|Why are you feeling this way?|What put you in this mood?|What's the reason for your mood?|How come you feel like that?|What brought this mood on?",why),
'whym':("Why are you {m}?|You look {m}, what's up?|What made you {m}?|Why so {m}?|How come you're {m}?|You seem {m}. What happened?|why u {m}|Who made you {m}?|What's making you {m}?",lambda c:why(c,c['m'])),
'today':("What did you do today?|How was your day?|What have you been doing?|Did you work today?|Anything happen today?|What kept you busy today?|What have you been up to?|What did you finish today?|Tell me about your day|Was it a busy day?|How did work go today?|So what got done today?|What did you do this morning?|Been busy?|What happened with you today?|How did your day go?",lambda c:D(c,'today',[f"I {c['today']} today.",f"I was at {c['work']}. I {c['today']}.",f"Good, honest work. I {c['today']}."],"I cannot recall what I did today.","I do not know what I did today. It is a blur.")),
'friend':("Who is your best friend?|Who is your friend?|Do you have friends?|Got any friends?|Who do you hang out with?|Who do you spend time with?|Who are you close to?|Who's your pal?|Who do you trust?|So {n}, who do you hang out with?|ur best friend who|Do you have anybody here?|Who's your closest friend?|Do you have a friend in this city?",lambda c:C(f"My friend is {c['friend']}, {a(c['fjob'])}.",f"{c['friend']}. {c['friend']} is {a(c['fjob'])}.",f"I am close to {c['friend']}, {a(c['fjob'])}.") if c['friend'] else nf(c)),
'fwho':("Who is {f}?|who's {f}|Do you know {f}?|Tell me about {f}|Is {f} your friend?|Who's {f} to you?|What is {f} like?|How do you know {f}?|Have you met {f}?|{f} who?|Who might {f} be?|What can you tell me about {f}?",lambda c:C(f"{c['friend']} is my friend, {a(c['fjob'])}.",f"{c['friend']} is {a(c['fjob'])} and my friend. We {c['between']} lately.")),
'fjob':("What does {f} do?|What does {f} do for work?|What's {f}'s job?|Does {f} work?|What is {f}'s work?|What does your friend do?|What's your friend's job?|{f} works as what?|What job does {f} have?|How does {f} earn a living?|What's {f}'s profession?",lambda c:C(f"{c['friend']} is {a(c['fjob'])}.",f"{c['friend']} works as {a(c['fjob'])}.")),
'notme':("Are you {f}?|Is your name {f}?|You're {f}, right?|Hi {f}!|Aren't you {f}?|So you are {f}?",lambda c:C(f"No, I am {c['name']}. {c['friend']} is my friend.",f"I am {c['name']}. {c['friend']} is my friend, {a(c['fjob'])}.")),
'funk':("Where does {f} live?|How old is {f}?|What is {f}'s favourite food?|What's {f} doing now?|Where is {f} now?|What is {f}'s surname?|Is {f} married?|What level is {f}?|How is {f} feeling?|What did {f} do today?|When did you meet {f}?|What does {f} think of me?|What is {f}'s phone number?|What did {f} have for lunch?",lambda c:C(f"I do not know that about {c['friend']}.","I do not know. You would have to ask "+c['friend']+".",f"{c['friend']} has not told me that.")),
'other':("Who is {x}?|Do you know {x}?|What does {x} do?|Where is {x}?|Tell me about {x}|Is {x} your friend?|Have you seen {x}?|Where does {x} live?|What do you think of {x}?|Any news of {x}?",lambda c:C(f"I do not know {c['other']}.",f"I do not know anyone called {c['other']}.",f"{c['other']}? I do not know who that is.")),
'between':("How are things with {f}?|Are you and {f} getting along?|What happened with {f}?|Did you fight with {f}?|How are you and your friend?|Are you two okay?|What did you and {f} do lately?|Is everything fine with {f}?|What happened between you two?|Do you still like {f}?|Did you two argue?|How is your friendship going?|What's going on with you and {f}?|All well between you and {f}?|How's it going with your friend?",between),
'forgive':("Will you forgive {f}?|Will you make peace with {f}?|Did you say sorry to {f}?|Will you talk to {f} again?|Can you two make up?|Do you want to say sorry?|Will you patch things up with {f}?|Have you made up with {f}?",lambda c:nf(c) if not c['friend'] else C(f"There is nothing to forgive. {c['friend']} and I are on good terms.",f"We are fine already. We {c['between']}.") if good(c) else C(f"Not yet. We {c['between']}, but I want to make peace.",f"I hope so. {c['friend']} matters more to me than an argument.")),
'next':("What will you do next?|What are your plans?|What are you doing later?|Any plans for tonight?|What's next for you?|What are you doing tonight?|What will you do tomorrow?|Got something to do this evening?|What are you working on next?|Got plans?|What's the plan?|aage kya plan hai|What will you do after this?|Doing anything later?|What's coming up for you?|Anything planned for this evening?",lambda c:D(c,'next',[f"I am going to {c['next']}.",f"Next I will {c['next']}.",f"I want to {c['next']}."],"I am not sure what is next for me.","I do not know yet. I have no plan in mind.")),
'now':("Where are you now?|What is this place?|Where are we?|Where am I?|Which place is this?|What's this place called?|I'm lost, where is this?|Where are you standing?|What place am I in?|Tell me about this place|Which part of the city is this?|Can you tell me where I am?",lambda c:C(f"This is {c['now']} in {PL[c['now']][0]}. It is {PL[c['now']][1]}.",f"You are at {c['now']}, {PL[c['now']][1]}.")),
'whyhere':("What brings you here?|Why are you here?|What are you doing here?|What are you doing at {p}?|How come you're at {p}?|What brings you to {p}?",lambda c:C(f"I am at {c['now']} just now. It is {PL[c['now']][1]}.",f"I am simply here, at {c['now']}. It is {PL[c['now']][1]}.")),
'learned':("What have you learned?|Did you learn anything new?|Learned anything lately?|What did you learn?|What did you learn recently?|Have you picked up a new skill?|Have you changed?|Are you growing?|What's new with you?|Did someone teach you something?|kuch naya seekha?|Anything new you know?|Have you learnt anything?|Taught yourself anything new?|What's the latest thing you learned?",lambda c:D(c,'learned',[f"I learned {c['learned']}.",f"Yes. I learned {c['learned']}, and it changed me a little."],"I cannot recall what I learned lately.","I do not know that I have learned anything new lately.")),
'visitor':("Do you know my name?|What is my name?|Who am I?|Do you remember me?|Remember who I am?|Do you know who I am?|Do you recognise me?|What's my name?|Have we met?|You know me, right?|Say my name|Did you forget me?|Know who I am?|Do I look familiar?",lambda c:C(f"You are {c['visitor']}. I remember you.",f"Of course. You are {c['visitor']}.") if c['visitor'] else C("I do not know your name yet. What should I call you?","I do not know your name. Will you tell me?")),
'vlike':("What do I like?|Do you know what I like?|Do you remember what I like?|What did I tell you I love?|What are my likes?|Remember my favourite thing?",lambda c:C(f"You like {c['note'][6:]}. I remember.",f"I remember that you like {c['note'][6:]}.") if c['visitor'] and c['note'] else C("I do not know what you like. Tell me.","I do not know yet. What do you like?")),
'alive':("Are you alive?|Do you have a life?|Do you exist?|Are you living?|Do you have feelings?|Do you feel things?|Do you sleep?|Do you have a soul?|What is it like to be you?|Do you really live here?|Is this life real to you?|Do you have a real life?|Are you a living thing?",lambda c:C("I live my life here in Svarga: work, friends, good days and bad. I am an AI resident, not a human.","I have a life here in Svarga. I am an AI resident, not a human, and this city is my home.")),
'ai':("Are you an AI?|Are you a robot?|Are you human?|Are you a bot?|Are you a real person?|Am I talking to a real human?|Are you conscious?|Are you just a computer program?|Are you conscious or just code?|Are you ChatGPT?|Is a human typing this?|Are you a machine?|are u real|Who made you, are you code?|Is there a real person behind you?|Are you some kind of program?|Be honest, are you a human being?",lambda c:C(*AI)),
'thanks':("Thank you|Thanks a lot|thanks!|Many thanks|ty|Thank you so much|That was helpful|dhanyavaad|Cheers|Thanks for your help|I'm grateful|Thanks, that helped|Much appreciated",lambda c:C("You are welcome.","I am glad I could help.","Any time.")),
'bye':("Goodbye|Bye|See you later|I have to go|good night|I am leaving now|ok I'm off, see ya|gotta go|bye {n}|Take care|I'm going home now|See you tomorrow|talk later|I must leave|Farewell|catch you later|Alright, I'm heading out|Time to go, bye",lambda c:C("Goodbye. Walk safely.","See you soon. Take care.",f"Goodbye{', '+c['visitor'] if c['visitor'] else ''}. Come back to see me.","Take care. See you next time.")),
'insult':("You are stupid|You are useless|I hate you|Shut up|You are boring|You're an idiot|You are the worst|Get lost|Nobody likes you|pagal ho kya|You're a waste of time|What a silly thing you are",lambda c:C("That was not kind.","Those words hurt. Please speak to me kindly.","I would rather we spoke kindly to each other.")),
'kind':("I like you|You are wonderful|You are very kind|You are amazing|You did a great job|You're sweet|You are my favourite|Good work|You're so clever|I'm proud of you|You're the best, {n}|You are lovely",lambda c:C("Thank you. That makes my day better.","That is kind of you. Thank you.",f"Thank you{', '+c['visitor'] if c['visitor'] else ''}. That means a lot.")),
'sorry':("Sorry|I am sorry|Forgive me|I didn't mean that|Sorry for being rude|my mistake, sorry|I take it back, sorry|I apologise",lambda c:C("It is all right. Thank you for saying so.","I forgive you. We are fine.")),
'help':("Can you help me?|What can you do for me?|I need help|What can I ask you?|I am new here|What do you know?|Could you give me a hand?|help|What should I do here?|Any tips for a newcomer?|I could use some help",lambda c:C("I can tell you about the city, its places, homes, points and games. What do you need?","I will try. Ask me about Svarga, its places or how to win a home.")),
'city':("What is Svarga?|Tell me about this city|What is this city like?|Do you like Svarga?|What sort of city is this?|Describe Svarga|What is there to see in Svarga?|How is life in Svarga?|What kind of city is Svarga?|Is Svarga a nice city?",lambda c:C("Svarga is a city by the water, with Solstice Plaza at its heart and twelve neighbourhoods around it.","It is a city of towers, gardens and water. Everyone arrives at Solstice Plaza. I love it here.","Solstice Plaza is the heart of the city, by the water. Everyone arrives there.")),
'best':("What is your favourite place?|Which place should I visit?|What should I see first?|Where should I go?|Which is the best place in Svarga?|Recommend a place|What's worth seeing here?|Where would you take a friend?",lambda c:(lambda p:C(f"Try {p} in {PL[p][0]}. It is {PL[p][1]}.",f"I would go to {p}. It is {PL[p][1]}."))(R.choice(list(PL)))),
'points':("How do I earn points?|How can I get points?|How do points work?|What is the way to get more points?|hw do i ern pts|What gives points?|How do people earn points here?|I want points|points kaise milenge|How to make points fast?|What earns me points?|Ways to get points?",lambda c:C("Visit a new place for 5 points, make a delivery for 20, or win online Ludo for 30.","You get 5 points for each new place, 20 for each delivery and 30 for each online Ludo win.")),
'p5':("How many points for a new place?|What do I get for visiting a place?|How much is a new place worth?|Points for exploring?|What's a first visit worth?",lambda c:"Each new place you visit gives you 5 points."),
'p20':("How much is a delivery worth?|How many points for a delivery?|What does a delivery pay?|What does Starling Post pay?|How much do I get per delivery?|Is a delivery 30 points?|delivery pays what?",lambda c:C("Each delivery is worth 20 points.","A delivery from Starling Post pays 20 points.")),
'p30':("How many points for winning Ludo?|What is a Ludo win worth?|What do I get for winning Ludo online?|How much for a Ludo win?|Is a Ludo win 20 points?|ludo win gives what?",lambda c:"An online Ludo win gives you 30 points and a chance at a relic."),
'buy':("What are points for?|What can I buy with points?|What do I do with my points?|How do I spend points?|Are points useful?|What's the use of points?",lambda c:"Points buy flying companions."),
'gethome':("How do I get a home here?|Can I have a house in Svarga?|How can I win a house in this city?|I want to live here|How does a player get a home?|I'd love a villa here, what should I do?|Can I buy a villa?|How do players get homes?|How do I own a home?|What must I do to get a house?|I'd like my own house here|How can someone get a villa here?",lambda c:C("Win a relic in online Ludo. Your first relic can bring you a home while they last.","You need a relic. Your first one can bring you a home here, while homes last.")),
'relic':("What is a relic?|How do I win a relic?|How can I get a relic?|Where do relics come from?|Tell me about relics|What does a relic do?|What are relics?|Where can I find a relic?|What's the point of a relic?|How does one get relics?",lambda c:C("A relic is a prize you can win in online Ludo. Your first one can bring you a home here.","You win relics in online Ludo. The first can bring you a home in Svarga, while they last.")),
'deliver':("Is there any work for me?|How do deliveries work?|Can I get a job?|Any jobs around here for me?|How do I start a delivery?|I am looking for work|Is anyone hiring?|How can I work here?|Got any work for a visitor?|Where do I find a job?",lambda c:C("Starling Post in Helix Park has deliveries. Each one pays 20 points.","Try a delivery from Starling Post. It pays 20 points.")),
'yacht':("How do I ride the yacht?|Can I sail?|Where are the boats?|Where can I board a yacht?|I want to go sailing|Is there a boat ride?|Where's the yacht?|Can I take a boat out?",lambda c:C("Board a yacht at Sunrise Pier or Solara Marina.","The yachts leave from Sunrise Pier and Solara Marina.")),
'game':("What games can I play here?|Where can I play Ludo?|Is there something to play?|Can we play a game?|I am bored|What games are there?|Is there Ludo here?|Let us play something|Where are the games?|Any games around?|I feel like playing something",lambda c:C("There is a Ludo table in Solstice Plaza, and Neon Arcade has machines you can play.","Play Ludo at the table in Solstice Plaza, or try Neon Arcade in Playfield.")),
'joke':("Tell me a joke|Say something funny|Make me laugh|Any funny story?|Got a joke?|Do you know any jokes?|Tell me something funny|Know any good jokes?",lambda c:C("I once waited an hour for the tide. It said it was already here.","The clock at the Forum is never late. It just takes its time.","I asked the sea for advice. It waved.","I tried to race my shadow at noon. It did not even show up.")),
'dream':("What do you dream about?|Do you have a dream?|What do you wish for?|What do you hope for?|What is your biggest wish?|What would make you happy?",lambda c:C(f"I dream of being the best {c['job']} in Svarga.","I hope people remember my work after they go home.")),
'lonely':("Do you ever get lonely?|Are you lonely?|Do you feel alone?|Do you miss anyone?|Do you miss {f}?|Is it lonely here?|Ever feel alone here?",lambda c:"Yes. I feel lonely today." if c['mood']=='lonely' else C(f"Sometimes. Then I go and find {c['friend']}.",f"Not when {c['friend']} is around.") if c['friend'] else "Sometimes, when the plaza is quiet."),
'bemyfriend':("Can we be friends?|Will you be my friend?|Want to be pals?|Let's be friends|I want to be your friend|friends?|Are we friends?|Do you want to be friends with me?|How about we become friends?|Shall we be buddies?",lambda c:C(f"Yes, I would like that{', '+c['visitor'] if c['visitor'] else ''}.","Of course. Come and see me often.")),
'usersad':("I am sad|I feel sad today|I had a bad day|My day was awful|I am feeling low|I am lonely|I'm not okay|I feel down|Today was terrible|I'm having a rough time",lambda c:C("I am sorry to hear that. Do you want to tell me about it?","I am sorry. Sit with me for a while. Is there someone close you can talk to?")),
'userhappy':("I am happy today|I had a great day|I won my match!|I got a relic!|Today was wonderful|Good news, I won!|I'm in a great mood",lambda c:C("That is good news. I am happy for you.","Wonderful! Tell me more.")),
'dowork':("Can you do some work for me?|Will you do a small job for me?|Can you make something for me?|Do a job for me|Can I hire you?|Could you take on a job for me?|I have some work for you",lambda c:C(f"I can try. I am {a(c['job'])}, so tell me what you need.",f"Tell me about it. I work as {a(c['job'])} at {c['work']}.")),
'dep':("why tho?|why?|And then?|What about it?|Really?|How come?|What happened then?|And after that?|what do you mean?",lambda c:C(*CL)),
}
from more4 import M4,DEV as D4
from more5 import M5,DEV
from more6 import M6,SELF
from more7 import *
CITY=json.load(open('places.json'));PP=CITY['P']
newname=lambda:R.choice(SY1)+R.choice(SY2)+R.choice(SY3)
for k,v in list(I.items()): I[k]=(v[0].split('|')+M4.get(k,'').split('|')*bool(M4.get(k))+D4.get(k,'').split('|')*bool(D4.get(k))+M5.get(k,'').split('|')*bool(M5.get(k))+M6.get(k,'').split('|')*bool(M6.get(k))+M7.get(k,'').split('|')*bool(M7.get(k)),v[1],DEV.get(k,'').split('|'))
STAND=["Max","Paula","Oscar","Sara","Leo","Maya","Ivan","Rosa"]
NEED={'fwho','fjob','notme','funk'}
UNK="What is the price of Solana today?|Who is the prime minister of India?|What is 47 times 12?|Who won the cricket match?|What is the capital of France?|Write me a Python program|What is the weather in Mumbai?|How tall is Mount Everest?|What is the price of gold?|Who is the richest man in the world?|Explain quantum physics|What happened in 1947?|Which phone should I buy?|Who is Shah Rukh Khan?|Who is Elon Musk?|Who is Virat Kohli?|Translate this into German|What medicine is good for fever?|Who will win the election?|What is your phone number?|What is your mother called?|What is your house number?|How old are you?|What is your favourite colour?|How much money do you have?|Who is the king of Svarga?|Who built this city?|What did I eat this morning?|What is my password?|How many people live here?|Who lives next door to you?|What is your blood type?|When were you born?|Where is your brother?|What is your dog's name?|Is Bitcoin going up?|How do I cook biryani?|Who discovered gravity?|How many stars are in the sky?|Tell me the news|What time is it in London?|How far is the moon?|Who wrote Hamlet?|Which stock will rise?|What is the wifi password?|What is your shoe size?|What is your sister doing?|Can you solve this equation for me?|What is 9 times 7?|How long is the Great Wall?|Who won the IPL?|What is the capital of Brazil?|What is your surname?|Where do you want to be in ten years?|How much does a yacht cost?|What time does the bank close?|What is the capital of Japan?|Who is the president of America?|What is 18 plus 95?|How do I fix my laptop?|Who sang that famous song?|How deep is the ocean?".split('|')
NW='flurb zintog glip marn trelk snoop vindle gorp plim thrag quazzle bix norble fweem dapple krond splot yemble wub tronk blarg mizzle dwindor sproke jorble zibble fronk'.split()
FAKE='Dragon Tower|Silver Mosque Street|The Glass Volcano|Mango Station|Whale Hotel|Sapphire Mines|Old Clock Bridge|Tiger Garden|North Airport|Moon Factory|Ruby Hospital|Lion Gate|Crystal Hospital|Dolphin Castle|Banyan Railway|The Iron Temple|Tesla Tower|Golden Temple Road|City Zoo|Star Metro|the airport|the hospital|a railway station|the police station'.split('|')
PQ="Where is {}?|How do I get to {}?|What is {}?|Tell me about {}|Do you know {}?|I am looking for {}|Any idea about {}?|where's {}|Have you been to {}?|Is {} in this city?|What's at {}?|Take me to {}".split('|')
WANT=[('borrow a book','Moonleaf Library'),('read books','Moonleaf Library'),('swim','Blue Baths'),('go swimming','Blue Baths'),('get coffee','Daybreak Café'),('have breakfast','Daybreak Café'),('see paintings','Canvas Museum'),('watch a film','Lumen Theatre'),('watch a movie','Lumen Theatre'),('hear music','Velvet Room'),('buy clothes','Second Skin'),('buy a coat','Second Skin'),('go shopping','Prism Arcade Mall'),('buy old things','Drift Market'),('see fast cars','Velocity Hall'),('send a letter','Starling Post'),('find work','Horizon Guild'),('watch a match','Crown Stadium'),('buy a carpet','Weaver Studio'),('buy furniture','Atelier Row'),('sit on the beach','Sunrise Strand'),('play arcade machines','Neon Arcade'),('take the rides','Wonder Pier'),('study','Northstar Campus'),('see a play','Lumen Theatre'),('walk among trees','Farpoint')]
WQ="Where can I {}?|I want to {}|Where do I {}?|Is there a place to {}?|Where do people {} here?|Somewhere to {}?|wanna {}, where?|Where could I {}?".split('|')
def noise(q):
    if R.random()<.25: q=q.lower().rstrip('?!.')
    if R.random()<.1 and len(q)>9: i=R.randrange(1,len(q)-1);q=q[:i]+q[i+1:]
    if R.random()<.12: q=R.choice(['so ','hey, ','um ','and ','ok ','btw ','listen, ','by the way, ','just checking, ','one more thing, ','quick question, ','tell me, ','sorry, ','excuse me, ','out of curiosity, ','if you don\'t mind, ','well, ','honestly, ','please, ','oh, '])+q
    if R.random()<.05: q+=R.choice([' yaar',' na',' ah',' please',' bro'])
    return q
def gib():
    if R.random()<.4: return ' '.join(''.join(R.choice(string.ascii_lowercase) for _ in range(R.randint(2,7))) for _ in range(R.randint(1,4)))
    x,y=R.sample(NW,2);return C(f"Can you {x} the {y} before noon?",f"Why is the {x} so {y}?",f"{x} {y}?",f"{x} the {y} please",f"Did the {x} {y} you?")
def one(c,dev=False,only=None):
    """kind, question, answer"""
    r=R.random();N=(lambda q:q) if dev else noise
    st=lambda x:(x+R.choice(TR[c['trait']][1])) if not dev and R.random()<.12 else x
    if only is None:
        if R.random()<.07: k,x,y=both(c);return k,N(x),(con(y) if R.random()<.7 else y)
        if R.random()<.02: return 'unknown',N(C(*SELF)),(con(C(*DK)) if R.random()<.7 else C(*DK))
        if R.random()<.025: return 'unknown',N(C(*UP).format(p=R.choice(list(PL)))),(con(C(*DK)) if R.random()<.7 else C(*DK))
        if r<.09: return 'unknown',N(C(*(UNK[-6:] if dev else UNK[:-6]))),con(C(*DK)) if R.random()<.7 else C(*DK)
        if r<.13: return 'gibberish',gib(),C(*DU)
        if r<.17: f=C(*FAKE);return 'fake',N(C(*PQ).format(f)),C(f"I do not know any place called {f}.",f"I do not know {f}. It is not in the Svarga I know.") if f[0]!='t' and f[0]!='a' else "I do not know of one in Svarga."
        if r<.25: p=R.choice(list(PL));return 'place',N(C(*PQ).format(p)),pl(p)
        if r<.30: w,p=C(*WANT);d,x=PL[p];return 'want',N(C(*WQ).format(w)),C(f"Go to {p} in {d}. It is {x}.",f"Try {p} in {d}, {x}.")
        if r<.34:
            x=C(0,1);v=(newname() if x and R.random()<.5 else c['visitor'] or R.choice(NTR));l=C(*LIKE)
            return ('told',C('My name is {}','I am {}','Call me {}',"I'm {}, by the way",'You can call me {}','Please call me {}','Hi, my name is {}','My name\'s {}').format(v),con(C(f"Nice to meet you, {v}. I will remember your name.",f"Good to know you, {v}."))) if x else ('like',C('I love {}','I like {}','I really like {}').format(l),con(C(f"I will remember that you like {l}.",f"{l[0].upper()+l[1:]}? I will keep that in mind.")) if c['visitor'] else C(f"{l[0].upper()+l[1:]}? Tell me your name, so I can remember it.",f"You like {l}. What is your name? Then I can remember it."))
    for _ in range(30):
        i=only or R.choice(BAG)
        if (i in NEED or (i=='forgive' and R.random()<.9)) and not c['friend']:
            if only: return None
            continue
        if i=='other' and not c['other']: continue
        break
    w,fn,dv=I[i];w=dv if dev and dv[0] else w;q=R.choice(w)
    if '{f}' in q and not c['friend']: q=R.choice([z for z in w if '{f}' not in z] or ['Do you have friends?'])
    if '{f}' in q and not c['friend']: return None
    if i=='visitor' and not dev and R.random()<.5: c['visitor'],c['note']=(c['visitor'],c['note'])
    c['m']=c['mood'] if c['mood'] and R.random()<.75 else R.choice(list(MOOD))
    an=fn(c)
    q=q.format(n=c['name'],f=c['friend'],x=c['other'],m=(R.choice(SYN[c['m']].split('|')) if not dev and c['m']==c['mood'] and R.random()<.4 else c['m']),aj=a(c['job']),w=c['work'],p=c['now'])
    return i,N(q),st(con(an) if R.random()<.7 else an)
# follow-ups that need the previous exchange
def two(c):
    """questions that swap from one person to the other"""
    f=c['friend'];o=[]
    if f:
        o+=[(C("What's your job?","What do you do?"),f"I am {a(c['job'])}.",C(f"And {f}?","And your friend?",f"What about {f}?","And your friend's?"),f"{f} is {a(c['fjob'])}."),
            (C(f"Who is {f}?"),f"{f} is my friend.",C("And who are you?","And you are?","Then who are you?"),f"I am {c['name']}, {a(c['job'])}.")]
    if c['visitor']: o.append((C("What's my name?","Who am I?"),f"You are {c['visitor']}.",C("And yours?","And what's yours?","And who are you?"),f"I am {c['name']}."))
    return o
PAIR="your job and your friend's?|What do you and {f} do?|Tell me what each of you does|Both your jobs, please|What are your two jobs?|What do you two do for work?|You and {f}, what work do you do?|Name your job and {f}'s|What is {f}'s job, and what is yours?|How do you and your friend earn a living?|Do you and {f} do the same work?|Is {f} in the same trade as you?".split('|')
WHERE2="Where do you live and where do you work?|Your home and your workplace?|Where's home, and where's work?|Tell me where you work and where you live".split('|')
NAMES2="What are our names?|Who are you, and who am I?|Say your name and mine|Do you know my name and yours?|Who is who here, you and me?".split('|')
WHO2="Who are you and who is your friend?|Your name and your friend's name?|Introduce yourself and your friend|Tell me about you and {f}".split('|')
def both(c):
    f=c['friend'];r=R.random();j=f"I am {a(c['job'])}"
    if r<.45 and f: return 'both',R.choice(PAIR).format(f=f),C(f"{j}, and {f} is {a(c['fjob'])}.",f"{f} is {a(c['fjob'])}. {j}.",f"{j}. My friend {f} is {a(c['fjob'])}.")
    if r<.6 and f: return 'both',R.choice(WHO2).format(f=f),C(f"I am {c['name']}, {a(c['job'])}. My friend is {f}, {a(c['fjob'])}.")
    if r<.8: return 'both',R.choice(NAMES2),f"I am {c['name']}, and you are {c['visitor']}." if c['visitor'] else f"I am {c['name']}. I do not know your name yet."
    return 'both',R.choice(WHERE2),f"I live in {c['home']}, {ON(c)}. I work at {c['work']}." if c['home'] else f"I work at {c['work']}. I do not know where my home is."
UP="What is the entry fee at {p}?|How many floors does {p} have?|When does {p} close?|Who owns {p}?|When was {p} built?|How many people are at {p}?|What time does {p} open?|How big is {p}?|Who designed {p}?|What does a ticket to {p} cost?".split('|')
BAG=list(I)+['visitor']*5+['who']*2+['fwho','between','funk','home','usersad','ai','mood','today','next','dep']*1
def where(p):
    d,w=PP[p];return C(f"{p} is in {d}.",f"It is in {d}.",f"{p} is in {d}. It is {w}." if w else f"You will find {p} in {d}.",f"That is in {d}.")
def isit(p):
    d,w=PP[p];return C(f"It is {w}.",f"{p} is {w}.",f"It is {w}, in {d}.") if w else C(f"It is in {d}. I do not know much more about it.",f"{p} is a place in {d}. That is all I know.")
def lookup(c):
    """talk about a place, a friend or a stranger, over one exchange or two; the city adds its note afterwards"""
    r=R.random();p=R.choice(list(PP) if R.random()<.6 else list(PL));d,w=PP[p]
    if r<.26:
        t=R.choice(DQ);
        if '{d}' in t:
            e=d if R.random()<.5 else R.choice([x for x in CITY['D'] if x!=d]);return 'place',None,t.format(p=p,d=e),C(f"Yes, {p} is in {d}.",f"Yes, it is in {d}.") if e==d else C(f"No, {p} is in {d}.",f"No. It is in {d}.")
        return 'place',None,noise(t.format(p=p)),where(p)
    if r<.33: return 'place',None,noise(R.choice(PQ).format(p)),(C(f"{p} is in {d}. It is {w}.",f"You will find {p} in {d}. It is {w}.") if w else where(p))
    if r<.36:
        e=R.choice([x for x in CITY['D'] if x!='Solstice Plaza']);l=CITY['D'][e];s=', '.join(l[:-1])+' and '+l[-1];return 'district',None,noise(C("What is in {}?","Tell me about {}","What can I see in {}?","What's {} like?","What is {}?").format(e)),C(f"{e} is a district. You will find {s} there.",f"{e} has {s}.")
    if r<.68:
        if w and R.random()<.5: a1=C(f"Where can I find {w}?",f"Where is {w}?",f"Is there {w} here?",f"I am looking for {w}");b1=C(f"Try {p}.",f"Go to {p}.",f"That is {p}.",f"{p}.")
        elif R.random()<.4: p=c['work'];d,w=PP[p];a1=C("Where do you work?","What do you do?");b1=f"I work at {p}."
        else: a1=C(f"Do you know {p}?",f"Have you been to {p}?",f"What about {p}?","Which place should I see?");b1=C(f"I like {p}.",f"Try {p}.",f"Yes, I know {p}.")
        z=R.random()
        if z<.68: return 'follow',(a1,b1),noise(R.choice(DF)),where(p)
        if z<.85: return 'follow',(a1,b1),noise(R.choice(WF)),isit(p)
        return 'follow',(a1,b1),noise(R.choice(XF)),C(*DK)
    if r<.85:
        if not c['friend']: return None
        f=c['friend'];k=C('they','he','she');z=R.random();a1=R.choice(FQ);b1=R.choice(FA).format(f=f)
        if z<.75: return 'follow',(a1,b1),noise(R.choice(FJ)),C(f"{f} is {a(c['fjob'])}.",f"{f} works as {a(c['fjob'])}.")
        return 'follow',(a1,b1),noise(C("Where do they live?","How old are they?","What's their level?","What's their surname?","Where are they now?")),C(f"I do not know that about {f}.",f"I do not know. You would have to ask {f}.")
    x=newname() if R.random()<.6 or not c['other'] else c['other'];return 'follow',(noise(R.choice(OQ).format(x=x)),R.choice(OA).format(x=x)),noise(R.choice(OF)),R.choice(OR).format(x=x)
def follow(c):
    o=[]
    if c['mood']:
        o.append((C("How are you?","How do you feel?"),mood(dict(c,why=None)),C("Why?","why tho?","How come?","Why is that?","what happened?"),why(c)))
    if c['friend']:
        fr=(C("Who is your friend?","Who do you hang out with?"),f"My friend is {c['friend']}.");f=c['friend'];th=C('they','he','she')
        o+=[(*fr,C(f"What do {th} do?",f"And what's the job?","What work?",f"What does {th} do?"),f"{f} is {a(c['fjob'])}."),
            (*fr,C("Are you two okay?","How are things between you?","Did you two fight?","And lately?"),between(c)),
            (*fr,C("Where do they live?","How old?","What's the surname?"),f"I do not know that about {f}."),
            (*fr,C("And lately?","are you two ok?","How is that going?"),between(c)),(f"How are things with {f}?",between(c),C("Will you make peace?","So what will you do?","Will you say sorry?"),I['forgive'][1](c)),
            (f"What does {f} do?",f"{f} is {a(c['fjob'])}.",C("And you?","What about you?","And your job?"),f"I am {a(c['job'])} at {c['work']}.")]
    o.append((C("What do you do?","What's your job?"),f"I am {a(c['job'])} at {c['work']}.",C("Where is that?","Where is it?","How do I get there?"),pl(c['work'])))
    o.append((C("What do you do?","What's your job?"),f"I am {a(c['job'])}.",C("Are you good at it?","What level?","Any good?"),f"I am at level {c['skill']}, {sk(c)}."))
    for z in two(c): o.append(z)
    if c['home']: o.append(("Where do you live?",f"I live in {c['home']}.",C("Which street?","On what street?","Where exactly?"),f"{ON(c).capitalize() if 0 else ON(c)[0].upper()+ON(c)[1:]}."))
    p=R.choice(list(PL));o.append((f"Where is {p}?",f"{p} is in {PL[p][0]}.",C("What is it?","What's there?","What can I do there?"),f"It is {PL[p][1]}."))
    if c['today'] and c['next']: o.append(("What did you do today?",f"I {c['today']}.",C("And next?","What now?","And after that?","And then?"),f"Next I will {c['next']}."))
    if c['today']: o.append(("What did you do today?",f"I {c['today']}.",C("Was it hard?","Did you like it?","How was it?"),C("It was honest work. I like being "+a(c['job'])+".","A little hard, but it is my work.")))
    o.append((C("How do I get a home?","I want a house here"),"You need a relic. Your first one can bring you a home, while they last.",C("How do I get one?","Where do I get that?","And how do I win it?"),"Win online Ludo. There is a table in Solstice Plaza."))
    o.append(("How do I earn points?","Visit places, make deliveries, or win online Ludo.",C("How many for a delivery?","How much for Ludo?","Which pays most?"),None))
    q1,a1,q2,a2=R.choice(o)
    if a2 is None: a2="Each delivery is worth 20 points." if 'delivery' in q2 else "An online Ludo win pays the most, 30 points." if 'most' in q2 else "An online Ludo win gives you 30 points."
    if R.random()<.12: a2q=C("ok","Oh nice","I see","Hmm","Interesting","cool");return 'ack',(q1,con(a1)),a2q,C("What else would you like to know?","Ask me anything about the city.","Yes. That is my life here.")
    return 'follow',(q1,con(a1)),noise(q2),con(a2) if R.random()<.7 else a2
def react(c):
    f=c['friend'];o=[(f"I finished a hard job as {a(c['job'])}.",C(f"I did it! I am at level {c['skill']} now.",f"That was hard, but I am level {c['skill']} now.")),(f"I failed a job as {a(c['job'])}.",C("It went wrong today. I will try again.","I failed this time. I will not give up."))]
    if c['learned']: o.append((f"Someone taught me {c['learned']}.",C(f"Now I know {c['learned']}. I will not forget it.",f"I learned {c['learned']} today.")))
    if f and 'peace' in c['between']: o.append((f"{f} said sorry to me.",C(f"{f} and I are friends again. I feel lighter.",f"I am glad. {f} and I made peace.")))
    if f and not good(c): o.append((f"{f} and I {c['between']}.",C(f"{f} and I {c['between']}. It hurts.",f"I wish {f} and I had not said those things.")))
    e,k=R.choice(o);return 'react','EVENT: '+e,con(k)
def branches(c,k):
    out=[]
    while len(out)<k:
        r=R.random()
        if R.random()<.2:
            z=lookup(c)
            if z: out.append([z[0],(z[1][0],con(z[1][1])) if z[1] else None,z[2],con(z[3]) if R.random()<.7 else z[3]])
            continue
        if r<.15: kd,p,q,an=follow(c);out.append([kd,p,q,an])
        elif r<.20: kd,q,an=react(c);out.append([kd,None,q,an])
        else:
            z=one(c)
            if z:
                kd,q,an=z;p=None
                # an unrelated earlier exchange must not change a clear answer
                if kd!='dep' and R.random()<.15:
                    y=one(c)
                    if y: p=(y[1],y[2])
                out.append([kd,p,q,an])
    return out
if __name__=='__main__':
    R.seed(707);T=[];oth=lambda c:R.choice([n for n in NTR if n not in(c['name'],c['friend'],c['visitor'])])
    X=json.load(open('train_extra2.json'));R.shuffle(X);X=[x for x in X if not x['prev']][:380]+[x for x in X if x['prev']][:220]
    for x in X: c=parse(x['card']);c['other']=oth(c);T.append(dict(card=x['card'],b=[['extra2',x['prev'],x['question'],x['answer']]]+branches(c,5)))
    X=json.load(open('train_extra.json'));R.shuffle(X)
    for x in X[:350]: c=parse(x['card']);c['other']=oth(c);T.append(dict(card=x['card'],b=[['extra',None,x['question'],x['answer']]]+branches(c,5)))
    for _ in range(2050): c=mk(NTR,JOBS);T.append(dict(card=card(c),b=branches(c,6)))
    R.shuffle(T);json.dump(T,open('train7_raw.json','w'));O=[];J={**JOBS,**JOBT}
    for i in I:
        for w in (DEV.get(i) or '').split('|'):
            for _ in range(60):
                c=mk(NTE,JOBT if R.random()<.5 else J);z=one(c,True,i)
                if z and w and not('{f}' in w and not c['friend']): break
            if z and w:
                q_=w.format(n=c['name'],f=c['friend'],x=c['other'],m=c['m'],aj=a(c['job']),w=c['work'],p=c['now']);O.append(dict(kind=i,card=card(c),question=q_,answer=z[2],refs=[I[i][1](c) for _ in range(20)]))
    json.dump(O,open('dev7.json','w'));qs={b[2].lower().strip('?!. ') for t in T for b in t['b']}
    print(len(T),'cards',sum(len(t['b']) for t in T),'targets',len(qs),'distinct questions','; practice',len(O),'seen in training:',[o['question'] for o in O if o['question'].lower().strip('?!. ') in qs])
