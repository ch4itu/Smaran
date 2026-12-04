#!/usr/bin/env python3
"""Builds sector-siege/index.html: the Sector Siege game with online play through Smaran and MagicBlock.

Input: source/sector-siege-hybrid.html, the game as delivered (one self-contained file). The build:
  - exposes the game's network object, data tables and match settings (globalThis.SS_NET, SS_DATA, SS_CFG) for onchain.js
  - makes the MagicBlock rollup the online backend (in place of the public MQTT brokers, torrent trackers and Worker)
  - lets the Smaran username become the pilot's callsign
  - lets a blue pilot be a guest (there is no host: the match runs in the arena program on the rollup)
  - swaps the background music (music.js) and the weapon and explosion sounds (sfx.js) for richer ones
  - inlines login/smaran.js (Smaran sign-in and the Solana libraries) and onchain.js
Every patch must match exactly once, so a new version of the game stops the build instead of half-patching it.
The result is one file that runs from disk (file://) or any static host, with no server.

usage: python3 sector-siege/build.py [--check]
"""
import pathlib, sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
SRC = HERE / 'source' / 'sector-siege-hybrid.html'
OUT = HERE / 'index.html'

PATCHES = [
    ('<title>Sector Siege — 4P Multiplayer (Hybrid Zero-Deploy Edition)</title>',
     '<title>Sector Siege — 4P Multiplayer (Smaran + MagicBlock Edition)</title>'),
    ('var fl="hybrid",', 'var fl="magicblock",'),
    ('},tn=new Q_;', '},tn=new Q_;globalThis.SS_NET=tn;globalThis.SS_DATA={Hn,Rn,$r,v0,br,H4,qu,Fr,Bh,wa,Pi,D1,Qc,P1,k1,z1,N1,Ua,Oh};'),
    ('[at,Ft]=(0,ut.useState)(()=>`PILOT-${Math.floor(10+Math.random()*89)}`)',
     '[at,Ft]=(0,ut.useState)(()=>globalThis.SS_CALLSIGN||`PILOT-${Math.floor(10+Math.random()*89)}`)'),
    ('let Xa=(0,ut.useRef)(at);Xa.current=at;', 'let Xa=(0,ut.useRef)(at);Xa.current=at;globalThis.SS_SET_CALLSIGN=Ft;'),
    ('rt=e==="mqtt"?"MQTT-WSS LIVE":', 'rt=e==="magicblock"?"MAGICBLOCK ROLLUP":e==="mqtt"?"MQTT-WSS LIVE":'),
    ('"HYBRID MQTT + BITTORRENT TRACKERS \\xB7 4 BASES \\xB7 ZERO SERVER NEEDED"',
     '"BLOCKCHAIN ROOMS RUN ON THE MAGICBLOCK ROLLUP \\xB7 DIRECT ROOMS GO BROWSER TO BROWSER \\xB7 4 BASES"'),
    # Rookie (level 1) is the default AI level
    ('aiTier:5,timeOfDay:"default"', 'aiTier:1,timeOfDay:"default"'),
    ('[I,S]=(0,ut.useState)(()=>({...Dne,aiTier:g>=3?10:5}))', '[I,S]=(0,ut.useState)(()=>({...Dne,aiTier:g>=3?10:1}))'),
    # the two kinds of online room, named for what they are
    ('children:["LIVE PUBLIC LOBBY (",l.length,")"]', 'children:["BLOCKCHAIN ROOMS (",l.length,")"]'),
    ('children:"Browse Rooms \\xB7 Auto 1:00 Countdown \\xB7 Join/Leave Anytime"', 'children:"Sign in \\xB7 Runs on MagicBlock (Solana) \\xB7 No host"'),
    ('children:"DIRECT P2P (OFFLINE / LAN)"', 'children:"DIRECT ROOMS"'),
    ('children:"100% Zero-Internet Copy-Paste WebRTC"', 'children:"No sign-in \\xB7 Copy-paste invite \\xB7 LAN or offline"'),
    # the match settings the lobby holds, so an opened arena carries the chosen map, AI level and loadout
    ('let Vn=(0,ut.useRef)(I);', 'let Vn=(0,ut.useRef)(I);globalThis.SS_CFG=Vn;'),
    # the hover turbine's constant low sawtooth drone ("errrr") is silenced
    ('playHoverTurbinePulse(e=.5){let n=this.begin("turbine");', 'playHoverTurbinePulse(e=.5){return;let n=this.begin("turbine");'),
    # the arena creator can change mode, map, AI fill and AI level in the lobby (sent to the rollup as Configure)
    ('let zt=(0,ut.useRef)(Ze);', 'let zt=(0,ut.useRef)(Ze);globalThis.SS_MP=zt;'),
    ('let jn=(0,ut.useRef)(ht);', 'let jn=(0,ut.useRef)(ht);globalThis.SS_FILL=jn;'),
    ('disabled:!me,onClick:()=>{Te.playCrispClick(),te(ue)}', 'disabled:!(me||globalThis.SS_OWNER),onClick:()=>{Te.playCrispClick(),te(ue)}'),
    ('disabled:!me,onClick:()=>{Te.playCrispClick(),Y(Dt=>({...Dt,mapId:ue}', 'disabled:!(me||globalThis.SS_OWNER),onClick:()=>{Te.playCrispClick(),Y(Dt=>({...Dt,mapId:ue}'),
    ('me&&(0,Ce.jsxs)("div",{className:"flex flex-wrap items-center justify-between gap-1.5 text-[10px]"',
     '(me||globalThis.SS_OWNER)&&(0,Ce.jsxs)("div",{className:"flex flex-wrap items-center justify-between gap-1.5 text-[10px]"'),
    # co-op with no host: the enemy Archon mech comes in the snapshot too, and blue sees its wingman's name
    ('t.isMpCoop?Wt(t.wingmanAnim,c.mechs.red):Wt(t.rivalAnim,c.mechs.red)', 't.isMpCoop?(Wt(t.wingmanAnim,c.mechs.red),c.mechs.rival&&Wt(t.rivalAnim,c.mechs.rival)):Wt(t.rivalAnim,c.mechs.red)'),
    ('showOverheadHp:k,callsign:k?v?.slotsRef.current.find(q=>q.faction==="red")?.callsign||"WINGMAN"',
     'showOverheadHp:k||P&&Y==="blue",callsign:k||P&&Y==="blue"?v?.slotsRef.current.find(q=>q.faction==="red")?.callsign||"WINGMAN"'),
    # with no host every pilot is a guest, blue included: the guest code assumed blue was always the host
    ('let re=Z?ue:Y==="amber"?Ft:Y==="violet"?rt:at', 'let re=Z?ue:Y==="blue"?$:Y==="amber"?Ft:Y==="violet"?rt:at'),
    ('faction:"blue",animRef:ke,isNight:y.isNight&&Y==="blue",showWorldLabels:At,showOverheadHp:P,callsign:P?',
     'faction:"blue",animRef:ke,isNight:y.isNight&&Y==="blue",showWorldLabels:At,showOverheadHp:P&&Y!=="blue",callsign:P&&Y!=="blue"?'),
]


