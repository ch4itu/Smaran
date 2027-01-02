# Mainnet launch: Smaran login, save fund and Ludo Freeflow

This is the launch checklist. Every step was rehearsed on Devnet on 3 December 2026 with fresh keys and fresh program
addresses, exactly as it will be done on mainnet. Magic Over is not covered yet: it also uses the private rollup and two
more programs, and comes after this.

## Second rehearsal (8 December 2026)

After password hardening and sign-in in Smaran's own window: the rehearsal Ludo program was upgraded to today's code
(rehearsal build), the rehearsal page set was made with `launch/site.js launch/rehearsal.json rehearsal`, and the Ludo
browser test ran against it: two new players created through the sign-in window on the rehearsal registry, a full
online match, leaderboard, 0 SOL: 31 passed, 0 failed (profiles and one capture check not tested: no profiles on that
network, no capture in that match). `set-authority.js` handed a throwaway Devnet program to another key and read it
back. The three programs are built for mainnet (`--features mainnet`, sBPF v3) with only mainnet addresses inside.

## What the first rehearsal showed

- Three programs built for the rehearsal network (`--features rehearsal`) carry only rehearsal addresses. A build for
  mainnet stops with an error until the mainnet addresses are filled in, so nothing can ship with Devnet values.
- Devnet builds are byte-for-byte unchanged by the network setting (registry and Ludo checked).
- `setup.js` created and delegated 4 registry groups, the save fund, 8 Ludo tables and the Ludo leaderboard.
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

Check these again on launch day: run `getIdentity` against both endpoints.

## What changes: only these

- **Your operator key** (the mainnet admin key in your locked keys file). Only its public address goes into the build.
- **One program address each** for the registry, Ludo and the save fund (from the mainnet program keys in the same file).
- **Program format:** sBPF v3 (already the repo's default). Devnet refuses older formats since early December; mainnet
  is expected to follow.

## Cost on mainnet (measured in the 17 December 2026 devnet rehearsals; mainnet rent is the same)

| Item | SOL |
| --- | --- |
| Programs: registry, Ludo Freeflow, save fund | about 0.245 |
| Program: Market Ludo | about 0.131 |
| Programs: SMARAN PLAY (relics) and SmaranWorld | about 0.331 |
| `setup.js`, Smaran and Ludo: 4 registry groups (140 places), 8 Ludo tables, the leaderboard with its 0.3 save reserve, the home payer | about 0.59 |
| `setup.js --steps 2`: 8 more registry groups, 420 places in all | about 0.44 |
| `setup.js`, Market Ludo: 4 player groups (0.1 save reserve each) and the race board | about 0.56 |
| `setup.js`, SMARAN PLAY: registry and 8 shards (0.025 reserve each), the home payer, odds frozen | about 0.48 |
| `setup.js`, SmaranWorld: 12 accounts (no saves, no reserve) | about 0.17 |
| Ads: program, and an ads account (0.025 save reserve) each for SmaranWorld, Market Ludo and Ludo Freeflow | about 0.17 |
| A start for the save fund | 0.15 |
| **Total, everything, 420 places** | **about 3.3, buy 3.5** |

The extra in "buy" covers fees and the upload buffer: deploying needs about twice a program's rent for a moment, and
that SOL comes back when the deploy finishes. Rent is set by the network and can change: `setup.js --dry-run` reads
today's. On mainnet and its rehearsal, SMARAN PLAY runs on the public rollup next to Market Ludo (not the private
rollup it uses on Devnet), so a claim reads the race result directly and every cost above is known.

## Ads owner (before building for mainnet)

`ADS_AUTHORITY` in `launch/mainnet.json` must be the ads owner's Smaran account on mainnet: sign up there first (the
login page, after the registry is set up), then put that account's address in, run `netgen.py`, and build the ads
program. A build with no owner set does not compile.

## If MagicBlock stops for good

