#!/usr/bin/env python3
"""Brings a Svarga export onto Smaran: svarga/index.html from the single-file Svarga page.

Svarga is the 3D city (Solstice Plaza, 12 neighbourhoods, 144 villas and 144 apartments) made as one self-contained
HTML file. This script keeps its graphics and code as they are and changes only what Smaran replaces:

  * Residences: homes are kept by relic earners (svarga/residences.js replaces the offline gift ledger), and only a
    villa's keeper, signed in, can open Svarga's villa editor (saved in that browser; no HTML copy is downloaded).
  * Billboards: the billboards and airships show Smaran's ads (ads/ads.js), the same ads as SmaranWorld, and the
    local ad studio is switched off (only the owner changes ads, in the ads dashboard).
  * The page no longer keeps a copy of itself in memory to download gifts or ads.
  * A small API for svarga-smaran.js (sign-in, homes, ads, other players on MagicBlock's rollup).
  * Placeholders that login/build.py fills with smaran.js, relics.js, ads.js and svarga-smaran.js.

Every change must match exactly once, so a different Svarga export stops this script instead of being half changed.

Usage:
  python3 svarga/patch.py <Svarga.html> [--check]   # then: python3 login/build.py
"""
import hashlib
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
args = [a for a in sys.argv[1:] if not a.startswith('--')]
if len(args) != 1:
    raise SystemExit('usage: python3 svarga/patch.py <Svarga.html> [--check]')
CHECK = '--check' in sys.argv[1:]
src = pathlib.Path(args[0]).read_text(encoding='utf-8')
html = src


def once(old: str, new: str, what: str) -> None:
    global html
    n = html.count(old)
    if n != 1:
        raise SystemExit(f'{what}: expected 1 match, found {n}')
    html = html.replace(old, new)


def between(start: str, end: str, new: str, what: str) -> None:
    global html
    if html.count(start) != 1:
        raise SystemExit(f'{what}: expected 1 start, found {html.count(start)}')
    a = html.index(start)
    b = html.find(end, a)
    if b < 0:
        raise SystemExit(f'{what}: end not found')
    html = html[:a] + new + html[b:]


# ---------------------------------------------------------------- the bundle's names
# The bundle is minified and every export renames things, so the names are found from patterns around them, each of
# which must match exactly once.
import re
I = r'[\w$]+'


def find(pattern: str, what: str, src: str = None) -> re.Match:
    ms = list(re.finditer(pattern, html if src is None else src))
    if len(ms) != 1:
        raise SystemExit(f'{what}: expected 1 match, found {len(ms)}')
    return ms[0]


# older exports: X.registry.welcome()||visit(P.enter); newer ones show the offices' welcome first:
# !X.offices.welcome()&&!X.registry.welcome()&&visit(P.enter)
m = find(rf'(?:!({I})\.offices\.welcome\(\)&&!\1\.registry\.welcome\(\)&&|({I})\.registry\.welcome\(\)\|\|)({I})\(({I})\.enter\),({I})=setTimeout\(({I}),12e3\)', 'world')
class _M:  # keep the old group numbers: 1 world, 2 visit, 3 places
    def __init__(s, m): s.m = m
    def group(s, i): return s.m.group(0) if i == 0 else [None, s.m.group(1) or s.m.group(2), s.m.group(3), s.m.group(4)][i]
m = _M(m)
WORLD, VISIT, PLACES, WELCOME_AT = m.group(1), m.group(2), m.group(3), m.group(0)
m = find(rf'{re.escape(WORLD)}\.plots=({I})\({re.escape(WORLD)},({I}),{re.escape(VISIT)},({I}),n\),{re.escape(WORLD)}\.registry=({I})\(\{{', 'plots and registry')
SHOW, NOTIFY, RESIDENCES = m.group(2), m.group(3), m.group(4)
m = find(rf'\(\(\)=>\[{re.escape(WORLD)},({I})\],{re.escape(SHOW)},({I}),{re.escape(NOTIFY)}\)', 'close')
CURRENT, CLOSE = m.group(1), m.group(2)
m = find(rf'function {re.escape(SHOW)}\(n\)\{{[^{{}}]*?({I})=n,{I}\("veil"\)', 'open panel')
PANEL = m.group(1)
ms = list(re.finditer(rf'n\.player=({I})\(({I})\[({I})\],n\.city\?1\.84/({I}):1\.84', html))
if not ms or len({x.groups() for x in ms}) != 1:
    raise SystemExit('player avatar: not found')
