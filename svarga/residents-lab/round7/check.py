import json,re,sys
T=json.load(open(sys.argv[1]));bad=[];n=0
for t in T:
    c=t['card'];m=re.search(r'^Mood: (\w+)',c,re.M);h=re.search(r'^Home: (.+) in (.+)\.$',c,re.M);f=re.search(r'^Friend: (\w+),',c,re.M);v=re.search(r'^Visitor: (\w+)',c,re.M);j=re.search(r'^Job: (.+) at ',c,re.M)
    for k,p,q,a,*_ in t['b']:
        n+=1
        if (k=='mood' and m and m[1] not in a.lower()) or (k=='home' and h and h[2] not in a) or (k in('friend','fwho','fjob') and f and f[1] not in a) or (k=='visitor' and v and v[1] not in a) or (k=='job' and j[1] not in a) or (k=='like' and not v and 'What is your name' not in a and "What's your name" not in a and 'Tell me your name' not in a) or ', likes' in a or re.search(r'\bon (Horology|Night M|Vinyl|Hangar)|undefined|None',a): bad.append((k,q,a))
print('checked',n,'answers against their cards; contradictions:',len(bad),bad[:6]);sys.exit(bool(bad))
