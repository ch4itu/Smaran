# Svarga

Svarga is a 3D city in one page: Solstice Plaza, twelve waterfront neighbourhoods, 144 villas and 144 apartments,
tours by van, sky and yacht. Here it runs on Smaran.

- **Sign in with Smaran.** The same username and password as every Smaran app. No wallet, no seed phrase, no SOL.
- **A home here for every relic earner, while they last.** The n-th player to earn a first relic in a Smaran game
  keeps Svarga home n for good: V001 to V144 (villas), then A001 to A144 (apartments), so the 288th is the last. The
  first 144 also keep SmaranWorld's village n, as they already do, so the first players have the advantage. The keeper
  is the relic's earner (its origin, which never changes), not whoever holds the relic now, so giving the relic away,
  a lost password or a stolen key never moves a home. Later relics of the same player move nothing. Players who
  already earned a relic need to do nothing: their home is read from the relic records when they sign in.
- **Villa editing.** Svarga's own villa editor (start from the original, an open plan or a cleared plot, then place
  pieces from its catalog) opens only for the signed-in keeper of that villa, from Edit villa in Residences, as only a
  village's keeper builds in SmaranWorld. Save & visit writes the layout to the villa accounts on MagicBlock's rollup,
  signed with the keeper's Smaran key, so every player sees it, and keeps a copy in that browser. The villa accounts
  save to Solana at most every 10 minutes, from their own reserve. The SmaranWorld
  program accepts a villa's layout only from its keeper, checked against the relic records (`SHARED-LAYOUTS-PLAN.md`
  has the layout and the checks). Apartments have no editor in Svarga.
- **Offices.** The 254 office floors can each be given, once and for good, to a Smaran player. The site owner
  (`ADS_AUTHORITY`) opens an empty floor in the office directory, types the player's Smaran name and gives it. The new
  owner signs in, taps My office and sets the name, logo, wall picture, sign colour, website and layout; every visitor
  sees them. Pictures are made small enough for the office's own account (10 KB). The site owner can take a floor back
  only until its owner has saved something, and can hide an office's name, pictures and link if they do harm. The
  directory and offices live in the SmaranWorld program (instructions 16 to 21) on MagicBlock's rollup and save to
  Solana like villas. Open accounts with `node launch/setup.js <network.json> <operator key> --svarga --offices N`:
  the directory and N offices. Until then the panel says "coming soon".
- **Lobbies.** Every office tower has wide sliding doors, a lobby, a directory board by the lift (floor, logo and name from
  the live office records, "Vacant" where nobody is) and a reception desk. A row on the board, or on the phone's own
  list, takes the player up in the lift. The receptionist is an AI resident (`residents/desk.js`, one per tower): asked
  in plain words who is on a floor, where a place is or what a resident is doing, they answer from what the city knows
  and offer to take the player there. Anything else gets a plain "I don't know". No language model, nothing sent
  anywhere. Before any answer, `residents/care.js` checks for someone in trouble and replies with fixed words. No
  filter catches every such message, so a help line stays in view at the top of the panel. Keep it there. The city calls it through `globalThis.SVARGA_RECEPTION({ building, name, floors })`; if that returns
  `false`, it opens its own searchable list.
- **Chat stays off Solana.** Chat lines and positions are only on MagicBlock's rollup: they never save to Solana, and
  the program wipes a chat or room before the operator can return its account. A line shows for 90 seconds, and the
  account keeps the last 24.
- **Residents with lives.** 24 named AI residents live in the four era districts (never in the 288 homes), walk to work,
  work, meet a friend, walk home and sleep. A Svarga day is 2 hours, in three shifts, so at least 16 are out at any
  minute. Their skill grows with work, and a master of one trade takes up another. Each has a wish (a level, a
  friend, peace, something to learn), and the eight people of a shift choose each evening whom to see, by closeness,
  quarrels and wishes, so friendships grow, cool and change by themselves.
  In the evening two residents talk out loud about their day, their wishes and the people they know; one who is close
  greets a player walking by; and Menu, Residents, opens with the news of the city.
  Tap a name, or Menu, Residents, to see what someone is doing, ask them things or go to them. It is all worked out from
  the shared clock by whole-number rules (`residents/life.js`), so every player sees the same lives with no server, no
  saving and no cost, and days nobody watched still happened. Unseen days are lived through a few
  milliseconds per frame, so a page opened after years does not freeze. Two players' clocks can differ by a second or so,
  and then one sees a change that much earlier. Players talk to them by tapping questions
  (`residents/talk.js`): each answer is made from that resident's life at that moment and opens the next questions.
  A signed-in player can carry one word a day between
  two residents: the city program keeps one bit for that couple and day (`["svarga-words", n]`, CarryWord), and
  `life.js` works out the next day what comes of it, the same for every player. The account is opened by
  `launch/setup.js --svarga`; until then a word stays between the player and the two residents. They remember a player's last talk (in that browser only) and can be sent to a friend with a message. They
  know the players too, from what the chain already shows everyone (`SVARGA_SMARAN.people()`): their name, home, places,
  parcels and online wins, who is in the city now and who leads at Ludo. No language
  model runs here; typing to them is not ready (PR 203). `residents/map.js` holds their 633 walking routes, made by
  `residents/make-map.py` from the city's own ground: make it again if an export moves buildings. The unnamed people in
  the streets are Svarga's own, as before.