MAKE, LOOKS, LOOK, SCALE = ms[0].groups()
AVATARS = find(rf'({I})={re.escape(LOOKS)}\.map\(n=>n\.label\)', 'avatar labels').group(1)
EYE = find(rf'var {re.escape(SCALE)}=1\.5,({I})=1\.75/{re.escape(SCALE)}', 'eye height').group(1)

# the residences panel (to be replaced), and the names it uses
rs = find(rf'function {re.escape(RESIDENCES)}\(\{{show:n,visit:e,notify:t,near:i,allowed:r,ads:\w,plots:\w\}}\)\{{let a="auralis\.gifts\.1"', 'residences').start()
re_end = find(r'welcome:\w\}\}', 'residences end', html[rs:rs + 20000]).end() + rs
res = html[rs:re_end]
def name(pattern: str, what: str, src: str) -> str:
    """the one name a pattern's first group finds, wherever it matches"""
    names = {m.group(1) for m in re.finditer(pattern, src)}
    if len(names) != 1:
        raise SystemExit(f'{what}: expected 1 name, found {sorted(names)}')
    return names.pop()


m = find(rf'=({I})\.position,\w+=({I})\(\w+\.x,\w+\.z,\w+\.y-{re.escape(EYE)}\),\w+=\w+\?\.code\|\|\w+&&!\w+\.office&&({I})\(', 'camera and towers', res)
CAMERA, TOWER_AT, FLOOR_AT = m.groups()
NAMES = dict(
    villas=name(rf'\[\.\.\.({I})\.map\(', 'villas', res),
    towers=name(rf'\.\.\.({I})\.flatMap\(', 'towers', res),
    hoods=name(rf'let \w+=({I})\[\w+\],\w+=\w+\(\),\w+=\w+\(\w+,"keyLayout"\)', 'neighbourhoods', res),
    byId=name(rf'({I})\("homesBody"\)', 'getElementById', res),
    pad=name(rf'\(\w\?"A":"V"\)\+({I})\(', 'pad', res),
    icon=name(rf'insertAdjacentHTML\("afterbegin",({I})\(', 'icon', res),
    camera=CAMERA, eye=EYE, towerAt=TOWER_AT, floorAt=FLOOR_AT)

# ---------------------------------------------------------------- the page keeps no copy of itself (gifts and ad copies)
once('window.pristineWorld="<!DOCTYPE html>\\n"+document.documentElement.outerHTML;', 'window.pristineWorld=null;', 'pristine copy')

# ---------------------------------------------------------------- residences: kept by relic earners
residences = (HERE / 'residences.js').read_text(encoding='utf-8')
fn = residences[residences.index('function svargaResidences('):].strip() + '\n'
if '</script' in fn.lower():
    raise SystemExit('residences.js contains </script')
wrap = f'function {RESIDENCES}(o){{return svargaResidences(o,{{' + ','.join(f'{k}:{v}' for k, v in NAMES.items()) + '})}\n'
at = html.index(res)  # found again: the edits above moved it
html = html[:at] + wrap + fn + html[at + len(res):]
once('Explore 144 villas and 144 apartments. Edit a villa, save an address or prepare a personal gift.',
     'Explore 144 villas and 144 apartments. Win a relic in a Smaran game and one of them is yours for good.', 'city desk line')

