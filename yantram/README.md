# Yantram

Yantram (Sanskrit yantra, machine).

A 3D mech battle game. Your mech walks or transforms into a hovercraft. You capture outposts and turrets, send squads of hovertanks, gunships and dreadnoughts down the lanes, and break the enemy core. It is one HTML file that opens straight from disk, no server needed.

- **Single player** (no sign-in): you against the AI, in your browser, as the game always was.
- **Blockchain rooms** (sign in with Smaran): 2 to 4 pilots. **The whole match runs on MagicBlock's rollup.** Nobody hosts it, and every page is just a window on the arena.

Nobody needs SOL, a wallet or a seed phrase.

The public page (`index.html`) is the plain version for people new to all this: online play is only the MagicBlock rooms, called Online Rooms, with a plain username and password sign-in and no blockchain, Smaran, Solana or rollup wording. Under the play buttons it links to the other games (one account works in all of them) and to Smaran. `python3 build.py --full --out FILE` builds the full copy instead: the original wording, plus **Direct rooms** (no sign-in), the game's own browser-to-browser mode with copy-paste invites that works on a LAN or offline.

**Wastelands** (Play, then Wastelands) is a second solo game in the same page: 18 maps, more mechs and weapons, and Hangar points kept in this browser (`yt-wastes-v2` in local storage, per pilot). It runs in the page itself, with no frame and no second page, and nothing in it is on chain: its mechs and weapons are not armory items, so `programs/armory` and `programs/yantram` are unchanged.

A room is for the 2 to 4 players who come: **Play online** lists the rooms with a pilot in them. In a room, **Empty seats** sets who plays the bases nobody has taken: players only (the default), or bots. With players only, the empty bases sit the match out (no mech, no core, their turrets and outposts neutral) and the arena starts once pilots are on two sides.

## What runs on chain

Everything in a Blockchain room match runs in the arena program on the rollup. The page only draws the arena account and sends your controls.

- **Mechs:** walker and hover modes, throttle, turn, strafe, jinks, nitro and jumps. Heat, armour, shields and respawns.
- **Weapons:** gatling, plasma and concussion guns; missiles, rockets and mortar.
- **Specials:**
  - the sweeping laser
  - mines
  - the strike drone, which orbits you for 18 seconds and shoots the nearest enemy
- **Squads:** tanks, gunships and dreadnoughts follow their lanes, pick targets and can breach a core.
- **The map:**
  - Turrets and outposts can be captured, upgraded (plasma, flak) and destroyed.
  - Crates can be picked up.
  - Roadblocks can be destroyed.
  - Barrels, ammo pallets and sub-silos explode when shot and come back 35 seconds later.
- **Arena hazards:** hold a pad for 0.8 s or shoot its switch to set one off for your side.
  - Thermal vents burn enemies in the pit.
  - The spillway pushes enemies back and hurts them.
  - Floodgate bollards stop hovertanks.
  - A radar jammer halves enemy turret fire and AI sight.
- **Economy:** points from income, crates and bounties, spent on squads and upgrades.
- **The AI:** fills empty seats and takes over a mech whose pilot leaves. The room's AI level (1 to 10) sets its speed, fire rate, aim and how often it sends squads, on the game's own curve.
- **Modes:**
  - 1v1 Sector Assault.
  - 4-base Open Sector War: a breached base is out, and the last core standing wins.
  - 2-player Co-op: blue and a wingman against red.
- **The result screen:** points, squads deployed and destroyed, turrets, outposts, shots, hits and damage, all from the arena's own tallies.
- **Results on Smaran profiles:** when a core falls, the program sends each pilot's result to their [Smaran Profile](../profile/README.md). It decides the result from the arena itself, so no page has to vouch for it. A win gives 3 points when there were pilots on two sides or more. A match against the computer only (one pilot with AI fill, or co-op) counts as "vs computer", with no points. Leaving mid-match counts as a loss, even if the AI that took the mech goes on to win. Each match counts once per pilot. Signing in makes the pilot's profile if there is none.

**Not on chain:** single player (and Direct rooms in the full copy) run in the browser as before. Looks stay in the page: time of day, weather, camera, sounds and music.

**In a Blockchain room match** a row at the top shows every mech in play: the pilot's name, or BOT when the arena's AI flies it (an empty seat, or a pilot who left), and whether it is fighting (armour left), down (seconds to respawn) or out (its core has fallen). A locked target and the name over a mech say BOT the same way.

