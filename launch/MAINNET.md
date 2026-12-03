# Mainnet launch: Smaran login, save fund and Ludo Freeflow

This is the launch checklist. Every step was rehearsed on Devnet on 3 December 2026 with fresh keys and fresh program
addresses, exactly as it will be done on mainnet. Magic Over was rehearsed the same day, after this: see
[Magic Over rehearsal](#magic-over-rehearsal-3-december-2026).

## What the rehearsal showed

- Three programs built for the rehearsal network (`--features rehearsal`) carry only rehearsal addresses. A build for
  mainnet stops with an error until the mainnet addresses are filled in, so nothing can ship with Devnet values.
- Devnet builds are byte-for-byte unchanged by the network setting (registry and Ludo checked).
- `setup.js` created and delegated 4 registry groups, the save fund, 8 Ludo tables and the Ludo leaderboard.
- The rehearsal page set (`launch/pages.js launch/rehearsal.json site-rehearsal`) signed up two new players and played
  a full online match on the rehearsal programs: 31 of 31 checks in `ludo-browser.js` (3 December 2026).
- Two players signed up on the rehearsal registry and played a full online match on the rehearsal Ludo: VRF dice,
  reload, moving to another device, game over, leaderboard rows written, zero SOL for players (`ludo-browser.js`, all
  checks but one: see below).
- The save fund refused an app that is not on this network (error 40) and an account still on the rollup (error 3).
- The refill script reads the same network file (`--network`).

Rehearsal addresses (Devnet, throwaway keys): registry `BdceHNSJ95Vd9TGp9yW3BXZmejDSV2mCnx9ot3rWZENe`, Ludo
`GdM9kyyJXXqxzhKY7kSbfugUKYocK2JbP7aJrZKDoKg2`, save fund `fwQkYDb1LHRvrva9KuLg468pXtL3xanSdZUcAKfQKWo`, operator
`GdL7XVKTnaXTgarFUnDwkDVBp14RkU7J32jxf1MLy2Rh`.

The one check that failed (a capture effect on the first desktop) also fails on the live Devnet site. It expects the
first desktop to still hold the red seat when the capture happens, but the test moves that seat to a second device
first, and the game shows CAPTURE! only to the two players involved. Not a game fault.

## What stays the same on mainnet (checked on 3 December 2026)

| Value | Mainnet | Checked how |
| --- | --- | --- |
| Public rollup validator | `MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57` at `https://as.magicblock.app` | `getIdentity` on the mainnet endpoint |
| Private rollup validator (Magic Over, later) | `MTEWGuqxUpYZGFJQcp8tLN7x5v9BSeoFHYWQQ3n3xzo` at `https://mainnet-tee.magicblock.app` | `getIdentity` |
| VRF queue on the rollup | `5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc` | exists on mainnet, owned by MagicBlock's delegation program |
| Delegation, Magic and VRF programs | same addresses as Devnet | MagicBlock docs |
| Rollup fee vault | `5SRuhQybZ3FqmymaxoipqnieGZ5bNnrQqYwUZSRoCCZQ` (same as Devnet) | derived from the validator; exists on mainnet |
| Genesis hash | `5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d` | `getGenesisHash` on the mainnet RPC |

Check these again on launch day: run `getIdentity` against both endpoints.

## What changes: only these

- **Your operator key** (the mainnet admin key in your locked keys file). Only its public address goes into the build.
- **One program address each** for the registry, Ludo and the save fund (from the mainnet program keys in the same file).
- **Program format:** sBPF v3 (already the repo's default). Devnet refuses older formats since early December; mainnet
  is expected to follow.

## Cost on mainnet (measured rent, 3 December 2026)

| Item | SOL |
| --- | --- |
| Registry program (27,928 bytes) | about 0.143 |
| Ludo program (45,840 bytes) | about 0.234 |
| Save fund program (12,584 bytes) | about 0.065 |
| Registry first step: 4 groups, 140 places (0.052 rent + 0.025 save reserve each) | about 0.31 |
| Registry second step, optional: 8 more groups, 420 places in all | about 0.62 |
| Ludo: 8 tables (0.0033 each) and the leaderboard (0.046) | about 0.07 |
| MagicBlock delegation deposits, 13 accounts at about 0.003 | about 0.04 |
| A start for the save fund | 0.1 to 0.2 |
| **Total, 140 places** | **about 1.0 to 1.1** |
| **Total, 420 places** | **about 1.6 to 1.7** |

Plus a little for fees. Deploying needs about twice a program's rent for a moment (the upload buffer); the buffer's SOL
comes back when the deploy finishes. Rent is set by the network and can change: `setup.js --dry-run` reads today's.

## Before launch day (yours)

1. Your bank's conduct rules and your CA, as discussed.
2. A wallet holding the SOL above, on a computer you control. The operator key never leaves it.
3. A mainnet RPC. The public `api.mainnet-beta.solana.com` limits requests hard; a free plan from a provider is enough
   to start. Its URL goes in `baseUrl` below.

## Launch day

All commands run on your computer, from the repository folder. Claude can prepare everything up to the signing.

1. **Write `launch/mainnet.json`** with public addresses only (no private keys), like `launch/rehearsal.json`:
   `"network": "mainnet"`, `genesis` as in the table above, `PUBLIC_ROLLUP` and `VRF_QUEUE_PUBLIC` as in the table,
   `ADMIN` = your operator address, `REGISTRY`, `LUDO`, `SAVE_FUND` = the three program addresses, `PLAY`, `STREAKS`,
   `BOARD`, `ETERNAL`, `GAME`, `PRIVATE_ROLLUP` = `"none"` (Magic Over comes later), `baseUrl` = your mainnet RPC, `erUrl` = `https://as.magicblock.app`, `siteUrl` = the
   https address the mainnet pages will be served from, ending in `/`.
2. **Generate the network file:** `python3 launch/netgen.py launch/mainnet.json mainnet`
3. **Build** in `programs/registry`, `programs/ludo` and `programs/save-fund`: `cargo build-bpf --features mainnet`
   (toolchain: the pinned Rust nightly and `sbpf-linker 0.2.8`). Check each build is sBPF v3:
   `readelf -h <file>.so | grep Flags` shows `0x3`.
4. **Deploy** each with Solana CLI 4.3 or later:
   `solana program deploy <file>.so --program-id <program key>.json -k <operator>.json --upgrade-authority <operator>.json -u <rpc>`
5. **Rehearse the setup:** `node launch/setup.js launch/mainnet.json <operator>.json --dry-run` lists every step and
   checks the programs are deployed. Then run it without `--dry-run` (add `--steps 2` for 420 places).
6. **Seed the save fund:** send SOL to the fund address `setup.js` printed, then
   `node programs/save-fund/refill/refill.js --network launch/mainnet.json` reports every reserve.
7. **Pages:** `node launch/pages.js launch/mainnet.json site-mainnet` builds the mainnet page set (home, login, sign-in
   window, Ludo Freeflow) from the Devnet pages: the network's settings at the top of each page, the apps not on
   mainnet left out, the match counter pointed at the mainnet tables and the Devnet wording changed. It checks the
   genesis hash and the rollup live, and stops if any "Devnet" is left on a page. Put the folder's contents at
   `siteUrl`. The Devnet pages stay as they are.
   Note: the genesis hash is part of every Smaran account key, so Devnet accounts do not carry over; the mainnet login
   page says so.
8. **Test before telling anyone:** sign up one player, play one online match, check the leaderboard and the refill report.
9. **Later:** give up the upgrade key once the programs have run well for a while, as the docs promise.

## Magic Over rehearsal (3 December 2026)

Magic Over's three programs were rehearsed on Devnet with fresh program keys and the rehearsal operator, like the rest.

- **Network setting.** The leaderboard and relics programs now take their operator, private rollup and (leaderboard)
  game program from `programs/net`, with `--features rehearsal` and `--features mainnet` like the others. The relics
  program's `operator.bin` is gone: its operator is `ADMIN`. The game program has no network addresses at all, so one
  build serves every network. New keys in the network files: `PRIVATE_ROLLUP` and `GAME`. Devnet builds of all six
  programs are byte-for-byte unchanged.
- **Deployed** (sBPF v3): game `AfQzZWjBWQ1SiVTeAuVWhrQPXHPxQHJUz7mg8XZWFPpz`, leaderboard
  `DSyqN77ih3Nz212nKL25swWvnx3PfmnSfL3qAK3pC9f9`, relics `CpbaW11p3Y2wHFdzdNL6q4swh45LstHvpZyYCxokar9F`. Each on-chain
  copy matches the local build byte for byte. (The live Devnet game, leaderboard and relics programs are older, pre-v3
  builds; this was also the first run of the current code built as v3.)
- **Setup:** `setup.js` now also creates and delegates to the private rollup the 8 match tables (state and private
  ball), sets up each ball's permission and secret, the friend leaderboard, and the relic ledger (registry, 4
  achievement and 4 relic shards), then registers Magic Over and sets and freezes the Devnet odds. Run again, it skips
  what is done. The public Devnet RPC rate-limits a full setup: it needed three runs. A provider RPC avoids this.
- **Pages:** `pages.js` adds Magic Over to a non-mainnet page set when the network file names `GAME`, `BOARD` and
  `PLAY` (plus `teeUrl`). The Magic Over page now derives its tables from `SMARAN_CONFIG.magicOverProgram`; with the
  Devnet program it gives exactly the addresses it had.
- **Played** with `magic-over/tests/magic-over-browser.js` on the rehearsal pages: a guest Bat vs AI match, a friend
  match between two signed-in players (desktop and phone) to a result, the friend leaderboard recording it for both
  and saving it to Solana, and a Boundary Hitter relic: claimed after a four, drawn by VRF and saved to Solana under
  the player's key (checked on chain). No JavaScript errors. The test machine's ping to the private rollup was about
  1 second, so its taps were timed with `MO_LEAD_MS=190`.
- **Refill:** `refill.js --network launch/rehearsal.json` reports the new leaderboard and relic accounts too.
- **Cost on Devnet:** 1.04 SOL in all (Devnet rent is now half of mainnet's). Deploy buffers left by failed attempts
  were closed and their SOL returned.

Estimated mainnet cost for Magic Over, at today's mainnet rent:

| Item | SOL |
| --- | --- |
| Game program (53,096 bytes) | about 0.27 |
| Leaderboard program (29,008 bytes) | about 0.15 |
| Relics program (80,728 bytes) | about 0.41 |
| 8 match tables (state, ball, a small reserve each) | about 0.06 |
| Leaderboard (rent and 25 saves) | about 0.08 |
| Relic ledger: registry and 8 shards (rent and 25 saves each) | about 0.65 |
| MagicBlock delegation deposits, 26 accounts | about 0.08 |
| **Total** | **about 1.7** |

Plus the upload buffer for a moment (up to 0.41, returned). Not covered yet for mainnet: the Magic Over page's Devnet
wording and its relic display of apps that are not on mainnet (`pages.js` stops a mainnet build that includes Magic
Over), and MagicBlock's private rollup pricing on mainnet, which is not published.

## Not covered yet

- Magic Over on mainnet: see above.
- A daily refill run (GitHub Actions or similar) for the save fund.