Registry shards are delegated with the registry's home payer (`["sabha-home-payer"]`, topped up by `setup.js`). Then
anyone can ask for a shard back (instruction 7, with the home payer as the ninth account) and, after about an hour with
no answer, bring it home to Solana with every saved name (instruction 8). No key is needed. Proven on devnet on
16 December 2026 with a test copy of the registry and a validator nobody runs.

## Before launch day (yours)

1. Your bank's conduct rules and your CA, as discussed.
2. A wallet holding the SOL above, on a computer you control. The operator key never leaves it.
3. A mainnet RPC. The public `api.mainnet-beta.solana.com` limits requests hard; a free plan from a provider is enough
   to start. Its URL goes in `baseUrl` below.

## Launch day

All commands run on your computer, from the repository folder. Claude can prepare everything up to the signing.

1. **Write `launch/mainnet.json`** with public addresses only (no private keys), like `launch/rehearsal.json`:
   `PUBLIC_ROLLUP` and `VRF_QUEUE_PUBLIC` as in the table above, `ADMIN` = your operator address, `REGISTRY`, `LUDO`,
   `SAVE_FUND` = the three program addresses, `PLAY`, `STREAKS`, `BOARD`, `ETERNAL` = `"none"`, `baseUrl` = your
   mainnet RPC, `erUrl` = `https://as.magicblock.app`.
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
7. **Pages:** `node launch/site.js launch/mainnet.json mainnet mainnet` writes the mainnet page set into `mainnet/`
   (served at `/mainnet/` on GitHub Pages): a short start page, Smaran sign-in (`login/`) and Ludo Freeflow, each with
   the network's settings first in its `<head>` and the Devnet wording changed. The Devnet totals in page headers and
   Smaran profiles are left out (profiles are Devnet only for now). Rebuild it after any change to those pages;
   `--check` says if it is out of date. Commit `mainnet/` only once the programs are deployed and set up.
8. **Test before telling anyone:** sign up one player, play one online match, check the leaderboard and the refill report.
9. **Hand the programs to the owner:** for each of the three programs,
   `node launch/set-authority.js <rpc> <operator>.json <program> <owner wallet>` shows what it will do; add `--yes` to
   hand the upgrade authority over. It reads the result back. After this only the owner's wallet can upgrade them.
10. **Later:** give up the upgrade key altogether once the programs have run well for a while, as the docs promise.

An upgrade that makes a program bigger must first extend it by at least 10,240 bytes (the loader refuses less):
`EXTEND_TO=<new size> node tools/deploy.js ... --upgrade` in the rehearsals. That costs rent on the extra bytes.

## The owner's launch page (January 2027)

For later launches nobody needs a computer with the keys on it. `launch/move-page.js` makes one page that holds the
built programs and, sealed to the owner's Smaran account, the keys of new program addresses. The owner opens it on the
site (`/launch/`), signs in, picks the admin key file and presses one button. The page (`launch/mover.js`) uploads the
programs, switches them on, opens the accounts and hands them to MagicBlock, and reads every result back. It reads
first what is already there, so it can be stopped at any point and started again. The operator key never leaves the
browser. It is taken off the site when the launch is done.

Rehearsed on Devnet on 2 January 2027 with the mainnet city as the first version and fresh addresses: an upgrade that
needs more room, two new programs and 27 accounts, about 0.79 SOL, in 3 to 7 minutes; once from Node, stopped halfway
and started again, and once from the page at phone size with a Smaran sign-in and a sealed key file.

**2 January 2027, done:** the city upgrade, Nandana, Carroms and 27 accounts went to mainnet from the owner's phone; every
program and account was read back and equals what was built. **Next on the page:** points complete. Ludo, Carroms, the
city and the relic program upgraded, and two more leaderboard pages for each game. Done on Devnet with the real devnet
programs the same day (0.228 SOL).

## Not covered yet

- Magic Over (private rollup, its game, leaderboard and relics programs) and its mainnet pricing, which MagicBlock has
  not published.
- A daily refill run (GitHub Actions or similar) for the save fund.
