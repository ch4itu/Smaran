#!/usr/bin/env python3
"""Builds and synchronizes Smaran's shared modules and standalone file://-ready HTML pages.

Single sources of truth:
  - magic-over/index.html (4 core blocks: web3.js, chainkey, tweetnacl, sabha-sol) + login/algo.js + login/api.js -> smaran.js
  - smaran/relics.js                                                                              -> relics.js
  - arcade.css + fonts/*.woff2 (base64-embedded)                                                  -> arcade.css
  - public-totals.js                                                                              -> public-totals.js
  - login/connect.js                                                                              -> smaran/connect.js
  - smaran/ply2d.js (vendored ply2d 0.1.1, MIT) + smaran/voxels.js                                 -> ply2d.js, voxels.js

Keeps standalone developer bundles (login/smaran.js, smaran/smaran.js, smaran/connect.js) in sync AND
inlines arcade.css (+ fonts), smaran.js, relics.js, and public-totals.js into every HTML page so that
EVERY HTML file works 100% standalone via file:// or mobile content:// with no HTTP server required.

Usage:
  python3 login/build.py          # build and sync all copies
  python3 login/build.py --check  # verify all copies are in sync (read-only, exits 1 on drift)
"""
import base64
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
CHECK_ONLY = '--check' in sys.argv[1:]

# ---------------------------------------------------------------- build canonical smaran.js
page = (ROOT / 'magic-over' / 'index.html').read_text(encoding='utf-8')
blocks = re.findall(r'<script(?:\s[^>]*)?>(.*?)</script>', page, flags=re.S)

WANT = ['/* solana web3.js 1.98.4 */', '/* chainkey */', '/* tweetnacl */', '/* sabha-sol */']
parts = []
for head in WANT:
    found = [b for b in blocks if b.lstrip().startswith(head)]
    if len(found) != 1:
        raise SystemExit(f'expected one script block starting with {head!r} in magic-over/index.html, found {len(found)}')
    parts.append(found[0].strip())
parts.append((HERE / 'algo.js').read_text(encoding='utf-8').strip())
parts.append((HERE / 'api.js').read_text(encoding='utf-8').strip())

banner = (
    '/*! Smaran 1.1.1: sign up for a Solana app with a player name and a passphrase.\n'
    ' * Built by login/build.py from Magic Over (https://github.com/ch4itu/Smaran). Project code: MIT.\n'
    ' * Bundled: Solana web3.js 1.98.4, hash-wasm, noble-ciphers and TweetNaCl, under their own licenses\n'
    ' * (see THIRD_PARTY_NOTICES.md in the repository). Load this file once; it defines the globals\n'
    ' * solanaWeb3, SabhaChainKey, nacl, SabhaSol and Smaran. */\n'
)
smaran_bundle = banner + '\n;\n'.join(parts) + '\n'
connect_src = (HERE / 'connect.js').read_text(encoding='utf-8')
relics_src = (ROOT / 'smaran' / 'relics.js').read_text(encoding='utf-8').strip() + '\n'
totals_src = (ROOT / 'public-totals.js').read_text(encoding='utf-8').strip() + '\n'
profile_src = (ROOT / 'profile' / 'profile.js').read_text(encoding='utf-8').strip() + '\n'
ply2d_src = (ROOT / 'smaran' / 'ply2d.js').read_text(encoding='utf-8').strip() + '\n'
voxels_src = (ROOT / 'smaran' / 'voxels.js').read_text(encoding='utf-8').strip() + '\n'

for name, js in [('connect.js', connect_src), ('smaran.js', smaran_bundle), ('relics.js', relics_src), ('public-totals.js', totals_src), ('profile.js', profile_src), ('ply2d.js', ply2d_src), ('voxels.js', voxels_src)]:
    if '</script>' in js.lower():
        raise SystemExit(f'{name} contains literal </script> which would break HTML inlining')

# Build standalone arcade.css with WOFF2 fonts base64-embedded so file:// and mobile content:// keep pixel fonts
def build_standalone_arcade_css() -> str:
    css = (ROOT / 'arcade.css').read_text(encoding='utf-8').strip()
    def embed_font(match: re.Match) -> str:
        rel = match.group(1)
        data = (ROOT / rel).read_bytes()
        b64 = base64.b64encode(data).decode('ascii')
        return f'url("data:font/woff2;base64,{b64}")'
    out = re.sub(r'url\(["\'](fonts/[^"\']+\.woff2)["\']\)', embed_font, css)
    if '</style>' in out.lower():
        raise SystemExit('arcade.css contains literal </style>')
    return out + '\n'

arcade_css_standalone = build_standalone_arcade_css()