- **One clock for every player.** Residents, boats, airships, birds and water move by the time of day in UTC
  (corrected by the rollup's clock), not by when each page opened, so every player sees a resident or a boat in the
  same place. Rides (the van, the sky tour, boats you board, the glider) are each player's own. At 00:00 UTC the clock
  starts the day again, and everything moves once to its morning place.
- **Billboards.** The 25 billboards show SmaranWorld's ads (the owner's ads from the ads account on MagicBlock's rollup,
  or the built-in ones), drawn as SmaranWorld's boards. The 10 airships carry the ad titles in Svarga's own style.
  Scrolling ribbons and neon signs keep Svarga's own words. Only the owner changes ads, in the ads dashboard
  (`ads/`); the page's own ad studio is off.
- **The Ludo table.** In Solstice Plaza, near where everyone arrives (also in the Menu). People sit on the stools as
  their own avatars and play Ludo Freeflow there, with bots or each other. A player taps or holds a button to roll, or
  switches on Auto; the table, a machine in the city's own style, moves the tokens. Three cameras: behind the player, through their eyes, and from
  above; drag to turn, pinch to come closer (Space rolls and C changes the camera on a keyboard). Getting up during an
  online match forfeits it, after a second tap. Everyone in the plaza sees the match that is on, and the sign beside the
  table lists the five players with the most wins. The rules, bots, online tables and relics are the game page's own:
  `../ludo-freeflow/?in=svarga` runs unseen in a small frame as the engine (`LUDO_TABLE`), and Svarga hands it the
  signed-in player in memory only. A first relic won there shows the new home as soon as it is recorded.
- **They look back on their day.** From 2 January 2027, on the way home, each resident thinks about the evening, and what
  they make of it changes what they do next. After a quarrel one means to say sorry first, and another is sure the friend
  was wrong, until some days later they see it the other way. They look for a friend they have missed, give up a trade after
  bad days, or stop chasing the next level. Whoever walks close by sees the thought; in a talk a player can ask "What is on
  your mind?" and "Have you changed your mind lately?". Same shared rules as the rest of their lives: no server, no model.
- **They know something of themselves.** "Do you know yourself?" is answered by holding what people call them against what
  they really did in their last days ("People call me calm. But I argued 5 times."). Each morning a resident guesses whom
  it will spend the evening with. It can be wrong, and it knows how often it is right. They say plainly what they are made
  of, and that they do not know whether being them feels like anything. Counted from their lives (`self` in `life.js`).
- **The residents play.** Instead of nameless bots, three AI residents who are awake sit down at the Ludo table with the
  player, and at the Carroms table one of three residents (a learner, a good player, a master) is the opponent. The moves
  come from each game's own computer player, so the rules hold for everyone; a resident's trait decides which legal move
  they prefer in Ludo, and what they say. They remember the games in the player's own browser and talk about them later.
  A resident can also be asked to play, in a talk. A player's table is their own: other players do not see these games.
  (`svarga/residents/play.js`; the engine takes `company` in `LUDO_TABLE.start` and `rival` in `CARROMS_TABLE.start`.)
- **Nandana and Naraka.** A garden quarter in Sunward with 21 plots (button Nandana, top left), and below its old well a dark place to lead trapped
  souls out of, alone or with up to three friends. Alone needs no sign-in. Svarga's own walking, views and avatars go on working below. Code in
  `svarga/nandana/` (`build.mjs` makes `quarter.js`, `login/build.py` puts it in the page), program in `programs/nandana`. Shown only where the network has
  that program (`nandanaProgram` in the config; Devnet has it by default).
