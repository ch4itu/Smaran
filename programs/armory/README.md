# Yantram armory

What each Yantram pilot has won: five mechs (Titan, Spectre, Raptor, Inferno, Aegis), four guns (railgun,
scattergun, flamethrower, tesla) and the EMP nova special. Vanguard, the three standard guns, the three heavy weapons
and the three standard specials are everyone's.

Deployed on Solana Devnet as `GDJRPvRNp1tgbsWbzRp7HGDG8YSjjCrMibTfihprQrq2`, with its eight shards delegated to
MagicBlock's devnet rollup (`devnet-as.magicblock.app`). Pilots claim with no SOL, signed by their Smaran key.

## How items are won

The Smaran profile program counts each pilot's Yantram wins (written only by the siege program, from the arena
itself). This program reads them:

- a win against other pilots is 2 points, a win against the computer in an online room is 1;
- every 4 points earn one item, of the pilot's choice;
- owned items never go away. Wins in solo play on the page itself are not on chain and do not count.

The siege program (`programs/siege`) reads a pilot's armory record when they take a seat with a won mech, gun or
special, and refuses the seat (error 24) if the item is not owned.

## Accounts and instructions

Eight shards, PDA `["ss-armory", g]`, 5,120 bytes each: a 64-byte header and 79 records of 64 bytes. Record `r` of
shard `g` belongs to the pilot of profile group `g`, record `r`. See the top of `src/lib.rs` for the instructions.

## Build, deploy, set up

- Build: `cargo build-bpf` in this folder (sBPF v3, `programs/.cargo/config.toml`). sha256 of the deployed build:
  `45152e18f3e974adcea5d53261ccd922c8108717c28feecd6924a146dd4f893a`.
- Deploy: `node tools/deploy.js <rpc> <operator keypair> <program keypair> <file.so>`.
- Shards: `node programs/armory/setup.js <program> <operator keypair>` makes and delegates all eight (rent plus a
  0.05 SOL reserve each, which pays for saving claims to Solana).
- Tests: `cargo test` (host); `sector-siege/tests/won-item-online.js` on devnet, which earns items with real wins in
  online matches, claims them here and plays a match with them; and `sector-siege/tests/armory-browser.js` on devnet against a throwaway copy built with
  `cargo build-bpf --features test-points`, which gives every pilot 8 free points so a claim needs no matches first.
  The test copy on devnet is `Cd659TZNS5ypQQGE9SY3Rdio9i2KXpZUq95ppNbNoM3v`. The real build never has that feature.