# ---------------------------------------------------------------- villa editing: only the signed-in keeper
# as a SmaranWorld village is built only by its keeper; svarga-smaran.js says who that is (SVARGA_CAN_EDIT)
m = find(r'function (\w)\((\w)\)\{!(\w)\.allowed\(\2\)\|\|!(\w)\(\)\|\|', 'editor open')
once(m.group(0), m.group(0) + f'!globalThis.SVARGA_CAN_EDIT?.({m.group(2)}.code)||', 'editor: keeper only')
w = re.escape(WORLD)
m = find(rf'{w}\.plots\.allowed\(n\)\?{w}\.plots\.open\(n\):{w}\.registry\.open\(\)', 'cleared plot')
once(m.group(0), f'{WORLD}.plots.allowed(n)&&globalThis.SVARGA_CAN_EDIT?.(n.code)?{WORLD}.plots.open(n):{WORLD}.registry.open()', 'cleared plot: keeper only')
# the editor's "show this layout" function, so svarga-smaran.js can show each keeper's villa from the rollup
m = find(r'function (\w)\((\w),(\w)\)\{if\(!(\w)\(\2\)\|\|!([\w$]+)\(\2,\3\)\)return!1;', 'apply layout')
APPLY = m.group(1)
m = find(r'return\{allowed:\w,save:\w,encode:\w,get:\w=>[^}]*\)\),active:\w\}', 'layouts return')
once(m.group(0), m.group(0)[:-1] + f',apply:{APPLY}}}', 'layouts apply')
# a layout is shared through the rollup (svarga-smaran.js) and kept in this browser; the page keeps no copy of itself
once('<button id="buildFile">Save HTML</button>', '<button id="buildFile" hidden>Save HTML</button>', 'no Save HTML')
once('<small>Only placed items are saved. Save HTML to keep a portable copy.</small>',
     '<small>Only placed items are saved. Every player sees your villa as you save it.</small>', 'editor note')
once('"Session only. Use Save HTML to keep this layout."', '"Session only. This browser could not store the layout."', 'save message')

# ---------------------------------------------------------------- billboards: Smaran's ads, no local studio
# the studio and tap-to-edit are off (as in a gift copy), nothing is read from or saved to this browser
m = find(rf'function ({I})\(n,e\)\{{let t=document\.documentElement\.dataset\.gift!=="empty"(?:\|\|document\.documentElement\.dataset\.officeRole!=="master")?,', 'ad studio')
once(m.group(0), f'function {m.group(1)}(n,e){{let t=!0,', 'ad studio off')
# a sign can carry its own drawing (an ad board); the others keep Svarga's own look
m = find(rf'new ({I})\(({I})\((\w)\.kind,\3\.value\)\)', 'sign texture')
T = m.group(3)
once(m.group(0), f'new {m.group(1)}({T}.value.draw?{T}.value.draw():{m.group(2)}({T}.kind,{T}.value))', 'sign drawing')
REFRESH = find(r'function (\w)\((\w)\)\{if\(\2\.map\)\{\2\.map\.dispose\(\),\2\.map=null', 'sign refresh').group(1)
m = find(r'return\{signs:\w,guest:\w,save:\w,html:\w,pick:\w\}', 'ads return')
once(m.group(0), m.group(0)[:-1] + f',refresh:{REFRESH}}}', 'sign refresh')

# ---------------------------------------------------------------- one clock for every player
# Svarga times its residents, boats, airships and water from the page's own clock, which starts at 0 when the page
# opens, so two players saw them in different places. They now run on the time of day in UTC (seconds, 0 to 86,400),
# corrected by the rollup's clock where svarga-smaran.js has read it, so every player sees the same resident or boat
# in the same place. Rides (the van, the sky tour, boats you board, the glider) stay each player's own.
CLOCK = 'globalThis.__svargaTime=()=>((Date.now()/1e3+(globalThis.SVARGA_CLOCK_OFFSET||0))%86400+86400)%86400;'
once('window.pristineWorld=null;', 'window.pristineWorld=null;' + CLOCK, 'shared clock')
# what is drawn each frame (water, boats, birds, signs, fountains): the shared time in place of the page's
draws = list(re.finditer(r'\.draw\([^;]{0,120}?\?0:n\*\.001\)', html))
if len(draws) not in (2, 3):  # newer exports draw a third scene (a second ride view) the same way
    raise SystemExit(f'frame time: expected 2 or 3 matches, found {len(draws)}')
for d in reversed(draws):
    html = html[:d.start()] + d.group(0).replace('?0:n*.001)', '?0:__svargaTime())') + html[d.end():]
# residents walk their paths by the shared time (their paths repeat, so the same time is the same place)
# newer exports put an outfit swap between the player and the time step, so allow up to 700 characters before it
m = find(rf'let o=({I})\.position,s=n\.player[\s\S]{{0,700}}?([,;)])({I})\+=e,r&&\(', 'residents time')
once(m.group(0), m.group(0)[:m.start(2) - m.start(0)] + f'{m.group(2)}{m.group(3)}=__svargaTime(),r&&(', 'residents: shared time')
# airships fly their loops by the shared time, not by time added up frame by frame
m = find(r'n\.airships=\[\];let (\w)=0,(\w)=0;n\.flights\.push\((\w)=>\{\1\+=Math\.max\(0,Math\.min\(\3-\2,\.12\)\),\2=\3\}\)', 'airships time')
z, P, x = m.groups()
once(m.group(0), f'n.airships=[];let {z}=0,{P}=0;n.flights.push({x}=>{{{z}={x},{P}={x}}})', 'airships: shared time')

