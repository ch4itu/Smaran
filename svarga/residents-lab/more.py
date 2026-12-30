MORE={
'hello':['Good afternoon','Hello Meera','hey you','Greetings','sup','hi hi','Excuse me','Hello again','Good day to you'],
'who':['What do people call you?','who r u','Have we been introduced?','What should I call you?','Sorry, what was your name again?'],
'about':['Tell me your story','What is your life like?','What are you like?','I want to know you better','What makes you special?','Give me your life in short'],
'job':['What is your profession?','Which work do you do?','Where is your workplace?','what kind of work is yours','Who do you work for?','What do you do in the city?','Are you working somewhere?'],
'skill':['Are you any good at it?','Are you still learning your work?','What is your level?','Are you a master at your work?','How long before you are an expert?'],
'home':['Where is your house?','Which street do you live on?','Do you live around here?','Where do you go at night?','What is your address?','Do you have a place of your own?','where r u staying'],
'homelike':['How is your neighbourhood?','Is your home near the sea?','What can you see from your home?','Is it beautiful where you live?','Do you live near water?'],
'mood':['Are you happy?','Are you sad?','How is life?','whats up','How goes it?','You look different today. Are you fine?','Are you tired?','How is your mood?','Is something wrong?'],
'today':['What happened today?','Tell me about your day','What did you make today?','What did you do this morning?','Did you do any work today?','What did you finish today?','Was it a busy day?','Did anything interesting happen?','What have you been up to?'],
'why':['Why?','What is the reason for your mood?','Why are you sad?','Why are you happy?','Why are you angry?','Why are you tired?','What is bothering you?','What put you in this mood?','How come you feel like this?'],
'friend':['Who do you hang out with?','Who is close to you?','Do you know anyone here?','Who do you trust?','Who is your buddy?','Is there somebody you like?','What does your friend do?'],
'between':['Why are you angry with your friend?','How is your friendship going?','What is going on between you and your friend?','Did something happen with your friend?','Have you two been fighting?','Do you still like your friend?','What did you two do lately?'],
'next':['What is your plan?','What are you doing tonight?','What will you make next?','What do you want to do?','What comes next?','What are you working on next?','What will you do tomorrow?'],
'now':['What is around here?','Tell me about this place','What place am I standing in?','I do not know where I am','Which part of the city is this?','Where did I land?','Where are you standing?'],
'learned':['What did you learn?','What is new with you?','Are you different now?','Did someone teach you something?','What lesson did you learn?','Do you learn things?','What do you know now that you did not know before?'],
'visitor':['Have we met?','Do you recognise me?','Did you forget me?','Say my name','You know me, right?','What did I tell you my name was?'],
'alive':['Do you have feelings?','Are you living?','Do you have a soul?','Do you sleep?','What is it like to be you?','Do you think?','Do you exist?'],
'ai':['Are you artificial?','Are you just a program?','Are you a machine?','Are you ChatGPT?','Is there a person behind you?','Are you real?','Did somebody code you?'],
'thanks':['Thank you so much','I am grateful','ty','Cheers','Thanks for your help','You helped me a lot'],
'bye':['I am going now','Talk to you later','I must leave','Take care','I will go home now','bye bye','Time for me to go','Farewell','See you tomorrow'],
'insult':['You are an idiot','You are the worst','Get lost','You are ugly','What a fool you are','Nobody likes you'],
'kind':['You are great','I am proud of you','You are so sweet','Good work','You are my favourite','You are clever'],
'help':['I need help','What do you know?','What can I ask you?','I am new here','Guide me please','What should I do here?'],
'city':['Describe Svarga','What is this world?','Tell me about Svarga','Is Svarga big?','Why do you like this city?','Is this a good city?','What is there to see in Svarga?'],
'points':['How many points for a delivery?','What gives points?','I want points','How do people get points here?','What can I buy with points?','What do I do with my points?','how to earn pts'],
'gethome':['How do I win a house?','Can I buy a villa?','How do players get homes?','Is there a home for me?','What must I do to own a home?','How can I live here?','Who can own a home here?'],
'relic':['What are relics?','Where can I find a relic?','How do relics work?','What does a relic do?','Tell me about relics','Why should I want a relic?','Where do I get relics from?','Who gives out relics?'],
'deliver':['How do I start a delivery?','Is anyone hiring?','Give me some work','What does the post office pay?','Are there jobs for visitors?','I am looking for work'],
'yacht':['Where do I find a boat?','I want to go sailing','Is there a boat ride?','How do I get on a yacht?','Can I drive a boat here?'],
'game':['Do you want to play?','What games are there?','I want to play a game','Is there Ludo here?','I am bored. What can I play?','Let us play something','Where are the games?'],
}
F=lambda c:c['friend']
def forgive(c,R):
    if not F(c): return "I do not have a close friend yet, so there is no one to forgive."
    if c['good']: return f"There is nothing to forgive. {F(c)} and I are on good terms."
    return R.choice([f"I want to forgive {F(c)}. We {c['between']}, but a friend is worth more than that.",f"Maybe soon. We {c['between']} and it still hurts."])
