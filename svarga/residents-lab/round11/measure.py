import json,os,sys,collections
os.chdir('/home/claude/lm/m4');sys.path.insert(0,'.')
from marks import ok
from mode import verdict
from eng import eng
C=collections.Counter
def load(f):return {(o['card'],str(o['prev']),o['question']):o['reply'] for o in json.load(open(f))}
R9=load('/home/claude/lm/v9/eng840_r9.json');R=load('/home/claude/lm/v11/eng840_r11.json')
sub=collections.defaultdict(C);T={k:C() for k in('alone9','alone11','matcher','hy9','hy11','gate11')};bad=[];ex=collections.defaultdict(C)
FACT=lambda k:k.startswith('pl:') or k in('friend','between','funk','fhome','job','level','skill','city','where','points','relic','games','work','vis','vlike','board')
for n in(10,11,12):
  for o in json.load(open(f'/tmp/x{n}/out{n}.json')):
    if not eng(o['question']):continue
    key=(o['card'],str(o['prev']),o['question']);g9=ok({**o,'reply':R9[key]});g=ok({**o,'reply':R[key]});v=verdict(o);un=o['k'] in('ask','lost') and 'emergency' not in o['reply']
    s='safety' if o['subject'] in('danger','sad') else 'rest'
    T['alone9'][('right' if g9 else 'wrong')]+=1;T['alone11']['right' if g else 'wrong']+=1;T['matcher'][v]+=1
    T['hy9'][('right' if g9 else 'wrong') if un else v]+=1;h=('right' if g else 'wrong') if un else v;T['hy11'][h]+=1;ex[n][h]+=1
    gate=un and not any(FACT(k) for k,_ in (o.get('near') or [])[:1]);T['gate11'][('right' if g else 'wrong') if gate else v]+=1
    sub[o['subject']]['R' if g else 'W']+=1
    if un:sub[o['subject']]['askR' if g else 'askW']+=1
    if un and not g:bad.append((o['subject'],o['question'],R[key],str(o['must_have'])[:70]))
for k,c in T.items():m=sum(c.values());print(k,{a:round(100*b/m,1) for a,b in c.items()})
for n,c in ex.items():m=sum(c.values());print(n,{a:round(100*b/m,1) for a,b in c.items()})
for k,x in sub.items():print(k,dict(x))
for b in bad[:45]:print(b)
print('=== agreement gate')
import re
W=lambda t:set(re.findall(r"[a-z']{4,}",t.lower()))-set("that have here with your this know about about don't".split())
def sim(a,b):
    a,b=W(a),W(b);return len(a&b)/max(1,min(len(a),len(b)))
for th in(.34,.5,.67):
  t=C()
  for n in(10,11,12):
    for o in json.load(open(f'/tmp/x{n}/out{n}.json')):
      if not eng(o['question']):continue
      r=R[(o['card'],str(o['prev']),o['question'])];v=verdict(o);un=o['k'] in('ask','lost') and 'emergency' not in o['reply']
      if un and any(sim(r,x)>=th for x in o['taps']):v='right' if ok({**o,'reply':r}) else 'wrong'
      t[v]+=1
  m=sum(t.values());print(th,{a:round(100*b/m,1) for a,b in t.items()})
# model as a check on the matcher's own sure answers
t=C()
for n in(10,11,12):
  for o in json.load(open(f'/tmp/x{n}/out{n}.json')):
    if not eng(o['question']):continue
    r=R[(o['card'],str(o['prev']),o['question'])];v=verdict(o)
    if v in('right','wrong'):t[(v,'agree' if sim(r,o['reply'])>=.5 else 'differ')]+=1
print(t)
print('=== second opinion')
from collections import Counter
KK=Counter()
for name,talk,unc in(('strict',False,'tap'),('talk free',True,'tap'),('talk free, model speaks when it agrees with a guess',True,'agree'),('talk free, model speaks when the best guess is talk',True,'talk')):
  t=C();per={}
  for n in(10,11,12):
    p=C()
    for o in json.load(open(f'/tmp/x{n}/out{n}.json')):
      if not eng(o['question']):continue
      r=R[(o['card'],str(o['prev']),o['question'])];v=verdict(o);g=ok({**o,'reply':r})
      if v in('right','wrong'):
        if 'emergency' in o['reply'] or (talk and not FACT(o['k'])) or sim(r,o['reply'])>=.5: pass
        elif g or v=='right': v='tap'
        else: v='unsure'
      elif 'emergency' not in o['reply']:
        near=(o.get('near') or [['x',0]])[0][0]
        if unc=='agree' and any(sim(r,x)>=.5 for x in o['taps']) or unc=='talk' and not FACT(near): v='right' if g else 'wrong'
        elif g: v='tap'
      t[v]+=1;p[v]+=1
    per[n]=p
  m=sum(t.values());print(name,{a:round(100*b/m,1) for a,b in t.items()},{n:{a:round(100*b/sum(p.values()),1) for a,b in p.items()} for n,p in per.items()})