# festivals and the season clock: the day comes from the same corrected clock, not the device's own date
html = html.replace(CLOCK, 'globalThis.__svargaNow=()=>new Date(Date.now()+(globalThis.SVARGA_CLOCK_OFFSET||0)*1e3);' + CLOCK, 1)
for pat, rep, n in [(r'function ([\w$]+)\(([\w$]+)=new Date,', r'function \1(\2=__svargaNow(),', 1),
                    (r'([\w$]+)\(new Date,!0\)', r'\1(__svargaNow(),!0)', 3),
                    (r'let ([\w$]+)=new Date,([\w$]+)=\1\.toISOString\(\)', r'let \1=__svargaNow(),\2=\1.toISOString()', 1)]:
    if len(re.findall(pat, html)) != n:
        raise SystemExit(f'festival clock: expected {n} of {pat}')
    html = re.sub(pat, rep, html)

# ---------------------------------------------------------------- the API for svarga-smaran.js
# wearing a character (as the Wear button does), for the avatar a player keeps on the chain
mw = find(r'"wear"\)\.onclick=\(\)=>\{(' + I + r')\((' + I + r'),(' + I + r')\),\2\.selected=\3', 'wear')
WEAR = mw.group(1)
api = (f'globalThis.SVARGA_API=Object.freeze({{world:{WORLD},camera:{CAMERA},eye:{EYE},scale:{SCALE},avatars:{AVATARS},avatar:()=>{LOOK},setAvatar:i=>{{if(i>=0&&i<{LOOKS}.length&&i!=={LOOK}){{{WEAR}({CURRENT},i);{CURRENT}.selected=i}}}},'
       f'makeAvatar:i=>{{let a={MAKE}({LOOKS}[(i%{LOOKS}.length+{LOOKS}.length)%{LOOKS}.length],{WORLD}.city?1.84/{SCALE}:1.84,{WORLD}.dark);{WORLD}.scene.add(a.root);return a}},'
       f'current:()=>{CURRENT},places:{PLACES},registry:{WORLD}.registry,ads:{WORLD}.ads,visit:{VISIT},notify:{NOTIFY},show:{SHOW},close:{CLOSE},panel:()=>{PANEL}}}),'
       'dispatchEvent(new Event("svarga-ready")),')
once(WELCOME_AT, api + WELCOME_AT, 'api')
if CHECK:
    print('names:', dict(world=WORLD, visit=VISIT, show=SHOW, close=CLOSE, notify=NOTIFY, panel=PANEL, scale=SCALE, **NAMES))

# ---------------------------------------------------------------- words on the page
once('title="Residences and gifts (G)"', 'title="Residences (G)"', 'residences button')
once('aria-label="Residences and gifts"', 'aria-label="Residences"', 'residences panel')
once('<button id="keysBook">Gift ledger</button>', '<button id="keysBook" hidden>Gift ledger</button>', 'gift ledger button')
once('<p>In the main city, choose Ads or press Y to edit a display. You can also tap a sign in the street. Choose the format and location, type your message, then select where to use it. Save to this browser or download an HTML copy with your saved ads. New home gifts include those ads.</p>',
     '<p>The billboards and airships in the main city show the ads of SmaranWorld, set by the owner in the Smaran ads dashboard.</p>', 'help: ads')
once('<p>Svarga is a connected offline world. Each exported gift contains a personal copy of one address. Assignments are local to your browser. The residents use scripted dialogue. No messages or purchases leave this device.</p>',
     '<p>Sign in with Smaran (one username and password for every Smaran app) to be seen by other players and to talk. Each player who earns a relic in a Smaran game keeps a home here for good, in the order they earned it, villas first, then apartments; the first 144 also keep a village in SmaranWorld. Positions and chat lines of signed-in players go to MagicBlock&#8217;s rollup; homes come from the relic records on Solana. The residents use scripted dialogue.</p>',
     'help: about')