# ---------------------------------------------------------------- regexes & helpers
drifted = []


def sync_file(path: pathlib.Path, expected: str, label: str) -> None:
    current = path.read_text(encoding='utf-8') if path.exists() else None
    if current == expected:
        print(f'ok     {label} ({len(expected.encode()):,} bytes)')
        return
    if CHECK_ONLY:
        print(f'DRIFT  {label}')
        drifted.append(label)
    else:
        path.write_text(expected, encoding='utf-8', newline='\n')
        print(f'synced {label} ({len(expected.encode()):,} bytes)')


def transform_html(html_path: pathlib.Path, label: str, transforms) -> None:
    original = html_path.read_text(encoding='utf-8')
    updated = original
    notes = []
    for name, fn in transforms:
        next_html = fn(updated)
        if next_html != updated:
            notes.append(name)
            updated = next_html
    if updated == original:
        print(f'ok     {label}')
        return
    if CHECK_ONLY:
        print(f'DRIFT  {label} ({", ".join(notes)})')
        drifted.append(label)
    else:
        html_path.write_text(updated, encoding='utf-8', newline='\n')
        print(f'synced {label} ({", ".join(notes)})')


def inline_arcade_css(html: str) -> str:
    tag = f'<style data-source="arcade.css">\n{arcade_css_standalone}</style>'
    existing = re.compile(r'<style data-source="arcade\.css">.*?</style>', flags=re.S)
    link_re = re.compile(r'<link\s+rel="stylesheet"\s+href="(?:\.\./)?arcade\.css"\s*/?>')
    if existing.search(html):
        return existing.sub(lambda _: tag, html, count=1)
    if link_re.search(html):
        return link_re.sub(lambda _: tag, html, count=1)
    raise SystemExit('could not find arcade.css link or inline block')


def inline_smaran_js(html: str) -> str:
    tag = f'<script data-source="smaran.js">\n{smaran_bundle}</script>'
    patterns = [
        re.compile(r'<script data-source="smaran\.js">.*?</script>', flags=re.S),
        re.compile(r'<script>\s*/\*! Smaran .*?</script>', flags=re.S),
        re.compile(r'<script\s+src="(?:\.\./smaran/)?smaran\.js"\s*></script>'),
    ]
    for rx in patterns:
        if rx.search(html):
            return rx.sub(lambda _: tag, html, count=1)
    raise SystemExit('could not find smaran.js script tag or inline block')


def inline_profile_js(html: str) -> str:
    tag = f'<script data-source="profile.js">\n{profile_src}</script>'
    patterns = [
        re.compile(r'<script data-source="profile\.js">.*?</script>', flags=re.S),
        re.compile(r'<script\s+src="(?:\.\./profile/)?profile\.js"\s*></script>'),
    ]
    for rx in patterns:
        if rx.search(html):
            return rx.sub(lambda _: tag, html, count=1)
    raise SystemExit('could not find profile.js script tag or inline block')


def inline_connect_js(html: str) -> str:
    tag = f'<script data-source="connect.js">\n{connect_src.strip()}\n</script>'
    patterns = [
        re.compile(r'<script data-source="connect\.js">.*?</script>', flags=re.S),
        re.compile(r'<script\s+src="(?:\.\./(?:smaran|login)/)?connect\.js"\s*></script>'),
    ]
    for rx in patterns:
        if rx.search(html):
            return rx.sub(lambda _: tag, html, count=1)
    raise SystemExit('could not find connect.js script tag or inline block')


ads_src = (ROOT / 'ads' / 'ads.js').read_text(encoding='utf-8')


def inline_ads_js(html: str) -> str:
    tag = f'<script data-source="ads.js">\n{ads_src.strip()}\n</script>'
    rx = re.compile(r'<script data-source="ads\.js">.*?</script>', flags=re.S)
    if rx.search(html):
        return rx.sub(lambda _: tag, html, count=1)
    raise SystemExit('could not find ads.js inline block')


def inline_relics_js(html: str) -> str:
    tag = f'<script data-source="relics.js">\n{relics_src}</script>'
    patterns = [
        re.compile(r'<script data-source="relics\.js">.*?</script>', flags=re.S),
        re.compile(r'<script\s+src="\.\./smaran/relics\.js"\s*></script>'),
    ]
    for rx in patterns:
        if rx.search(html):
            return rx.sub(lambda _: tag, html, count=1)
    raise SystemExit('could not find relics.js script tag or inline block')