def lonely(c,R):
    if c['mood']=='lonely': return "Yes. I feel lonely today."
    return f"Sometimes. Then I go and find {F(c)}." if F(c) else "Sometimes. I do not have a close friend yet."
def dream(c,R): return f"I dream of the day I can {c['next']}." if c['next'] else "I do not know. I have not dreamed of anything lately."
def like(c,R): return R.choice([f"Yes, I like being {('an ' if c['job'][0] in 'aeiou' else 'a ')+c['job']}. It is my place in this city.",f"I do. {c['work']} feels like a second home."])
EXTRA={
'joke':(['Tell me something funny','Do you know any jokes?','Make me laugh','Say something funny','Got a joke?'],lambda c,R:R.choice(["I once waited an hour for the tide. It said it was already here.","A fountain in the plaza asked me for a drink. I told it to look down.","The clock at the Forum is never late. It just takes its time."])),
'friendme':(['Will you be my friend?','Let us be friends','I want to be your friend','Do you like me?','Are we friends?'],lambda c,R:R.choice(["I would like that. Come and see me again and we will be friends.","Yes, let us be friends. I do not say it lightly."])),
'forgive':(['Will you forgive your friend?','Can you make peace?','Will you two make up?','Do you want to say sorry?','Will you talk to your friend again?'],forgive),
'lonely':(['Do you feel lonely?','Are you lonely here?','Do you feel alone sometimes?','Do you miss someone?'],lonely),
'dream':(['Do you have a dream?','What do you wish for?','What is your dream?','What do you hope for?'],dream),
'likejob':(['Do you like your job?','Do you enjoy your work?','Is your work hard?','Do you love what you do?','Are you happy with your job?'],like),
'usersad':(['I am sad','I am feeling down','I had a bad day','I am lonely','I am not okay','I feel bad'],lambda c,R:R.choice(["I am sorry to hear that. Sit with me for a while.","That is hard. Do you want to tell me about it?","I am sorry. Is there someone close to you who you can talk to?"])),
'userhappy':(['I am happy today','I had a great day','I won my match!','Today was wonderful','I got a relic!'],lambda c,R:R.choice(["That is good news. I am happy for you.","Wonderful. Tell me more about it."])),
'best':(['What is your favourite place?','Which place should I visit?','What should I see first?','Where should I go?','Recommend a place to me'],lambda c,R:R.choice(["Start at Solstice Plaza, then see The Astral Fold past the tunnel.","I like Moonleaf Library in Jade Sanctuary. It is quiet there.","Go to Sunrise Strand in Sunward. It is the beach."])),
'dowork':(['Can you do some work for me?','Will you make something for me?','Can you do a small job for me?','Can you make one for me?','Do your work for me'],lambda c,R:f"I can try. I work as {('an ' if c['job'][0] in 'aeiou' else 'a ')+c['job']} at {c['work']}."+(f" First I must {c['next']}." if c['next'] else '')),
'sorry':(['Sorry','I am sorry','Forgive me','I did not mean that'],lambda c,R:R.choice(["It is all right. I forgive you.","Thank you for saying that. We are fine."])),
}
WANT=[('borrow a book','Moonleaf Library'),('study quietly','Moonleaf Library'),('swim','Blue Baths'),('learn to swim','Blue Baths'),('get coffee','Daybreak Café'),('have breakfast','Daybreak Café'),('see paintings','Canvas Museum'),('watch a film','Lumen Theatre'),('hear music','Velvet Room'),('buy clothes','Second Skin'),('change my look','Second Skin'),('go shopping','Prism Arcade Mall'),('buy old things','Drift Market'),('see fast cars','Velocity Hall'),('send a letter','Starling Post'),('find work','Horizon Guild'),('watch a match','Crown Stadium'),('buy a carpet','Weaver Studio'),('buy a chair','Atelier Row'),('sit on the beach','Sunrise Strand'),('play arcade machines','Neon Arcade'),('take the rides','Wonder Pier')]
