# Svarga

Svarga is a 3D city in one page: Solstice Plaza, twelve waterfront neighbourhoods, 144 villas and 144 apartments,
tours by van, sky and yacht. Here it runs on Smaran.

- **Sign in with Smaran.** The same username and password as every Smaran app. No wallet, no seed phrase, no SOL.
- **One home for every relic earner, in SmaranWorld or here.** Every player who earns a relic in a Smaran game keeps
  one home for good, never two. SmaranWorld's 144 villages go to the first 144 players to earn a first relic, as they
  already do (village n to the n-th). Svarga's 288 homes go to the players after them: the 145th keeps V001, on to V144
  (villas), then A001 to A144 (apartments), so the 432nd is the last. The keeper is the relic's earner (its origin,
  which never changes), not whoever holds the relic now, so giving the relic away, a lost password or a stolen key
  never moves a home. Later relics of the same player move nothing. A village keeper who signs in here is told which
  village is theirs, with a link to it.
- **Billboards.** The 25 billboards show SmaranWorld's ads (the owner's ads from the ads account on MagicBlock's rollup,
  or the built-in ones), drawn as SmaranWorld's boards. The 10 airships carry the ad titles in Svarga's own style.
  Scrolling ribbons and neon signs keep Svarga's own words. Only the owner changes ads, in the ads dashboard
  (`ads/`); the page's own ad studio is off.
- **Other players.** Signed-in players see each other walk (as Svarga's own avatars, with their names) and can talk.
  Positions and chat lines live in room 1 and chat 1 of SmaranWorld's program (`programs/city`) on MagicBlock's public
  rollup, written with each player's own Smaran key at no cost. SmaranWorld uses room 0, so the two worlds stay apart.
  A name shows only once the Smaran registry confirms it belongs to the key that wrote it; anything else shows as
  "Visitor".

## How the page is made

`svarga/index.html` is made from a Svarga export (one self-contained HTML file) in two steps:

```
python3 svarga/patch.py <Svarga.html>
python3 login/build.py
```

`patch.py` keeps Svarga's graphics and code and changes only what Smaran replaces: the residences panel
(`residences.js` in place of the offline gift ledger), the billboards (Smaran's ads, no local ad studio), the page no
longer keeping a copy of itself for gift downloads, a few lines of help text, and a small API for `svarga-smaran.js`.
Every change must match exactly once, so a different export stops the script rather than being half changed.
`login/build.py` then inlines `smaran.js`, `relics.js`, `ads.js` and `svarga-smaran.js`, so the page loads nothing
from elsewhere beyond Solana and MagicBlock.

## Before players can see each other (once, by the operator)

Room 1 and chat 1 of the SmaranWorld program do not exist yet. Until they do, Svarga works alone: sign-in, homes and
billboards work, and the account panel says that other players show once the room is open. No program change is
needed: the program already accepts rooms 0 to 4. The operator creates and delegates the two accounts with the
program's own instructions 0 (create: kind, index, lamports) and 1 (delegate), as `launch/setup.js` does for room 0:
kind 0 index 1 (`["city-room", 1]`) and kind 1 index 1 (`["city-chat", 1]`), 4,112 bytes each.

## Position in a room slot

The program stores x and y as u32 and a facing of 0 to 7. Svarga packs a 3D position into them:

| Field | Bits | Holds |
| --- | --- | --- |
| x | 0-18 | world x as (x + 8192) x 32 |
| x | 19-26 | heading, 0-255 |
| x | 27-31 | avatar |
| y | 0-18 | world z as (z + 8192) x 32 |
| y | 19-31 | height of the feet as (y + 128) x 8 |
| facing | | heading / 32 |

## Tests

```
npm install jsdom   # anywhere
NODE_PATH=<that>/node_modules node svarga/tests/svarga-jsdom.js
NODE_PATH=<that>/node_modules node svarga/tests/svarga-bundle-jsdom.js
```

`svarga-bundle-jsdom.js` runs the real Svarga bundle with stand-ins for WebGL 2 and the 2D canvas that draw nothing,
so it checks the city is built and the integration works, but not how anything looks. Neither test reaches the
network: the rollup, the relic records and sign-in are faked.

## Limits

- 42 signed-in players are shown to each other at once (the room's size), across all of Svarga.
- Chat keeps the last 24 lines. A line is up to 80 characters.
- 288 homes, for the 145th to the 432nd relic earners. Svarga keeps no homes until 145 players have earned a relic.
- If SmaranWorld grows past 144 villages (its README describes how), this split has to move with it, or a player
  could keep a village and a home.
- Not on the mainnet page set yet (`launch/site.js` does not build this page).
