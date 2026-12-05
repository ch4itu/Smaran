"""Takes the game's old online code out of the plain public page.

The supplied game had its own online play: a public lobby over MQTT brokers, BitTorrent trackers and a Cloudflare
Worker, and Direct rooms over WebRTC with copy-paste invites. The public page plays online only in the MagicBlock
rooms (onchain.js), so this removes:
  - the network class's old transport methods (their bodies are emptied; onchain.js replaces the lobby, create, join,
    room-ad and send methods, and still calls only leaveRoom, disconnectLobby and sendToHost of the originals);
  - every helper in the old networking block that nothing else uses any more (the MQTT client and packet encoder,
    the tracker swarm, broker and tracker lists, STUN servers, invite-code compression, the Worker URL), repeated
    until nothing more is freed; helpers the game still uses (room codes, faction and weapon mappings, the input
    record) stay;
  - the Direct rooms screen in the online lobby.
Each step must find exactly what it expects, or the build stops.
"""
import re
import sys

OLD_METHODS = ['connectLobby', 'startTorrentLobby', 'connectWorkerLobby', 'publishRoomAd', 'unpublishRoomAd',
               'createRoom', 'handleMqttHostSignal', 'joinRoom', 'joinRoomViaMqtt', 'openTorrentRoom', 'openWorkerRoom',
               'attachWebRtcPeer', 'createDirectOffer', 'acceptDirectOffer', 'completeDirectHandshake']
BLOCK_START = 'var w9=new TextEncoder,S9=new TextDecoder;function cne'
CLASS_START = 'var Q_=class{'
GONE = ['RTCPeerConnection', 'MQTT-WSS', 'tn.createDirectOffer', 'tn.acceptDirectOffer', 'tn.completeDirectHandshake',
        'sector_siege_worker_url', 'broker.emqx.io', 'broker.hivemq.com', 'openwebtorrent', 'webtorrent.dev', 'btorrent.xyz', 'workers.dev',
        'stun:stun', 'ZERO-SERVER DIRECT WEBRTC', 'GENERATE INVITE CODE']


def fail(msg):
    sys.exit('strip_plain: ' + msg)


def skip_string(t, i):
    """index of the closing quote of the string (or template) opening at t[i]"""
    q = t[i]
    i += 1
    while t[i] != q:
        if t[i] == '\\':
            i += 1
        elif q == '`' and t[i] == '$' and t[i + 1] == '{':
            i = close_of(t, i + 1)
        i += 1
    return i


def close_of(t, i):
    """index of the bracket closing the one at t[i] ( ( [ or { ), skipping strings"""
    pairs = {'(': ')', '[': ']', '{': '}'}
    stack = [pairs[t[i]]]
    i += 1
    while stack:
        c = t[i]
        if c in '"\'`':
            i = skip_string(t, i)
        elif c in pairs:
            stack.append(pairs[c])
        elif c in ')]}':
            if c != stack.pop():
                fail(f'unbalanced brackets near {t[i - 40:i + 10]!r}')
        i += 1
    return i - 1


def statements(block):
    """the block's top-level statements, as (start, end) offsets"""
    out, depth, i, st = [], 0, 0, 0
    while i < len(block):
        c = block[i]
        if c in '"\'`':
            i = skip_string(block, i)
        elif c in '([{':
            depth += 1
        elif c in ')]}':
            depth -= 1
            if depth == 0 and c == '}' and re.match(r'(async )?function', block[st:st + 15]):
                out.append((st, i + 1))
                st = i + 1
        elif c == ';' and depth == 0:
            out.append((st, i + 1))
            st = i + 1
        i += 1
    if block[st:].strip():
        fail('the old networking block does not end on a statement')
    return out


def declared(stmt):
    """names a top-level statement declares (function name, or each name in a var list)"""
    m = re.match(r'(?:async )?function\s*([\w$]+)', stmt)
    if m:
        return [m.group(1)]
    m = re.match(r'(?:var|let|const) ', stmt)
    if not m:
        fail(f'unexpected statement {stmt[:60]!r}')
    names, depth, i, start = [], 0, m.end(), m.end()
    body = stmt[:-1] if stmt.endswith(';') else stmt
    parts = []
    while i < len(body):
        c = body[i]
        if c in '"\'`':
            i = skip_string(body, i)
        elif c in '([{':
            i = close_of(body, i)
        elif c == ',':
            parts.append(body[start:i])
            start = i + 1
        i += 1
    parts.append(body[start:])
    for p in parts:
        names.append(re.match(r'\s*([\w$]+)', p).group(1))
    return names, parts, m.group(0)


def uses(text, name):
    n = len(re.findall(r'(?<![\w$.])' + re.escape(name) + r'(?![\w$])', text))
    n -= len(re.findall(r'(?<=["\'])' + re.escape(name) + r'(?=["\'])', text))  # a quoted string such as "bb"
    if name in IN_PATHS_ONLY:  # appearances followed by a space or digit are SVG path data, not the name
        n -= len(re.findall(r'(?<![\w$.])' + re.escape(name) + r'(?=[\s\d])', text))
    return n


