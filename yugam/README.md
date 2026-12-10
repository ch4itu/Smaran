# Yugam

Yugam (Sanskrit yuga, an age).

A medieval real-time strategy game for phone and desktop. Build a realm through four eras, gather and trade, raise land and naval armies, and take the land. 2 to 6 factions, 7 houses, 6 maps, 4 game modes. It is one HTML file that opens straight from disk, no server needed.

- **Single player**: you and AI houses, in your browser, as the game always was. No sign-in.
- **Online rooms** (sign in with Smaran): 2 to 6 players, with AI in any seat nobody takes. **Nobody hosts the match.** Every player's browser plays the same battle, and MagicBlock's rollup keeps everyone's orders in step.

Nobody needs SOL, a wallet or a seed phrase.

The public page (`index.html`) is the plain version for people new to all this: online play is only the MagicBlock rooms, called Online Rooms, with a plain username and password sign-in and no blockchain, Smaran, Solana or rollup wording. Under the play buttons it links to the other games (one account works in all of them) and to Smaran. `node build.mjs --full --out FILE` builds the full copy instead: Blockchain Rooms with the Smaran and MagicBlock wording, plus **Direct rooms**, the game's own browser-to-browser rooms (PeerJS, no sign-in, the host keeps the tab open).

The game comes from [its own repository](https://github.com/ch4itu/SovereignVale) (MIT).

## How an online match works

Yantram runs its whole match inside a rollup program. Yugam cannot: a match can have up to 1,800 units, and the game's engine and AI are about 470 KB of code, far more than one rollup transaction can run. So Yugam uses the other classic way for strategy games, **lockstep**:

1. Every browser builds the same world from the room's settings and seed.
2. Time is cut into turns of 100 ms. Every order a player gives goes to the room on the rollup, which stamps it with the turn it takes effect in: two turns after it arrives.
3. Each browser plays a turn only when the room says no more orders can land in it, with exactly the orders stamped for it, in the room's order.
4. Same start, same orders, same order: every screen shows the same battle.

The room is the shared clock and the one list of orders everyone agrees on. Nobody's browser is in charge, and nobody waits for anybody: a slow phone runs a little behind and catches up.

For this to work the game had to give exactly the same result on every browser:

- **Randomness**: everything that changes the match draws from one seeded generator kept in the world (`simRandom`). `Math.random` is left only for looks and sounds.
- **Maths**: `Math.sin`, `cos`, `atan2`, `exp` and `hypot` may differ in the last bit between Chrome, Safari and Firefox. The simulation uses its own versions built from `+ - * /` and `Math.sqrt` (`src/detMath.ts`), within one unit in the last place of the built-in ones.
- **The local player**: the game used to decide some things by "is this me?": the formation for group moves, AI allies answering a flare, picking a hidden enemy under a tap. In a shared match those now depend only on the player who gave the order.
- **Orders only**: in a shared match nothing on the screen changes the world directly. Even a rally point goes as an order.

Every 5 seconds each browser posts a checksum of its match to the room. If two players' checksums ever differ, both see a message.

## What runs on chain

| Part | What it is |
|---|---|
| Program | `5QetSvLHHftkE25LGAe1K8YHcV35bnzsjVUC2EUH8wQW` on Solana Devnet (source: `programs/yugam`) |
| Rollup | MagicBlock devnet rollup `devnet-as.magicblock.app` |
| Rooms | 8 accounts of 9,296 bytes, PDA `["yg-realm", i]`, delegated to the rollup |

A room holds:

- **The lobby**: six seats (each a Smaran player with a session key, their house, banner colour, team and ready mark), the seat table the host set (which seats exist, and the AI's house and difficulty for an empty one), the match settings and a title.
- **The clock**: the turn number, counted from the rollup's own slots (10 ms each). A MagicBlock crank (made by Hydra, MagicBlock's crank program) sends Tick every 100 ms; if it ever stops, any player's page sends Tick itself. The realm pays the crank's rent (about 8,000 lamports a match) from a reserve that `setup-realms.js` puts in it.
- **The order log**: the last 64 records of 112 bytes. An order is the game's own command in compact bytes (a move of 300 units is 609 bytes, most orders are under 15).
- **Checksums**: each seat's latest checksum and turn, which are also its sign of life.
- **Reports**: each seat's report of how the match ended, and whether the result has been confirmed.

**Opening and joining.** "Raise Banner" opens a free room with the player's Smaran key; "Join" takes an empty seat with it. Either way the page makes a session key for the match, and that key signs every order.

**Lobby settings.** The host changes the map, mode, seats and rules; the change goes to the rollup as Configure and clears everyone's ready mark. A change that would remove a seated player's seat is refused.

**Starting.** When everyone seated is ready, the host starts. The room sets the seed and a 3 second countdown; orders given in the countdown wait for the first turn.

**Leaving.** A player who leaves, or goes silent for a minute, hands their house to the AI from a stamped turn, the same turn on every screen. When nobody is left, the room is free again.

**Results.** When the match is decided (one side left standing, or a time limit, crownstone or monument victory), each screen still in it reports the turn, the match checksum at that moment, and the winning seats. When two reports agree, the room writes every seated player's result to their [Smaran profile](../profile/README.md): played, won, 3 points for a win, and the house they led. A match with one player and AI houses counts as solo, with no points. Each player gets a profile, free, when they first enter a room. The lobby has a **Leaderboard** of points from online matches.

**Not on chain:** single player (and Direct rooms in the full copy) run in the browser as before. The battle itself is played in each browser. Looks stay in the page: camera, selection, fog drawing, sounds and music.

## Limits

- **Order delay.** An order takes effect 2 turns (200 ms) after the room gets it, plus the trip to the rollup and back. From our test machine, whose proxy adds about a second to every call, an order reached the room in about 1.1 s. On a normal connection expect a few hundred milliseconds.
- **Data.** A page follows only the first 1,104 bytes of its room (clock, seats, settings), about ten times a second: roughly 15 KB a second. New orders are read only when there are some.
- **Order rate.** One player can add 8 records (about 900 bytes of orders) per 100 ms turn. The log keeps 64 records, so a page that loses touch with the rollup for several seconds in a busy match cannot rebuild it and is told to leave.
- **No rejoin.** A player who reloads or closes the page during a match cannot come back to it. Their house goes to the AI.
- **No pause, no speed change** in a shared match: the speed is the room's setting.
- **Same version.** A room records its host's build. A player with a different version of the page is asked to reload, because two versions of the simulation would play two different matches.
- **8 rooms** at a time on this network.
- **Results need two screens.** A win counts when two players' screens report it. In a free-for-all, a player knocked out while two or more sides still fight cannot know who wins, so if fewer than two screens are left at the decisive moment, the match is not counted. Matches with cheats allowed never count.
- **The checksum only warns.** If two screens ever disagree, the players are told, but the match is not repaired. In our long test runs (below) they never disagreed.

## Build and tests

```bash
cd yugam
npm install
node build.mjs                 # the public page: index.html
node build.mjs --full --out F  # the full copy
npm test                       # orders and settings through bytes; a 2 minute determinism run
node tests/run.mjs --long      # determinism: 6 presets and maps, 6 minutes of match time each
```

The art and music are read out of `source/yugam-original.html`, the original published page, at build time.

**Determinism test** (`tests/harness.ts`): two copies of the same match, each with its own copy of the engine, a different local player, and different looks-only randomness, step side by side. Seat 0 is a scripted player giving moves, attacks, training, formations, stances, rally points, flares and trades every 2 seconds; the other seats are hard AI. After every step everything that decides the match is compared. On 7 Dec 2026 the 2v2, 3v3 and 6-player runs (6 minutes of match each, 180 orders, up to 296 units) never differed in a single step.

**Browser test** (`tests/yugam-browser.js`): two players in real browsers, one of them a phone held sideways, play a room on the devnet rollup. It covers sign-in, creating a room, the room in the list, joining by code, ready, starting, both pages building the same world, orders from both players reaching both matches, the crank, matching checksums, a finished match, and page errors. 17 of 17 checks passed on 7 Dec 2026, including a finished match: one player resigns, both screens report the same result, the room confirms it, and both profiles count it once (the winner 1 win and 3 points, the loser 1 played). Leaving mid-match (the AI takes the house over) passed in an earlier run the same day and is unchanged. After the crank moved to Hydra the test passed 17 of 17 again on 10 Dec 2026 (the clock ran 40 turns in 4 s, the 100 ms pace).

**Program tests** (`programs/yugam/src/tests.rs`, `cargo test -p yugam_realms`): the room's rules, the account layout, stamping and sealing turns, the rate limit, the log wrapping, leaving and going silent, and results (two matching reports confirm once, disagreeing ones confirm nothing, solo, a player who left).

`setup-realms.js` creates the 8 rooms, each with a small reserve for its crank's rent, and delegates them to the rollup (run once per network by the operator after deploying the program).