def inline_public_totals_js(html: str) -> str:
    tag = f'<script data-source="public-totals.js">\n{totals_src}</script>'
    patterns = [
        re.compile(r'<script data-source="public-totals\.js">.*?</script>', flags=re.S),
        re.compile(r'<script\s+defer\s+src="(?:\.\./)?public-totals\.js"\s*></script>'),
    ]
    for rx in patterns:
        if rx.search(html):
            return rx.sub(lambda _: tag, html, count=1)
    raise SystemExit('could not find public-totals.js script tag or inline block')


def inline_shared_js(name: str, src: str):
    # ply2d.js and voxels.js: a placeholder <script src="../smaran/NAME"></script> the first time, then the inline block
    def inline(html: str) -> str:
        tag = f'<script data-source="{name}">\n{src}</script>'
        patterns = [
            re.compile(r'<script data-source="' + re.escape(name) + r'">.*?</script>', flags=re.S),
            re.compile(r'<script\s+src="\.\./smaran/' + re.escape(name) + r'"\s*></script>'),
        ]
        for rx in patterns:
            if rx.search(html):
                return rx.sub(lambda _: tag, html, count=1)
        raise SystemExit(f'could not find {name} script tag or inline block')
    return inline


inline_ply2d_js = inline_shared_js('ply2d.js', ply2d_src)
inline_voxels_js = inline_shared_js('voxels.js', voxels_src)
inline_refill_js = inline_shared_js('refill.js', (ROOT / 'smaran' / 'refill.js').read_text(encoding='utf-8').strip() + '\n')


vegam_core_src = (ROOT / 'vegam' / 'vegam-core.js').read_text(encoding='utf-8')





def inline_vegam_core_js(html: str) -> str:
    tag = f'<script data-source="vegam-core.js">\n{vegam_core_src}</script>'
    patterns = [
        re.compile(r'<script data-source="vegam-core\.js">.*?</script>', flags=re.S),
        re.compile(r'<script\s+src="(?:\./)?vegam-core\.js"\s*></script>'),
    ]
    for rx in patterns:
        if rx.search(html):
            return rx.sub(lambda _: tag, html, count=1)
    raise SystemExit('could not find vegam-core.js script tag or inline block')


# ---------------------------------------------------------------- sync standalone JS kits
sync_file(HERE / 'smaran.js', smaran_bundle, 'login/smaran.js')
sync_file(ROOT / 'smaran' / 'smaran.js', smaran_bundle, 'smaran/smaran.js')
sync_file(ROOT / 'smaran' / 'connect.js', connect_src, 'smaran/connect.js')

# ---------------------------------------------------------------- sync all 9 HTML pages (100% file:// standalone)
transform_html(ROOT / 'index.html', 'index.html', [
    ('arcade.css', inline_arcade_css),
    ('public-totals.js', inline_public_totals_js),
])
transform_html(ROOT / 'login' / 'index.html', 'login/index.html', [
    ('arcade.css', inline_arcade_css),
    ('smaran.js', inline_smaran_js),
])
transform_html(ROOT / 'login' / 'signin.html', 'login/signin.html', [
    ('arcade.css', inline_arcade_css),
    ('smaran.js', inline_smaran_js),
])
transform_html(ROOT / 'magic-over' / 'index.html', 'magic-over/index.html', [
    ('arcade.css', inline_arcade_css),
    ('relics.js', inline_relics_js),
    ('public-totals.js', inline_public_totals_js),
])
transform_html(ROOT / 'eternalbliss' / 'index.html', 'eternalbliss/index.html', [
    ('arcade.css', inline_arcade_css),
    ('relics.js', inline_relics_js),
    ('smaran.js', inline_smaran_js),
    ('public-totals.js', inline_public_totals_js),
])
transform_html(ROOT / 'smaranworld' / 'index.html', 'smaranworld/index.html', [
    ('arcade.css', inline_arcade_css),
    ('ads.js', inline_ads_js),
    ('relics.js', inline_relics_js),
    ('smaran.js', inline_smaran_js),
    ('public-totals.js', inline_public_totals_js),
    ('ply2d.js', inline_ply2d_js),
    ('voxels.js', inline_voxels_js),
])
transform_html(ROOT / 'ludo-freeflow' / 'index.html', 'ludo-freeflow/index.html', [
    ('arcade.css', inline_arcade_css),
    ('ads.js', inline_ads_js),
    ('smaran.js', inline_smaran_js),
    ('profile.js', inline_profile_js),
    ('relics.js', inline_relics_js),
    ('public-totals.js', inline_public_totals_js),
    # the turning Freeflow Winner relic, the same model the player page shows
    ('ply2d.js', inline_ply2d_js),
    ('voxels.js', inline_voxels_js),
])
# Ludo Freeflow 3D is built by ludo-freeflow-3d/app/build.mjs (the 3D table); it carries only sign-in and profiles
transform_html(ROOT / 'ludo-freeflow-3d' / 'index.html', 'ludo-freeflow-3d/index.html', [
    ('smaran.js', inline_smaran_js),
    ('profile.js', inline_profile_js),
])
# Market Ludo is built by market-ludo/app/build.mjs (a copy of Ludo 3D's table, moved by live prices)
transform_html(ROOT / 'market-ludo' / 'index.html', 'market-ludo/index.html', [
    ('smaran.js', inline_smaran_js),
    ('profile.js', inline_profile_js),
    ('ads.js', inline_ads_js),
])
transform_html(ROOT / 'streaks' / 'index.html', 'streaks/index.html', [
    ('arcade.css', inline_arcade_css),
    ('smaran.js', inline_smaran_js),
    ('public-totals.js', inline_public_totals_js),
])
transform_html(ROOT / 'ads' / 'index.html', 'ads/index.html', [
    ('arcade.css', inline_arcade_css),
    ('ads.js', inline_ads_js),
    ('smaran.js', inline_smaran_js),
])

