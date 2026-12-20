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


# The export's bundle is minified, so its names change from one export to the next. These are the names this script
# was written for (the export of 20 Dec 2026); residences.js gets them passed in, never by name.
NAMES = dict(villas='_n', towers='$r', hoods='Hn', byId='ui', pad='op', icon='Wi', camera='ye', eye='Pe',
             towerAt='hi', floorAt='Ti')

# ---------------------------------------------------------------- the page keeps no copy of itself (gifts and ad copies)
once('window.pristineWorld="<!DOCTYPE html>\\n"+document.documentElement.outerHTML;', 'window.pristineWorld=null;', 'pristine copy')

# ---------------------------------------------------------------- residences: kept by relic earners
residences = (HERE / 'residences.js').read_text(encoding='utf-8')
fn = residences[residences.index('function svargaResidences('):].strip() + '\n'
if '</script' in fn.lower():
    raise SystemExit('residences.js contains </script')
wrap = 'function C3(o){return svargaResidences(o,{' + ','.join(f'{k}:{v}' for k, v in NAMES.items()) + '})}\n'
between('function C3({show:n,visit:e,notify:t,near:i,allowed:r,ads:s,plots:o}){', 'var Pa=8.3', wrap + fn, 'residences')
once('Explore 144 villas and 144 apartments. Edit a villa, save an address or prepare a personal gift.',
     'Explore 144 villas and 144 apartments. Win a relic in a Smaran game and one of them is yours for good.', 'city desk line')

# ---------------------------------------------------------------- villa editing: only the signed-in keeper
# as a SmaranWorld village is built only by its keeper; svarga-smaran.js says who that is (SVARGA_CAN_EDIT)
once('function N(G){!s.allowed(G)||!r()||', 'function N(G){!s.allowed(G)||!r()||!globalThis.SVARGA_CAN_EDIT?.(G.code)||', 'editor: keeper only')
once('ht.plots.allowed(n)?ht.plots.open(n):ht.registry.open()',
     'ht.plots.allowed(n)&&globalThis.SVARGA_CAN_EDIT?.(n.code)?ht.plots.open(n):ht.registry.open()', 'cleared plot: keeper only')
# a layout is kept in this browser (the page keeps no copy of itself to download)
once('<button id="buildFile">Save HTML</button>', '<button id="buildFile" hidden>Save HTML</button>', 'no Save HTML')
once('<small>Only placed items are saved. Save HTML to keep a portable copy.</small>',
     '<small>Only placed items are saved, in this browser. Other players see the villa as it was built.</small>', 'editor note')
once('"Session only. Use Save HTML to keep this layout."', '"Session only. This browser could not store the layout."', 'save message')

# ---------------------------------------------------------------- billboards: Smaran's ads, no local studio
# the studio and tap-to-edit are off (as in a gift copy), nothing is read from or saved to this browser
once('function B3(n,e){let t=document.documentElement.dataset.gift!=="empty",', 'function B3(n,e){let t=!0,', 'ad studio off')
# a sign can carry its own drawing (an ad board); the others keep Svarga's own look
once('new kn(Fu(E.kind,E.value))', 'new kn(E.value.draw?E.value.draw():Fu(E.kind,E.value))', 'sign drawing')
once('return{signs:o,guest:t,save:_,html:F,pick:R}', 'return{signs:o,guest:t,save:_,html:F,pick:R,refresh:d}', 'sign refresh')

# ---------------------------------------------------------------- the API for svarga-smaran.js
api = ('globalThis.SVARGA_API=Object.freeze({world:ht,camera:ye,eye:Pe,scale:jt,avatars:pn,avatar:()=>ar,'
       'makeAvatar:i=>{let a=wf(Ci[(i%Ci.length+Ci.length)%Ci.length],ht.city?1.84/jt:1.84,ht.dark);ht.scene.add(a.root);return a},'
       'registry:ht.registry,ads:ht.ads,visit:vi,notify:dn,show:Mi,close:Ii,panel:()=>Lt}),'
       'dispatchEvent(new Event("svarga-ready")),')
once('ht.registry.welcome()||vi(Ue.enter),$_=setTimeout(yc,12e3)', api + 'ht.registry.welcome()||vi(Ue.enter),$_=setTimeout(yc,12e3)', 'api')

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
     '<p>The keeper of a villa can rebuild it: sign in, open Residences and choose Edit villa. Save &amp; visit stores the layout in this browser, so other players and your other devices still see the villa as it was built.</p>',
     'help: villa editing')
once('Walk or fly freely,', 'Walk or fly anywhere,', 'help: surreal')
once('Tap Fly for free movement, then use the arrows to change height.', 'Tap Fly to move in any direction, then use the arrows to change height.', 'help: fly')

# ---------------------------------------------------------------- shared modules (login/build.py inlines them)
once('<script>window.pristineWorld=null;',
     '<script src="../smaran/smaran.js"></script>\n<script src="../smaran/relics.js"></script>\n'
     '<script data-source="ads.js">\n</script>\n<script>window.pristineWorld=null;', 'module placeholders')
end = html.rindex('</script>')
html = html[:end + 9] + '\n<script src="svarga-smaran.js"></script>' + html[end + 9:]

out = HERE / 'index.html'
note = f'<!-- Svarga on Smaran: made by svarga/patch.py from an export with sha256 {hashlib.sha256(src.encode()).hexdigest()}, then login/build.py -->\n'
html = html.replace('<!DOCTYPE html>\n', '<!DOCTYPE html>\n' + note, 1)
if CHECK:
    print('ok, all changes match once')
else:
    out.write_text(html, encoding='utf-8', newline='\n')
    print(f'wrote {out} ({len(html.encode()):,} bytes). Next: python3 login/build.py')