- **The city passport.** Places visited, City Post deliveries and flying companions are kept with the player's account
  (`programs/city`, `SetPassport`, in the spare bytes of their character's record), so they follow the player to any
  device. What was earned before signing in is added on sign-in.
- **Points.** One balance for the city and the games: 25 to begin with, 5 for each new place, 20 for each delivery and
  30 for each online win at Ludo Freeflow or Carroms, less what companions cost. The balance is worked out, never stored.
  Wins are read from the games' own leaderboards, by the page and by the program when a companion is bought. Places and
  deliveries are counted by the program one at a time, by its own clock (10 seconds for a place, 20 for a delivery), so
  a page can't claim many at once. No program can see that somebody really walked there, so the leaderboard leaves
  them out. Points have no money value and can't be bought, sold or sent.
- **Festivals.** Each festival shows in Solstice Plaza by itself on its days. A player can turn them off in the Menu.
- **Other players.** Signed-in players see each other walk (as Svarga's own avatars, with their names) and can talk.
  Positions and chat lines live in room 1 and chat 1 of SmaranWorld's program (`programs/city`) on MagicBlock's public
  rollup, written with each player's own Smaran key at no cost. SmaranWorld uses room 0, so the two worlds stay apart.
  A name shows only once the Smaran registry confirms it belongs to the key that wrote it; anything else shows as
  "Visitor". Inside a building or another place with its own scene, a player leaves the room and comes back on
  return, so nobody shows in the wrong spot. Cacao Moonworks is part of the city, so players see each other there.

## How the page is made

`svarga/index.html` is made from a Svarga export (one self-contained HTML file) in two steps:

```
python3 svarga/patch.py <Svarga.html>
python3 login/build.py
```

The bundle is minified and each export renames things, so `patch.py` finds the names it needs from the code around
them (each pattern must match once). The export used is named by its sha256 in a comment at the top of `index.html`.

`patch.py` keeps Svarga's graphics and code and changes only what Smaran replaces: the residences panel
(`residences.js` in place of the offline gift ledger), the villa editor (keeper only, no HTML download), the billboards (Smaran's ads, no local ad studio), the page no
longer keeping a copy of itself for gift downloads, a few lines of help text, and a small API for `svarga-smaran.js`.
Every change must match exactly once, so a different export stops the script rather than being half changed.
The lobbies (29 Dec 2026) were made directly in `svarga/index.html`, not in an export: the functions from `lobbyPalette` to
`lobbyDirectory`, their styles, and small changes in seven others. A new export has to bring them along.

`login/build.py` then inlines `smaran.js`, `relics.js`, `ads.js`, `svarga-smaran.js` and `residents/`, so the page loads nothing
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

## The Carroms table

In Solstice Plaza, beside the Ludo table. People at the online tables of `carrom/` sit on its stools as their own avatars,
and the coins lie as they lie in the match (read from the rollup). Sitting down opens the game over the city. It is there
only where the network has the Carrom program (`carromProgram` in the config; Devnet has it by default).

## Tests

```
npm install jsdom   # anywhere
NODE_PATH=<that>/node_modules node svarga/tests/svarga-jsdom.js
NODE_PATH=<that>/node_modules node svarga/tests/svarga-bundle-jsdom.js
node svarga/tests/residents-life.js   # the residents' lives; needs nothing
node svarga/tests/desk.js             # the receptionist's answers; needs nothing
```

`svarga-bundle-jsdom.js` runs the real Svarga bundle with stand-ins for WebGL 2 and the 2D canvas that draw nothing,
so it checks the city is built and the integration works, but not how anything looks. Neither test reaches the
network: the rollup, the relic records and sign-in are faked.

## Limits

- 42 signed-in players are shown to each other at once (the room's size), across all of Svarga.
- Chat keeps the last 24 lines. A line is up to 80 characters.
- 288 homes, for the first 288 relic earners. Players after that keep no home here until Svarga grows.
- Shared villa layouts need the SmaranWorld program upgrade (instruction 9) and the 12 villa accounts
  (`node launch/setup.js <network.json> <operator key> --svarga`). Until then, a layout stays in the browser that
  saved it, and the page says so.
- A layout holds up to 180 pieces from the 67 in Svarga's catalog. The page keeps the catalog in a fixed order
  (`PIECES` in `svarga-smaran.js`): a new export's new pieces go at the end of that list.
- Not on the mainnet page set yet (`launch/site.js` does not build this page).
