# Carroms

Two players, nine coins each, one queen. Against the computer (three levels), two players on one phone, a daily
puzzle, and online with a Smaran username and password.

- `src/sim.js`: physics and rules in whole numbers, the twin of `programs/carrom/src/physics.rs`.
- `src/art.js`: boards, coins, strikers and the room, all painted by code. `src/sound.js`: every sound, made by code.
- `src/game.js`: the strokes, the aiming guide, the computer player, local games and what can be won.
- `src/games.js`: the points game (black 10, white 20, queen 50, first to 160) and a game without the queen. Only in the page:
  against the computer and for two on one phone. Online and the daily puzzle are always classic.
- Four players in pairs on one phone, any seat taken by the computer: in `src/game.js`. The coins are turned a quarter when
  the turn passes, so every stroke is from the bottom line and `sim.js` needs no side lines.
- `src/online.js`: tables on MagicBlock's public rollup, sign-in, leaderboard, rematch.
- `node carrom/build.mjs` writes `carrom/index.html`, one self-contained page. Edit `src/`, never the built page.

## Online: who decides a stroke

The page sends only where the striker stands, its direction and its speed. The program runs all 20 discs until they
stop, applies the rules and keeps the board. The page runs the same whole-number code, so the stroke shows at once and
the program's answer replaces it. There is no randomness and no server. There are no stakes and no money.

What it does not prevent: a player can use a program to choose their aim. Strikers won against the computer are kept in
the browser, not on Solana. The online win count is on the leaderboard, on the rollup and saved to Solana.

## Sizes

A 74 cm playing square with 47 cm lines, as on a real board. Coins (3.5 cm), striker (4.54 cm) and pockets (4.9 cm) are
all a tenth larger than real, so they keep their proportions to each other and are easy to see on a phone. Strokes may go
in any direction. Tables made for the earlier size (`CARROM03`) are cleared once by `Renew`,
which the page asks for by itself after the program is updated. Until then the page says the online tables open soon.

## Seeing the other player

Each page tells the table where its striker is and how it aims (instruction `Aim`, at most five times a second), and every
four seconds that it is open. The other page draws it, and says when nobody has been heard for 11 seconds. The rules never
use it. After 45 seconds either page may pass the turn, so a locked phone cannot stop a match. Three missed
turns in a row lose the board. One missed turn is enough when that player's page is closed: it counts as leaving, and the
other player wins. When both pages have been silent for 90 seconds, the match is dropped without a winner and
anyone may take the table.

## Four players online

Tables 9 to 12 have four chairs. Partners sit opposite and share a colour; the turn goes round to the right. The game begins
when all four chairs are taken, and until then a player can move to another chair. The table keeps the coins as the player
on turn sees them, so the program turns the board a quarter when the turn passes, exactly as the page does for four people
on one phone. If a player leaves, or misses three turns, their partner plays both turns. A team with nobody left loses.
`programs/carrom/check/four.mjs` plays whole matches through the program and `src/sim.js`. `TABLES=8-11 node
programs/carrom/setup.js <network.json> <key>` makes these tables on a network that has the others already.

## In Svarga

`svarga/` has a carrom table in Solstice Plaza. It opens this page over the city as `?in=svarga` and calls
`CARROMS_TABLE.start(player, what)` in `src/online.js`, so the player is signed in already.

## Strikers, boards and coins

They are won, never bought, and kept in the browser. A striker has force (the top speed of a stroke) and aim (how far the
guide shows the coin going). They count against the computer and for two players on one phone. In online matches and the
daily puzzle every striker is the same. The guide has four settings: off, line, coin direction (first hit and which way the coin and the
striker part) and every bounce (every path, until all stop). All four work in online matches too, for
everybody alike: a page could be changed to show them anyway.

## Checks

```
cd programs/carrom && cargo build-bpf      # needs sbpf-linker 0.3.0 (0.2.8 refuses opt-level "s")
node programs/carrom/check/twin.mjs programs/target/bpfel-unknown-none/release/libcarrom.so 40   # needs litesvm@1, @solana/web3.js@1
node carrom/build.mjs --check
```

`twin.mjs` plays whole games through the built program and `sim.js` and compares the board after every stroke. Run it
after any change to either: they must stay equal to the last bit.

## Opening the online tables

Carrom is on Devnet for testing. `launch/site.js` leaves it out of the mainnet site while `CARROM` is `none` in
`launch/mainnet.json`. Put it there only after the Devnet game has been played and approved on real phones.

1. Build (`cargo build-bpf`, with `--features mainnet` for mainnet) and deploy `libcarrom.so`.
2. Put the program address in `launch/<network>.json` as `CARROM` (for Devnet also in `src/online.js`, then build).
3. `node programs/carrom/setup.js launch/<network>.json <any funded keypair.json>` makes the 8 tables and the
   leaderboard and delegates them. `--dry-run` prints the cost.
4. For mainnet, rebuild the site with `launch/site.js`.