def music():
    """the game's background loop (function Ite), swapped for music.js: same notes and tempo, without the clicks and buzz"""
    js = (HERE / 'music.js').read_text(encoding='utf-8')
    body = js[js.index('function Ite('):js.index('module.exports')].strip()
    return body


# the game's weapon and explosion sounds, pointed at sfx.js (name in sfx.js, the game's own cooldown key)
SFX = {
    'playMinigunChatter()': '{globalThis.SS_SFX?.play(this,"gatling","minigun")}',
    'playGunshotBlast()': '{globalThis.SS_SFX?.play(this,"cannon","gunshot")}',
    'playArcadeLaser()': '{globalThis.SS_SFX?.play(this,"plasma","laser")}',
    'playMissileLaunch()': '{globalThis.SS_SFX?.play(this,"missile","missile")}',
    'playBoomExplosion(e=!1)': '{globalThis.SS_SFX?.play(this,e?"bigBoom":"boom",e?"big_boom":"boom")}',
    'playChainBlast()': '{globalThis.SS_SFX?.play(this,"chain")}',
    'playChiptuneExplosion()': '{globalThis.SS_SFX?.play(this,"boom","chiptune_exp")}',
    'playKillCrunch()': '{globalThis.SS_SFX?.play(this,"kill","kill_crunch")}',
}


def sounds(html):
    """replaces each method's whole body (found by matching braces) with a call into sfx.js"""
    for head, body in SFX.items():
        sig = '}' + head + '{'
        if html.count(sig) != 1:
            sys.exit(f'build: expected 1 method {head}, found {html.count(sig)}')
        i = html.index(sig) + len(sig) - 1
        depth, j = 0, i
        while True:
            c = html[j]
            depth += (c == '{') - (c == '}')
            j += 1
            if depth == 0:
                break
        html = html[:i] + body + html[j:]
    return html


def build():
    html = SRC.read_text(encoding='utf-8')
    start = html.find('function Ite(t){')
    end = html.find('return l}', start) + len('return l}')
    if html.count('function Ite(t){') != 1 or end < start:
        sys.exit('build: expected one function Ite (the music loop)')
    html = html[:start] + music() + html[end:]
    html = sounds(html)
    for old, new in PATCHES:
        n = html.count(old)
        if n != 1:
            sys.exit(f'build: expected 1 of {old[:70]!r}, found {n}')
        html = html.replace(old, new)
    smaran = (ROOT / 'login' / 'smaran.js').read_text(encoding='utf-8')
    net = (HERE / 'onchain.js').read_text(encoding='utf-8')
    sfx = (HERE / 'sfx.js').read_text(encoding='utf-8')
    for name, js in (('smaran.js', smaran), ('onchain.js', net), ('sfx.js', sfx)):
        if '</script' in js.lower():
            sys.exit(f'build: {name} contains </script')
    tail = '</body>'
    if html.count(tail) != 1:
        sys.exit('build: expected one </body>')
    html = html.replace(tail, f'<script data-source="sfx.js">\n{sfx}\n</script>\n<script data-source="smaran.js">\n{smaran}\n</script>\n<script data-source="onchain.js">\n{net}\n</script>\n{tail}')
    return html


if __name__ == '__main__':
    out = build()
    if '--check' in sys.argv:
        if OUT.read_text(encoding='utf-8') != out:
            sys.exit('sector-siege/index.html is out of date: run python3 sector-siege/build.py')
        print('ok sector-siege/index.html')
    else:
        OUT.write_text(out, encoding='utf-8')
        print(f'wrote {OUT.relative_to(ROOT)} ({len(out.encode()):,} bytes)')