transform_html(ROOT / 'privacy' / 'index.html', 'privacy/index.html', [
    ('arcade.css', inline_arcade_css),
])
transform_html(ROOT / 'blog' / 'index.html', 'blog/index.html', [
    ('arcade.css', inline_arcade_css),
    ('smaran.js', inline_smaran_js),
])
transform_html(ROOT / 'user' / 'index.html', 'user/index.html', [
    ('arcade.css', inline_arcade_css),
    ('smaran.js', inline_smaran_js),
    ('relics.js', inline_relics_js),
    ('vegam-core.js', inline_vegam_core_js),
    ('ply2d.js', inline_ply2d_js),
    ('voxels.js', inline_voxels_js),
    ('refill.js', inline_refill_js),
])
transform_html(ROOT / 'status' / 'index.html', 'status/index.html', [
    ('smaran.js', inline_smaran_js),
    ('refill.js', inline_refill_js),
])
svarga_src = (ROOT / 'svarga' / 'svarga-smaran.js').read_text(encoding='utf-8').strip() + '\n'
# the residents follow it: where they can walk, how they live, and how they show in the city
svarga_src += '{\n' + ''.join((ROOT / 'svarga' / 'residents' / f).read_text(encoding='utf-8').strip() + '\n' for f in ('map.js', 'life.js', 'talk.js', 'play.js', 'view.js', 'care.js', 'desk.js')) + '}\n'
if '</script>' in svarga_src.lower():
    raise SystemExit('svarga-smaran.js contains literal </script>')


def inline_svarga_js(html: str) -> str:
    tag = f'<script data-source="svarga-smaran.js">\n{svarga_src}</script>'
    patterns = [
        re.compile(r'<script data-source="svarga-smaran\.js">.*?</script>', flags=re.S),
        re.compile(r'<script\s+src="svarga-smaran\.js"\s*></script>'),
    ]
    for rx in patterns:
        if rx.search(html):
            return rx.sub(lambda _: tag, html, count=1)
    raise SystemExit('could not find svarga-smaran.js script tag or inline block')


quarter_src = (ROOT / 'svarga' / 'nandana' / 'quarter.js').read_text(encoding='utf-8').strip() + '\n'


def inline_quarter_js(html: str) -> str:
    """Nandana and Naraka (svarga/nandana): one script, right after svarga-smaran.js."""
    tag = f'<script data-source="quarter.js">\n{quarter_src}</script>'
    rx = re.compile(r'<script data-source="quarter\.js">.*?</script>', flags=re.S)
    if rx.search(html):
        return rx.sub(lambda _: tag, html, count=1)
    at = html.index('</script>', html.index('<script data-source="svarga-smaran.js">')) + len('</script>')
    return html[:at] + '\n' + tag + html[at:]


# Svarga (the 3D city) is made by svarga/patch.py from a Svarga export; it carries sign-in, relics, ads and its own glue
transform_html(ROOT / 'svarga' / 'index.html', 'svarga/index.html', [
    ('smaran.js', inline_smaran_js),
    ('relics.js', inline_relics_js),
    ('ads.js', inline_ads_js),
    ('svarga-smaran.js', inline_svarga_js),
    ('quarter.js', inline_quarter_js),
])
transform_html(ROOT / 'network' / 'index.html', 'network/index.html', [
    ('arcade.css', inline_arcade_css),
])
transform_html(ROOT / 'profile' / 'index.html', 'profile/index.html', [
    ('arcade.css', inline_arcade_css),
    ('smaran.js', inline_smaran_js),
    ('profile.js', inline_profile_js),
])

if drifted:
    raise SystemExit(f'{len(drifted)} file(s) out of sync. Run: python3 login/build.py')
