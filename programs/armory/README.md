# Sector Siege armory

What each Sector Siege pilot has won: five mechs (Titan, Spectre, Raptor, Inferno, Aegis) and the railgun.
Vanguard and the three standard guns are everyone's.

Deployed on Solana Devnet as `GDJRPvRNp1tgbsWbzRp7HGDG8YSjjCrMibTfihprQrq2`, with its eight shards delegated to
MagicBlock's devnet rollup (`devnet-as.magicblock.app`). Pilots claim with no SOL, signed by their Smaran key.

## How items are won

The Smaran profile program counts each pilot's Sector Siege wins (written only by the siege program, from the arena
itself). This program reads them:

- a win against other pilots is 2 points, a win against the computer in an online room is 1;
- every 4 points earn one item, of the pilot's choice;
- owned items never go away. Wins in solo play on the page itself are not on chain and do not count.

The siege program (`programs/siege`) reads a pilot's armory record when they take a seat with a won mech or the
railgun, and refuses the seat (error 24) if the item is not owned.

## Accounts and instructions

Eight shards, PDA `["ss-armory", g]`, 5,120 bytes each: a 64-byte header and 79 records of 64 bytes. Record `r` of
shard `g` belongs to the pilot of profile group `g`, record `r`. See the top of `src/lib.rs` for the instructions.

## Build, deploy, set up

- Build: `cargo build-bpf` in this folder (sBPF v3, `programs/.cargo/config.toml`). sha256 of the deployed build:
  `7184b58c25af9b8174692ef488c54edc54232a7e0d2ce9f5c1f55b751a0b6aaf`.
- Deploy: `node tools/deploy.js <rpc> <operator keypair> <program keypair> <file.so>`.
- Shards: `node programs/armory/setup.js <program> <operator keypair>` makes and delegates all eight (rent plus a
  0.05 SOL reserve each, which pays for saving claims to Solana).
- Tests: `cargo test` (host), and `sector-siege/tests/armory-browser.js` on devnet against a throwaway copy built with
  `cargo build-bpf --features test-points`, which gives every pilot 8 free points so a claim needs no matches first.
  The test copy on devnet is `Cd659TZNS5ypQQGE9SY3Rdio9i2KXpZUq95ppNbNoM3v`. The real build never has that feature.