## How a Blockchain room works

| Part | What it is |
|---|---|
| Program | `5wQGCu7UtwjZGXBCwyCMHQAuJND4FPcoK92uRqBKQx5k` on Solana Devnet (source: `programs/yantram`) |
| Rollup | MagicBlock devnet rollup `devnet-as.magicblock.app` |
| Arenas | 8 accounts of 8,552 bytes, PDA `["yt-arena2", i]`, delegated to the rollup |

**Opening and joining.** "Create" opens a free arena with the player's Smaran key. "Join" takes a free base with the player's Smaran key. Either way the page makes a session key for the match, and that key signs every control.

**Lobby settings.** The creator can change mode, map, AI level and AI fill in the lobby. The change goes to the rollup as Configure and clears everyone's ready mark. A change that would leave a seated pilot without a base is refused.

**Starting.** The countdown starts when everyone seated is ready.

**The clock.**
- At the countdown, the page asks MagicBlock to run the arena's Tick every 50 ms. This is a crank made by MagicBlock's crank program (Hydra, the older ScheduleTask route is deprecated). Hydra needs nobody to run a server: MagicBlock's public cranker sends Tick. The arena pays the crank's rent (about 8,000 lamports a match) from a reserve that `setup-arenas.js` puts in it (the rollup will not let an arena fall below its rent floor).
- Every pilot's controls also move the clock on, so the match keeps time in a busy fight.
- If ticks stop arriving for 0.4 s, any pilot's page sends Tick itself.

**Time on chain.** The arena counts time from the rollup's slots (10 ms each), not from how often it is ticked. A missed tick is caught up, up to 200 ms at once.

**Controls.**
- The game's own input message is packed into 20 bytes.
- It is sent when it changes, at most one every 50 ms, plus one every 2.5 s to say the pilot is still there.
- A seat with no word for a minute can be taken over.

**What you see.**
- The page follows the arena over the rollup's websocket, about 20 updates a second, and reads it directly if updates pause.
- It turns each update into the snapshot the game's guest code already knew how to draw.

**Leaving.** A pilot who leaves hands the mech to the AI. When nobody is left, the match ends and the arena is free again.

## Limits we measured (Devnet, 3 Dec 2026)

These numbers come from a script that talks straight to the rollup, not from a browser:

- **Four pilots sending 58 controls a second in total, for 25 s:**
  - All controls went through.
  - Ticks ran at 19.5 a second.
  - The match clock kept 98% of real time.
  - A watcher got about 68 updates a second.
  - From sending a control to seeing it on chain took 34 ms (median) and 71 ms (90th percentile), measured from our test machine.
- **Two pilots and two AI for 150 s:** squads built up and the AI won.
  - The busiest single control used 234,439 compute units.
  - Ticks averaged 18.7 a second.

**What we hit on the way:**
- With the default 200,000 compute units, a busy moment ran out of compute and the arena froze. Every arena transaction now asks for 1.4 million, which is free on the rollup.
- Before controls also moved the clock, a flood of controls starved the crank.

**In a browser here:** our test machine draws 3D in software at about 5 frames a second. Since controls are read once per frame, key-to-screen times in our browser test (1.4 to 4.3 s) say more about that machine than about the rollup. On a normal computer or phone it should be far quicker, but we have not measured that yet.

**Capacity:** 8 arenas, so up to 32 pilots at once.

## Files

- `source/yantram-hybrid.html`: the game as supplied.
- `build.py`: makes `index.html` from it. It:
  - exposes the game's network object, data and lobby settings;
  - lets a blue pilot be a guest;
  - lets the arena creator change settings;
  - silences the hover turbine drone;
  - embeds the game's three music tracks;
  - inlines Smaran sign-in and `onchain.js`;
  - puts Wastelands (`wastelands/`) in the page and renames the game's names for the host it was first made for; the build stops if the public page names Playground or Google anywhere;
  - by default makes the plain public page (Online Rooms only, plain wording, links to the other games); `--full` keeps Direct rooms and the original wording.