IN_PATHS_ONLY = {'M9'}  # the STUN server list: its name also appears in icon paths ("M9 21H5")


def strip(html):
    before = len(html)
    # 1. the old transport methods of the network class keep their names, with empty bodies
    q = html.find(CLASS_START)
    if q < 0 or html.count(CLASS_START) != 1:
        fail('expected one network class')
    q_open = q + len(CLASS_START) - 1
    q_close = close_of(html, q_open)
    body = html[q_open:q_close + 1]
    for name in OLD_METHODS:
        hits = list(re.finditer(r'(?<=[{}])(async )?' + name + r'\(', body))
        if len(hits) != 1:
            fail(f'expected one method {name}, found {len(hits)}')
        p = close_of(body, hits[0].end() - 1) + 1
        if body[p] != '{':
            fail(f'no body after {name}(...)')
        body = body[:p] + '{}' + body[close_of(body, p) + 1:]
    html = html[:q_open] + body + html[q_close + 1:]

    # 1b. the lobby's leftovers of the old modes: the Direct rooms tab button, the Worker URL field, the Direct
    # invite handlers, the stored Worker URL and the backend label
    def cut(prefix, keep, lead=''):
        nonlocal html
        if html.count(lead + prefix) != 1:
            fail(f'expected one {prefix[:60]!r}')
        i = html.find(lead + prefix)
        j = close_of(html, i + len(lead + prefix) - 1)
        html = html[:i] + keep + html[j + 1:]
    cut('!1&&(0,Ce.jsxs)(', '', lead=',')
    cut('fl==="worker"&&!Re&&(0,Ce.jsxs)(', '!1')
    cut('e==="direct"&&me&&et<4&&(0,Ce.jsxs)(', '!1')
    cut('me&&e==="direct"&&et<4&&(0,Ce.jsxs)(', '!1')
    for head in ['ke=async()=>{Te.playCrispClick(),B(!0),Ae(""),ee("");try{let ue=await tn.createDirectOffer()',
                 'at=async()=>{if(!Me.trim()){Ae("Paste the Invite Code from Host first.");return}',
                 'Ft=async()=>{if(!Wt.trim()){Ae("Paste the Reply Code from Guest first.");return}']:
        if html.count(head) != 1:
            fail(f'expected one {head[:40]!r}')
        i = html.find(head) + head.index('{')
        html = html[:i] + '{}' + html[close_of(html, i) + 1:]
    for old, new in [('[U,B]=(0,ut.useState)(()=>typeof window<"u"?bb():"")', '[U,B]=(0,ut.useState)("")'),
                     ('rt=e==="magicblock"?"ONLINE":e==="mqtt"?"MQTT-WSS LIVE":e==="torrent"?"BITTORRENT TRACKERS":e==="worker"?"CLOUDFLARE WORKER":e==="direct"?"DIRECT LAN P2P":fl==="worker"?"WORKER EDITION":"HYBRID P2P";', 'rt="ONLINE";')]:
        if html.count(old) != 1:
            fail(f'expected one {old[:50]!r}')
        html = html.replace(old, new)

    # 2. helpers in the old networking block (just before the class) that nothing uses any more
    b0 = html.find(BLOCK_START)
    if b0 < 0 or html.count(BLOCK_START) != 1:
        fail('expected the old networking block')
    b1 = html.find(CLASS_START)
    while True:
        block = html[b0:b1]
        removed = False
        for st, en in reversed(statements(block)):
            stmt = block[st:en]
            rest = html[:b0 + st] + html[b0 + en:]
            d = declared(stmt)
            if isinstance(d, list):  # a function
                if uses(rest, d[0]) == 0:
                    html = rest
                    removed = True
                    break
                continue
            names, parts, kw = d
            keep = [p for n, p in zip(names, parts) if uses(rest, n) > 0]
            if len(keep) == len(parts):
                continue
            new = (kw + ','.join(keep) + ';') if keep else ''
            html = html[:b0 + st] + new + html[b0 + en:]
            removed = True
            break
        b1 = html.find(CLASS_START)
        if not removed:
            break

    # 3. the Direct rooms screen in the online lobby: the branch after ce==="lobby"?(...): goes
    mark = '"ZERO-SERVER DIRECT WEBRTC (OFFLINE LAN / 2-4 LOCAL TABS)"'
    if html.count(mark) != 1:
        fail('expected one Direct rooms screen')
    k = html.find(mark)
    start = html.rfind(':(0,Ce.jsxs)("div",{className:"bg-slate-900/90 border border-amber-400/50 rounded-xl p-3 flex flex-col gap-2.5"', 0, k)
    if start < 0 or k - start > 400:
        fail('Direct rooms screen not where expected')
    call = start + len(':(0,Ce.jsxs)')
    end = close_of(html, call)
    html = html[:start] + ':null' + html[end + 1:]

    for g in GONE:
        if g in html:
            fail(f'{g!r} is still in the page')
    return html, before - len(html)
