#!/usr/bin/env python3
"""Makes yantram/wastelands/wastelands.js and wastelands.css from a Wastelands build (one HTML page).

Input: the Wastelands page as its own build makes it (the page that used to sit in index.html as a text/plain block,
with __MATCH__ and __ENDSCRIPT__ in it). Run this after rebuilding Wastelands, then python3 yantram/build.py.

What it changes, so Wastelands runs inside the Yantram page itself (no frame) and ships nothing from a third party:
  - the stand-in online SDK that came with the build (fake players, fake leaderboard, avatar pictures from another
    site) is cut out, and the hook that loaded a remote SDK script now marks the SDK unavailable and says ready
    (the same as Classic does), so every SDK call is ignored and the match starts at once
  - the game no longer mounts itself on load: globalThis.YT_WASTES_BOOT() runs it once, and YT_WASTES_APP.mount(el)
    puts the game in any element (mount.js does both)
  - win and quit go to globalThis.YT_WASTES_EVENT ("victory", "exit") instead of a message to a parent frame
  - the build's own names for its old host are renamed (see RENAMES), and a few of its words match the menu's (WORDS)
  - the menu and HUD styling that ran on load becomes YT_WASTES_SKIN(), which adds it and returns a function that
    takes it away again, so it only applies while Wastelands is on screen
Every change must match exactly once (or the stated number of times), so a different build stops here.

usage: python3 yantram/wastelands/prepare.py WASTELANDS.html
"""
import pathlib, re, sys

HERE = pathlib.Path(__file__).resolve().parent

# the build's names for its old host, and what they are called here
RENAMES = [
    ('data-playground-modal', 'data-ytw-modal'),  # Wastelands' own menus (Classic's are data-yt-modal)
    ('playground-mute', 'yt-mute'),
    ('playgroundConfig', 'ytConfig'),
    ('__PLAYGROUND_BOOT_STATE__', '__YT_BOOT_STATE__'),
    ('PLAYGROUND_CAN_HANDLE_BACK_KEY', 'YT_CAN_HANDLE_BACK_KEY'),
    ('__playgroundSafePointerLockPatched__', '__ytSafePointerLockPatched__'),
    ('[usePlayground]', '[yt-sdk]'),
    ('usePlayground', 'useYtSdk'),
    ('window.PlaygroundSDK', 'window.YtSDK'),
    ('Playground SDK', 'online SDK'),
]

# the build's own words where the Yantram page uses other ones (the menu's battle names, the two kinds of points)
WORDS = [
    ('"SECTOR SIEGE \\xB7 TACTICAL COMMAND TERMINAL"', '"YANTRAM WASTELANDS \\xB7 COMMAND TERMINAL"', 1),
    ('"SECTOR ASSAULT"', '"1 VS 1"', 2),
    ('"OPEN SECTOR WAR"', '"4-BASE WAR"', 2),
    ('"OPEN SECTOR WAR \\xB7 4 FORTIFIED BASES', '"4-BASE WAR \\xB7 4 FORTIFIED BASES', 1),
    ('"Sector Assault (1v1):"', '"1 vs 1:"', 1),
    ('"Open Sector War (4-Base):"', '"4-Base War:"', 1),
    ('Sector secured in Open Sector War!', 'Sector secured in the 4-Base War!', 1),
    ('"Classic 1v1 Blue vs. Red base-capture', '"1 vs 1 Blue vs. Red base capture', 1),
    ('"Deploy Points"', '"Battle points"', 1),
    ('"+1 local Hangar point"', '"+1 Wastelands win point"', 1),
    ('Your Hangar win points stay with you.', 'Your Wastelands win points stay with you.', 1),
    ('"Win a Wastelands match to get one win point. Use points in the Hangar to unlock equipment."',
     '"Win a Wastelands match to get one Wastelands win point. Spend them in the Hangar to unlock gear."', 1),
]


def once(s, old, new, count=1):
    n = s.count(old)
    if n != count:
        sys.exit(f'prepare: expected {count} of {old[:70]!r}, found {n}')
    return s.replace(old, new)