- `menu.js`: the start menu, the online screens and the match controls, laid out for phones. One big PLAY: the first time it walks through three one-tap steps (battle, map, difficulty), after that it starts at once with the last choices (shown under it with Change); weapons (each shown as a turning blocky 3D model, drawn with CSS), difficulty level, time and weather are in Settings; the map step shows a short turning preview of each map (`data/map-previews.json`, animated WebP filmed from the game). The game's own menu stays in the page, hidden, and these screens press its buttons. The online lobby is tagged and resized (sign in first, one big Create a room, join with a code, the room list; in a room the Start or Ready button is pinned to the bottom). In a match the right-hand buttons sit in one arc under the thumb: the most used in the corner (FIRE, or MISSILES when auto-fire is on), MISSILES beside it, SPECIAL on the diagonal and TRANSFORM above. The pause menu puts its settings first, then Try again and Quit, with Resume pinned at the bottom; the game's leftover navy backgrounds become warm charcoal.
- `wastelands/`: Yantram Wastelands, inlined by `build.py` before `menu.js`.
  - `wastelands.js` and `wastelands.css`: the game, made by `prepare.py` from the Wastelands build (one HTML page). Rebuild Wastelands, then run `python3 yantram/wastelands/prepare.py <that page>` and `python3 yantram/build.py`. The game's own source (React and three.js, with Rapier physics) is not in this repository yet: `wastelands.js` is the built bundle, like `armory/armory.js`.
  - `prepare.py`: cuts out the stand-in online SDK the build came with (fake players and leaderboard, pictures from another site), makes the SDK hook report "unavailable, ready" as Classic does, stops the game mounting itself on load, sends win and quit to the page directly, and renames the build's names for its old host and its old mode names (Sector Siege, Deploy Points) to Yantram's. Every change must match exactly once.
  - `mount.js`: `YT_WASTES.start(match, onEvent)` and `YT_WASTES.stop()`. menu.js starts a match with the chosen map, mode, AI level, mech, loadout and squad, pauses the Classic scene behind it, and on "victory" adds a Hangar point; on "exit" it stops the game and goes back to the settings screen. The game's stylesheet and its menu and HUD styling are only on while it is up.
- `tests/wastelands-account-jsdom.js`: the Wastelands account with a stand-in for the armory program: a browser save
  brought in, unlocks spent on the account, gear saved, Classic and Wastelands gear side by side in the Hangar, a match
  start and win reported.
- `tests/wastelands-jsdom.js`: Wastelands without a real browser (jsdom, network off): Play, Wastelands, Start, the match is up in this page with no frame, Quit to Menu takes it away with its styles, no script errors, and nothing in the page names Playground or Google.
- `strip_plain.py`: for the plain page, takes the game's old online code out (about 34 KB): the MQTT, BitTorrent-tracker, Cloudflare Worker and WebRTC transports, the STUN servers, invite-code handling and the Direct rooms screens. Helpers are removed only when nothing else uses them; each step must find exactly what it expects, or the build stops.
  
  Each patch must match exactly once, or the build stops.
