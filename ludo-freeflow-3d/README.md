# Ludo 3D (Ludo Freeflow on a 3D table)

**Play:** [ch4itu.github.io/Smaran/ludo-freeflow-3d](https://ch4itu.github.io/Smaran/ludo-freeflow-3d/)

The same Ludo Freeflow, on a 3D table. Four colours on one board, and no turns: everyone rolls and moves whenever their own die is played. The rules, the online tables, the dice and the leaderboard are the same as the flat [Ludo Freeflow](../ludo-freeflow/README.md). This page only changes how the game looks and feels.

## What you can do

- **Play with bots.** No sign-in. You are red and three bots play the other colours. Fully offline.
- **Play online.** Sign in with Smaran (a name and a password, nothing else). A match is for 2 to 4 people and starts 30 seconds after a second player joins. Every die comes from MagicBlock VRF on the rollup. Players need no SOL, wallet or seed phrase.
- **Leaderboard.** Every finished online match goes on it.
- **Table look.** Choose the board, tokens and dice style.
- **Win a relic.** Winning an online match earns the Freeflow Winner relic, and with it a village in [SmaranWorld](../smaranworld/index.html).

## How it is built

| Part | Where |
|---|---|
| Page | `index.html`, one file that runs from any static host or from disk |
| Source | `app/src/` (React and three.js) |
| Rules and bots | `app/src/freeflow.ts` |
| Online play, VRF dice, leaderboard | `app/src/online.ts`, program in `programs/ludo` (shared with the flat Ludo Freeflow) |
| Relic claim | `app/src/relic.ts` |
| Sign-in and profiles | shared Smaran scripts, filled in by `login/build.py` |

Build: `cd ludo-freeflow-3d/app && node build.mjs`. This writes `../index.html` and then runs `login/build.py` to add sign-in.

## Tests

- `tests/ludo-browser.js`: a game against the bots, then an online match between two signed-in players (desktop and phone) on MagicBlock's devnet rollup. It covers VRF dice, joining by code, a reload mid-match, leaving, and zero SOL on the session keys.
- `tests/relic-browser.js`: two players finish an online match, and the winner claims the Freeflow Winner relic.

Both tests take test players from the environment or make new throwaway ones. They never use a real password.

## Credits

The 3D table, tokens, dice, sounds, music player, Look screen and menus were made with Google's Playground as a game called "Gilded Ludo". The no-turns rules, the online play, the relic and the Smaran sign-in are Ludo Freeflow's own parts. Details: [app/CREDITS.md](app/CREDITS.md).

## Status

It runs on Solana devnet and MagicBlock's devnet rollup only. Devnet can be reset, so lasting records need mainnet, which is not done yet.
