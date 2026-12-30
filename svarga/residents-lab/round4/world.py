import random,string
R=random
PL={ # place:(district,what)
'Svarga Forum':('Solstice Plaza','the city hall where residents meet and settle things'),'Beacon Bank':('Solstice Plaza','the city bank'),'Daybreak Café':('Solstice Plaza','the café that opens before sunrise'),'Second Skin':('Solstice Plaza','the clothes shop where you can change your look'),
'The Astral Fold':('Nova Reach','a world of its own past the tunnel'),'Velocity Hall':('Nova Reach','the hall of fast cars'),'Starling Post':('Helix Park','the post office, where delivery jobs start'),'Horizon Guild':('Helix Park','the guild that helps people find work'),
'Prism Arcade Mall':('Prism Vale','the big shopping mall'),'Weaver Studio':('Prism Vale','a carpet and weaving studio'),'Atelier Row':('Prism Vale','the furniture makers street'),'The Atrium':('Prism Vale','a bright hall on two levels'),
'Moonleaf Library':('Jade Sanctuary','the library with a quiet reading room'),'Canvas Museum':('Jade Sanctuary','the museum of fine art'),'Midnight Exchange':('Lantern Ward','a late night trading hall'),'The Bastion':('Lantern Ward','the old jail'),'Drift Market':('Lantern Ward','the flea market'),
'Lumen Theatre':('Lyric Heights','the theatre with the old projector'),'Velvet Room':('Lyric Heights','the music club'),'Showtime Stage':('Lyric Heights','the game show stage'),'Crown Stadium':('Playfield','the stadium'),'Wonder Pier':('Playfield','the amusement pier'),'Neon Arcade':('Playfield','the arcade with machines you can play'),
'Farpoint':('Wildwood','a quiet park at the edge of the trees'),'Marigold Park':('Wildwood','the theme park'),'Blue Baths':('Sunward','the swimming pool'),'Tidal Gardens':('Sunward','the water park'),'Sunrise Strand':('Sunward','the beach'),'Northstar Campus':('Comet Hill','the campus where people study'),'Form Gallery':('Comet Hill','a gallery of very large things')}
HOODS={'Frostmere':'Crystal Walk','Cedar Sound':'Fir Crescent','Aurora Falls':'Star Lane','Willowbend':'Reed Row','Lotus Ferry':'Silk Road','Canyon Run':'Amber Way','Magnolia Bay':'Petal Lane','Jade Orchard':'Garden Row','Violet Marsh':'Lily Lane','Saffron Keys':'Shell Road','Pearl Atoll':'Pearl Walk','Coral Haven':'Ocean Drive'}
WATER={'Frostmere':'a glacier lake','Cedar Sound':'an alpine fjord','Aurora Falls':'an icefall','Willowbend':'the Willow River','Lotus Ferry':'the Lotus River','Canyon Run':'the Redrock River','Magnolia Bay':'a blossom pond','Jade Orchard':'a jade pond','Violet Marsh':'a mirror lagoon','Saffron Keys':'a sunset beach','Pearl Atoll':'a white sand beach','Coral Haven':'a coral beach'}
NTR='Ravi Iris Sol Aya Ren Mina Pia Jace Arun Max Zia Davis Lila Omar Tara Hugo Nila Kabir Rosa Teo Anya Farid Greta Ishaan June Kofi Lata Milo Nora Pavan Rhea Samir Uma Viktor Yara Bram Chitra Dev Elsa Gopal'.split()
NTE='Meera Kiran Otto Sana Vikram Lena Joon Padma Felix Amira'.split()
JOBS={ # job:(place,[done past],[next bare])
'boat mechanic':('Sunrise Strand',['repaired a yacht','changed an old propeller','cleaned two engines'],['test the new rudder','fix a leaking hull']),
'gardener':('Marigold Park',['planted forty marigolds','trimmed the long hedge','watered the rose beds'],['move the young trees','plant new lilies']),
'barista':('Daybreak Café',['served coffee since dawn','baked a tray of almond cakes','fixed the coffee machine'],['try a new cardamom blend','teach a new helper']),
'librarian':('Moonleaf Library',['sorted a shelf of star charts','found a lost atlas','read to six children'],['repair an old map','open the night reading room']),
'projectionist':('Lumen Theatre',['cleaned the projector','spliced an old film','swept the front rows'],['show a silent film','oil the film reels']),
'postal carrier':('Starling Post',['delivered thirty letters','carried a heavy parcel uphill','sorted the morning mail'],['take a parcel to Farpoint','map a shorter route']),
'arcade technician':('Neon Arcade',['repaired a pinball table','changed a broken joystick','tested nine machines'],['rebuild an old cabinet','polish the pinball tables']),
'weaver':('Weaver Studio',['finished a red carpet','dyed some blue wool','repaired a loom'],['start a festival banner','teach a weaving class']),
'swimming coach':('Blue Baths',['taught ten beginners','timed the morning races','checked the water'],['train the relay team','hold a diving lesson']),
'museum guide':('Canvas Museum',['led two tours','hung a new painting','dusted the old frames'],['prepare a new exhibition','study a strange portrait']),
'baker':('Drift Market',['baked sixty loaves','made honey buns','sold out of bread by noon'],['test a fig pastry','buy fresh flour']),
'tailor':('Second Skin',['sewed a silver coat','mended three jackets','cut cloth for a gown'],['finish a dancing suit','choose new buttons']),
'stage singer':('Velvet Room',['rehearsed a slow song','wrote half a melody','warmed up the band'],['sing at the club','finish my new song']),
'car designer':('Velocity Hall',['drew a new door','tested a quiet motor','painted a model car'],['race the prototype','redesign the wheels']),
'teacher':('Northstar Campus',['taught a class on stars','marked twenty papers','helped a shy student'],['plan a field trip','give a talk on bridges'])}
# held out of training, only used in the test
JOBT={'lamp maker':('Atelier Row',['shaped nine glass lamps','mended a cracked lantern'],['hang lamps for the festival','blow a green lamp']),
'fish cook':('Sunrise Strand',['grilled a basket of fish','cleaned the big pans'],['cook a crab curry','sharpen my knives'])}
TR={'warm':(['','My dear friend, ','Oh, '],['',' Come and see me again.',' It is good to talk with you.']),
'grumpy':(['','Hmph. ','Well, '],['',' Now let me get on with it.',' Do not make a fuss about it.']),
'curious':(['','Ah, ','Good question. '],['',' What about you?',' I keep wondering about it.']),
'shy':(['','Um, ','Oh, '],['',' That is all, really.',' I do not say that to everyone.']),
'proud':(['','Of course. ','Listen, '],['',' And I am proud of it.',' Ask anyone in the city.']),
'playful':(['','Ha! ','Guess what. '],['',' Try to keep up!',' Fun, right?']),
'calm':(['','Well, ','Let me think. '],['',' There is no hurry.',' That is how it is.']),
'stubborn':(['','Look, ','I will say it once. '],['',' And I will not change my mind.',' That is final.'])}
MOOD={'happy':'happy','tired':'tired','worried':'worried','lonely':'lonely','excited':'excited','peaceful':'peaceful','angry':'angry','sad':'sad'}
GOOD=['shared a long walk','cooked dinner together','laughed at an old joke','fixed a roof together','watched the lights together']
BAD=['argued about the lamps','argued about money','had a fight over a broken cup','argued about loud music','stopped talking after a bad joke']
LEARN=['how to sail against the wind','how to bake with figs','the names of the northern stars','how to mend a clock','how to listen before I speak','a shorter way to the harbour','how to play a small drum','how to say sorry first','how to grow lilies in sand','how to read an old map']
def a(w): return ('an ' if w[0] in 'aeiou' else 'a ')+w
def person(names,jobs,drop=.22):
    n,f=R.sample(names,2);j=R.choice(list(jobs));p,d,x=jobs[j];h=R.choice(list(HOODS));fj=R.choice([k for k in jobs if k!=j] or list(JOBS))
    good=R.random()<.5
    c=dict(name=n,trait=R.choice(list(TR)),job=j,work=p,skill=R.randint(1,9),home=h,street=HOODS[h],mood=R.choice(list(MOOD)),now=R.choice(list(PL)),today=R.choice(d),friend=f,fjob=fj,good=good,between=R.choice(GOOD if good else BAD),next=R.choice(x),learned=R.choice(LEARN),visitor=R.choice([z for z in names if z not in(n,f)]))
    for k in ['home','today','friend','next','learned','visitor','mood']:
        if R.random()<(drop if k!='visitor' else .5): c[k]=None
    return c
def card(c):
    s=f"You are {c['name']}, a {c['trait']} resident of Svarga.\nJob: {c['job']} at {c['work']}, level {c['skill']}.\n"
    if c['home']: s+=f"Home: {c['street']} in {c['home']}.\n"
    if c['mood']: s+=f"Mood: {c['mood']}.\n"
    s+=f"Now at: {c['now']}.\n"
    if c['today']: s+=f"Today: {c['today']}.\n"
    if c['friend']: s+=f"Friend: {c['friend']}, {a(c['fjob'])}. Lately: {c['between']}.\n"
    if c['next']: s+=f"Next: {c['next']}.\n"
    if c['learned']: s+=f"Learned: {c['learned']}.\n"
    if c['visitor']: s+=f"Visitor: {c['visitor']}.\n"
    return s.strip()