once('<p>Save &amp; visit stores your layout in this browser when available. Save HTML downloads a complete copy for backup or another device. Gifts include only the assigned home’s edits. Changes made in different offline files stay separate.</p>',
     '<p>The keeper of a villa can rebuild it: sign in, open Residences and choose Edit villa. Save &amp; visit shows the new layout to every player, through MagicBlock&#8217;s rollup, and keeps a copy in this browser.</p>',
     'help: villa editing')
once('Walk or fly freely,', 'Walk or fly anywhere,', 'help: surreal')
once('Tap Fly for free movement, then use the arrows to change height.', 'Tap Fly to move in any direction, then use the arrows to change height.', 'help: fly')

# ---------------------------------------------------------------- offices: look around, no local editing yet
# newer exports let anyone edit offices in their own browser. On Smaran an office will be bought and kept on Solana,
# like a villa, so until then the editing tools stay hidden and the directory says so.
if 'id="officePanel"' in html:
    once('<p id="offHelp">', '<p id="offHelp">Offices will be bought once and kept on Solana under the owner\'s name, like villas: coming soon. ', 'offices: note')
    once('</head>', '<style>#offForm,#offLayout,#offTools{display:none!important}</style></head>', 'offices: no local editing')
    # and the office module itself treats this page as a visitor's: no office is editable here
    m = find(rf'({I})=({I})\.gift!=="empty"\?"visitor":\2\.officeRole,({I})=\1==="master"', 'offices: role')
    once(m.group(0), f'{m.group(1)}="visitor",{m.group(3)}=!1', 'offices: visitor role')

# ---------------------------------------------------------------- sounds: at the end of the page, after the city
# newer exports carry about 4 MB of sounds inside the main script, so nothing showed until all of it had arrived. Each
# sound now sits in its own small script at the end of the page: the city starts first and a sound plays once it is here.
SOUND = re.compile(rf'\b(\w+):\["([A-Za-z0-9+/=]{{20000,}})",([\d.]+)\]')
sounds = [(m.group(1), m.group(2)) for m in SOUND.finditer(html)]
if sounds:
    html = SOUND.sub(r'\1:[0,\3]', html)
    m = find(rf'let\[({I}),({I})\]=({I})\[({I})\],({I})=atob\(\1\)', 'sound data')
    once(m.group(0), m.group(0).replace(f'atob({m.group(1)})', f'atob(await __svargaSound({m.group(4)}))'), 'sound: wait for it')
    once('window.pristineWorld=null;', 'window.pristineWorld=null;globalThis.__svargaSounds={};globalThis.__svargaWaiting={};'
         'globalThis.__svargaSound=k=>__svargaSounds[k]||new Promise(r=>(__svargaWaiting[k]||=[]).push(r));'
         'globalThis.__svargaHeard=(k,s)=>{__svargaSounds[k]=s;for(const r of __svargaWaiting[k]||[])r(s);delete __svargaWaiting[k]};', 'sounds: waiting list')

# ---------------------------------------------------------------- shared modules (login/build.py inlines them)
once('<script>window.pristineWorld=null;',
     '<script src="../smaran/smaran.js"></script>\n<script src="../smaran/relics.js"></script>\n'
     '<script data-source="ads.js">\n</script>\n<script>window.pristineWorld=null;', 'module placeholders')
end = html.rindex('</script>')
html = html[:end + 9] + '\n<script src="svarga-smaran.js"></script>' + html[end + 9:]

out = HERE / 'index.html'
note = f'<!-- Svarga on Smaran: made by svarga/patch.py from an export with sha256 {hashlib.sha256(src.encode()).hexdigest()}, then login/build.py -->\n'
html = html.replace('<!DOCTYPE html>\n', '<!DOCTYPE html>\n' + note, 1)
# the sounds come last, after Smaran's own scripts
if sounds:
    first = ['spring', 'plaza', 'birds']  # what the plaza needs, as everyone starts there
    sounds.sort(key=lambda x: first.index(x[0]) if x[0] in first else 9)
    a = html.rindex('</body>')
    html = html[:a] + ''.join(f'<script>self.__svargaHeard?.("{k}","{v}")</script>\n' for k, v in sounds) + html[a:]

if CHECK:
    print('ok, all changes match once')
else:
    out.write_text(html, encoding='utf-8', newline='\n')
    print(f'wrote {out} ({len(html.encode()):,} bytes). Next: python3 login/build.py')
