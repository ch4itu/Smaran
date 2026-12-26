# Carrom

Two players, nine coins each, one queen. Against the computer (three levels), two players on one phone, a daily
puzzle, and online with a Smaran username and password.

- `src/sim.js`: physics and rules in whole numbers, the twin of `programs/carrom/src/physics.rs`.
- `src/game.js`: the board, sounds, computer player, local games and strikers to win.
- `src/online.js`: tables on MagicBlock's public rollup, sign-in, leaderboard, rematch.
- `node carrom/build.mjs` writes `carrom/index.html`, one self-contained page. Edit `src/`, never the built page.

## Online: who decides a stroke

The page sends only where the striker stands, its direction and its speed. The program runs all 20 discs until they
stop, applies the rules and keeps the board. The page runs the same whole-number code, so the stroke shows at once and
the program's answer replaces it. There is no randomness and no server. There are no stakes and no money.

What it does not prevent: a player can use a program to choose their aim. Strikers won against the computer are kept in
the browser, not on Solana. The online win count is on the leaderboard, on the rollup and saved to Solana.

## Board size

The playing square is 56 cm with full-size coins, so that coins are easy to see on a phone. Strokes may go in any
direction. Tables made for the first, 74 cm board (`CARROM01`) are cleared once by `Renew`, which the page asks for by
itself after the program is updated. Until then the page says the online tables open soon.

## Checks

```
cd programs/carrom && cargo build-bpf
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