def prepare(page):
    css0 = page.find('<style>')
    css1 = page.find('</style>')
    if page.count('<style>') != 1 or css1 < css0:
        sys.exit('prepare: expected one <style>')
    css = page[css0 + len('<style>'):css1]
    head = '<div id=root></div><script>'
    if page.count(head) != 1 or page.count('__ENDSCRIPT__') != 1:
        sys.exit('prepare: page layout changed')
    js = page[page.find(head) + len(head):page.find('__ENDSCRIPT__')]

    # 1. what the page set before the game: the old host's preview flag and the match go (mount.js sets YT_MATCH)
    js = once(js, 'window.__PLAYGROUND_PREVIEW__=true;window.YT_MATCH=__MATCH__;', '')
    pre_end = js.find(';', js.find('window.YT_SHARED_NAMES=')) + 1
    names = js[:pre_end]
    if not names.startswith('window.YT_SHARED_NAMES={'):
        sys.exit('prepare: expected YT_SHARED_NAMES first')
    js = js[pre_end:]

    # 2. the styling scripts (two blocks) before the game bundle
    bundle_at = js.find('(()=>{var ')
    skin = js[:bundle_at]
    if not skin.startswith('(()=>{const M = ') or skin.count('setInterval(') != 2:
        sys.exit('prepare: styling scripts changed')
    js = js[bundle_at:]

    # 3. the stand-in SDK module: from its export table to the end of its class
    sdk0 = js.find('var $P={};KR($P,{FakePlaygroundSDK:()=>wx});')
    sdk1 = js.find(';var F9=Sg(bK());', sdk0)
    if js.count('var $P={};') != 1 or sdk0 < 0 or sdk1 < 0:
        sys.exit('prepare: stand-in SDK not found')
    cut = js[sdk0:sdk1 + 1]
    if '_showMockLeaderboard' not in cut or not cut.endswith('}}});'):
        sys.exit('prepare: stand-in SDK cut looks wrong')
    js = js[:sdk0] + js[sdk1 + 1:]

    # 4. the hook that loaded the SDK: mark it unavailable (calls are ignored) and say ready, as Classic does
    i = js.find('if(!A||i.current)return;i.current=!0;let r=()=>new Promise(')
    j = js.find('},[A,t]),{sdk:t.facade', i)
    if i < 0 or j < 0 or j - i > 1200:
        sys.exit('prepare: SDK loader not found')
    js = js[:i] + 'A&&(i.current||(i.current=!0,t.markUnavailable(),I(!0)))' + js[j:]
    if re.search(r'(?<![\w$+/])(\$P|_P|wx|Az)(?![\w$+/=])', js):  # nothing left of the stand-in SDK (not counting base64 data)
        sys.exit('prepare: something still uses the stand-in SDK')

    # 5. win and quit tell the Yantram page directly
    js = once(js, 'parent.postMessage("victory","*")', 'globalThis.YT_WASTES_EVENT?.("victory")')
    js = once(js, 'parent.postMessage("exit","*")', 'globalThis.YT_WASTES_EVENT?.("exit")', 2)

    # 6. no mount on load: YT_WASTES_APP.mount(el) puts the game in el and returns its React root
    js = once(js, 'OaA();var K9=document.getElementById("root");if(!K9)throw new Error("Root element not found");'
                  'var PaA=(0,F9.createRoot)(K9);PaA.render((0,$x.jsx)("div",{style:{position:"relative",width:"100vw",height:"100vh",overflow:"hidden"},children:(0,$x.jsx)(_x,{})}));})();',
              'OaA();globalThis.YT_WASTES_APP={mount(K9){var PaA=(0,F9.createRoot)(K9);'
              'PaA.render((0,$x.jsx)("div",{style:{position:"relative",width:"100%",height:"100%",overflow:"hidden"},children:(0,$x.jsx)(_x,{})}));return PaA}};})();')
    lic = js.find('/*! Bundled license information:')
    if lic < 0:
        sys.exit('prepare: licence notes not found')
    bundle, licences = js[:lic].rstrip(), js[lic:].rstrip()

    for old, new, n in WORDS:
        bundle = once(bundle, old, new, n)
    for old, new in RENAMES:
        skin, bundle, css = skin.replace(old, new), bundle.replace(old, new), css.replace(old, new)
    out = ('// Yantram Wastelands, made by prepare.py from the Wastelands build. Do not edit by hand: change the game,\n'
           '// rebuild it, run prepare.py. mount.js starts and stops it inside the Yantram page.\n'
           + names + '\n'
           '// the menu and HUD styling, added while Wastelands is on screen; returns the function that takes it away\n'
           'globalThis.YT_WASTES_SKIN=function(){const ytBefore=new Set(document.head.children),ytTimers=[];'
           'const setInterval=(f,t)=>{const id=globalThis.setInterval(f,t);ytTimers.push(id);return id};\n'
           + skin.rstrip() + '\n'
           'const ytAdded=[...document.head.children].filter(n=>!ytBefore.has(n));'
           'return()=>{ytTimers.forEach(id=>clearInterval(id));ytAdded.forEach(n=>n.remove())}};\n'
           '// the game itself, run once on the first match\n'
           'globalThis.YT_WASTES_BOOT=function(){' + bundle + '};\n' + licences + '\n')
    left = re.findall(r'(?i)playground|gstatic|google', out + css)
    if left:
        sys.exit(f'prepare: old host names left: {sorted(set(left))}')
    if '</script' in out.lower() or '</style' in css.lower():
        sys.exit('prepare: a closing tag inside the code')
    return out, css


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    js, css = prepare(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8'))
    (HERE / 'wastelands.js').write_text(js, encoding='utf-8')
    (HERE / 'wastelands.css').write_text(css, encoding='utf-8')
    print(f'wrote wastelands.js ({len(js.encode()):,} bytes) and wastelands.css ({len(css.encode()):,} bytes)')
