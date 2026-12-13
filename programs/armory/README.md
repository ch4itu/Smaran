# Yantram armory

What each Yantram pilot has won: five mechs (Titan, Spectre, Raptor, Inferno, Aegis), four guns (railgun,
scattergun, flamethrower, tesla) and the EMP nova special. Vanguard, the three standard guns, the three heavy weapons
and the three standard specials are everyone's.

Deployed on Solana Devnet as `GDJRPvRNp1tgbsWbzRp7HGDG8YSjjCrMibTfihprQrq2`, with its eight shards delegated to
MagicBlock's devnet rollup (`devnet-as.magicblock.app`). Pilots claim with no SOL, signed by their Smaran key.

## How items are won

The Smaran profile program counts each pilot's Yantram wins (written only by the Yantram program, from the arena
itself). This program reads them:

- a win against other pilots is 2 points, a win against the computer in an online room is 1;
- every 4 points earn one item, of the pilot's choice;
- owned items never go away. Wins in solo play on the page itself are not on chain and do not count.

The Yantram program (`programs/yantram`) reads a pilot's armory record when they take a seat with a won mech, gun or
special, and refuses the seat (error 24) if the item is not owned.

## Wastelands

The same record also keeps each pilot's Wastelands account, in its last 26 bytes (zero in every record made before,
so old records read as an empty account and Classic is unchanged):

- Wastelands win points: one per Wastelands win, spent on the 53 lockable Wastelands items (catalog in `src/lib.rs`,
  same order as `WASTES_CATALOG` in `yantram/onchain.js`). Costs: mech 5, main gun 1, heavy 2, special 3, squad 4.
- Classic items a pilot owns count as owned in Wastelands too. Wastelands points never buy Classic items and never
  count for online seats.
- The chosen gear (mech, main gun, heavy, special, squad of three) and map, so they follow the pilot to any device.

How a win is trusted: Wastelands is played against the computer in the page, so the program cannot see the match.
A win is the signed pilot's own report, held to these limits: a match start must be recorded first, the win must come
at least 60 seconds and at most 4 hours after it, one win per start, at most 40 a day (UTC). That stops scripts from
filling points fast, not a determined cheat; it only buys Wastelands gear. A browser's old local save can be brought
in once, up to 30 wins, and only before any Wastelands play on chain.

Instructions 4 start, 5 win, 7 gear and 8 import only touch the rollup. 6 unlock also commits the shard to Solana
when the shard's reserve can pay, like a Classic claim. Errors 17 to 21: no match started, too soon or too late,
daily limit, gear not owned or wrong slot, already brought in.

## Accounts and instructions

Eight shards, PDA `["yt-armory", g]`, 5,120 bytes each: a 64-byte header and 79 records of 64 bytes. Record `r` of
shard `g` belongs to the pilot of profile group `g`, record `r`. See the top of `src/lib.rs` for the instructions.

## Build, deploy, set up

- Build: `cargo build-bpf` in this folder (sBPF v3, `programs/.cargo/config.toml`). sha256 of the build deployed
  before Wastelands: `33aa5dd9f285d5a790325129b7bc19e766f0dd0f3c870e155d6e52e720977cef`. With Wastelands (not deployed
  yet): `f4079be35eed37038015f35f91dc9baadb1b7c49b05565240e4c47b5c6e301d5`, 31,224 bytes. Deploying it is an upgrade
  of the same program ID: no new accounts and no account migration, and the Yantram program does not change.
- Deploy: `node tools/deploy.js <rpc> <operator keypair> <program keypair> <file.so>`.
- Shards: `node programs/armory/setup.js <program> <operator keypair>` makes and delegates all eight (rent plus a
  0.05 SOL reserve each, which pays for saving claims to Solana).
- Tests: `cargo test` (host); `test-wastes.js`, the built program in LiteSVM (a local Solana runtime) with a
  made-up profile: Wastelands start, win, limits, unlock, gear, and a Classic claim still working
  (`NODE_PATH=<folder with litesvm@1, @solana/kit, @solana/web3.js@1>/node_modules node programs/armory/test-wastes.js`); `yantram/tests/won-item-online.js` on devnet, which earns items with real wins in
  online matches, claims them here and plays a match with them; and `yantram/tests/armory-browser.js` on devnet against a throwaway copy built with
  `cargo build-bpf --features test-points`, which gives every pilot 8 free points so a claim needs no matches first.
  The test copy on devnet is `HiFDtyQg5vyVwm6SPKJpjUpKbHUSkRNW4n8ebENSrGmd`. The real build never has that feature.