- `onchain.js`: the Blockchain rooms backend. It handles sign-in, the arenas behind the game's lobby calls, arena to snapshot, controls to transactions, and the crank and its fallback.
- `music/`: the game's three music tracks (grid_runner, acid_bass, nitro_circuit), embedded in the page by the build. The game menu's Music button picks one; only the chosen track is decoded, so a phone holds one at a time.
- `options.js`: the music picker, each arena's light and colours, the captions under the round buttons, and the crosshair for the cockpit view (the fourth camera view on Y or the CAM button). When a wall blocks the chase camera it rises over the wall instead of pulling in close.
- `armory/`: the six mechs and the Hangar. `mech.tsx` draws a mech in the game's own 3D scene; the body and its sculpted parts (`parts.ts`) come from the mech asset pack, repainted: each chassis keeps its own paint on every team, and the team colour goes on the shoulders, stripes and lights. `chassis.ts` holds each chassis' paint and traits (max armor, walk and hover speed, gun cooling, special and nitro recharge; the same numbers as `programs/yantram`, `sim::TRAITS`). `index.tsx` swaps the game's mech for these (`build.py` points the game's five mech calls at it), keeps what the pilot owns and has picked, and runs the Hangar's turntable (drag to turn the mech all the way round). `build.mjs` bundles it into `armory.js` against the game's own React, renderer and three.js (`node yantram/armory/build.mjs`, then `python3 yantram/build.py`).
- `armory/weapons.ts`: the won weapons in solo play (scattergun, flamethrower, tesla, EMP nova; the railgun is a plain shot). Online the Yantram program fires them (`fire_primary`, `emp`), with the same numbers. The computer's mechs keep to the standard weapons.
- The Hangar (start screen): pick a mech or a won weapon, see what it does, claim won items. Mechs other than Vanguard, the four won guns and the EMP nova are won in `programs/armory`: 4 win points per item, a win against pilots 2 points, against the computer in an online room 1. In solo play the traits come from patches in `build.py` on the game's own player numbers; online, the Yantram program applies them. AI mechs are Vanguards.
- `setup-arenas.js`: creates and delegates the 8 arenas, each with a small reserve for its crank's rent (operator only, about 0.23 SOL on Devnet).
- `data/`: the game's maps and tables; `gencover.py`, which writes `cover.json`, 44 new pieces of solid cover for each map in its own setting (buildings and low walls, the same in all four quarters, clear of lanes, roads, turrets, crates, hazards and spawns); and `genmaps.py`, which writes `programs/yantram/src/maps.rs` from both. The page adds the same cover to its maps, so a wall blocks shots on screen and on chain alike. Each map also has its own squad roads (a street grid on Ironworks, the game's own on Canals, taxiways on Spaceport, winding trails on Canyon) for all four corners: the third corner's are routed around everything on the map, crossing water only on bridges, and the fourth drives them through the centre. Beyond the walls, `options.js` builds each map's skyline (factories, refinery and cooling towers; canal houses, lighthouse, cranes and ships; control tower, launch pad and hangars; mesas, hoodoos, an arch and an old mine) and the stone banks of the canals.
- `tests/yantram-browser.js`: two signed-in players in real browsers, from `file://`. It covers:
  - creating a room and changing its settings;
  - loadouts, joining and getting ready;
  - the crank;
  - driving, firing and the strike drone;
  - a pilot leaving and the AI taking over;
  - finishing the match and the result screen;
  - the result reaching both profiles once (the pilot who left takes a loss);
  - a co-op room;
  - that players spend 0 SOL.
- `tests/hangar-goals-browser.js`: each locked item says how far it is ("3 to go", "3 more wins to Titan"), affordable ones say Ready, and one item can be pinned as the goal, shown at the top of the Hangar and under Hangar on the start menu, kept over a reload. Classic while signed out shows no count.
- `tests/hangar-steady-browser.js`: the Hangar does not move when you change tab or pick. For every tab and pick (24 states) on a phone, a small phone and a landscape phone, the tabs, the list, the turntable, the main button and the whole side panel stay where they are.
- `tests/leave-room-browser.js`: phone-size (390x844, touch) check of the start menu. A player in a room sees Back to my room and a Leave room button (Play online is hidden). The first tap arms Leave room ("Tap again to leave") and it disarms by itself. A second tap leaves on chain and returns to the Play menu. Also checks button heights are at least 44 px and there are no page errors. Set `LV_NAME` and `LV_PASS` to reuse a player; `LV_SAVE=<file>` saves a new one.
- `tests/won-item-online.js`: earning items for real on devnet: four online wins (a script drives the mech to the red core, deciding from what the page sees), claiming Titan and the Tesla gun, and a match with both, which the Yantram program accepts.
- `tests/armory-browser.js`: claiming won items (against a test copy of `programs/armory` that gives free points) and the Yantram program refusing a mech the pilot has not won, on devnet.
- `programs/yantram`: the arena program. Its host tests cover:
  - AI matches on every map and mode;
  - co-op, the drone, roadblocks, barrels and hazards;
  - lobby settings and the AI level;
  - four pilots firing;
  - the match ending when everyone leaves;
  - results for profiles: winner, loser, vs computer, four-base war, leaving as a loss, never counted twice;
  - chassis traits (armor, speed, cooling), the railgun, scattergun, flamethrower, tesla arcs and EMP nova, and which won items a loadout needs;
  - a pilot walking to the red core and taking it from a view 2 s late (the rules the online test's script follows).

## Credits

The game, its 3D look, its sounds and its three music tracks came with the game as supplied for this build (the tracks from the music library of the tool it was made with). The six mech models came in a mech asset pack supplied for this game; their paint, traits and the Hangar are new. The arena program, `onchain.js`, `options.js` and the build patches are new.
