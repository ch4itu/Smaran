# Relics and achievements program

The program behind the relics shown in Magic Over, EternalBliss and SmaranWorld: Magic Over's Boundary Hitter, Ludo Freeflow 3D's Freeflow Winner, and Market Ludo's Market Winner, Hot Streak and Market Champion. Deployed on Solana Devnet as [`HUS4FPeXKqybWdZh4MGb6bjhH87A1oRCoSNQQck2SN5B`](https://explorer.solana.com/address/HUS4FPeXKqybWdZh4MGb6bjhH87A1oRCoSNQQck2SN5B?cluster=devnet). Its accounts run on MagicBlock's private rollup (devnet-tee).

**This folder is the deployed source.** `cargo build-bpf` here gives a file with sha256 `c776f5faad214f52b61090478d0a74deffa8dc8edaa2f743fa6a196aadab720b`. The deployed program, read with `solana program dump -u devnet HUS4FPeXKqybWdZh4MGb6bjhH87A1oRCoSNQQck2SN5B onchain.so`, is the same bytes plus zero padding: with trailing zeros removed, it hashes the same (upgrade of 15 December 2026, sBPF v3, which added the Market Ludo achievements).

## What it records

- **Achievements:** 4 accounts of 106 places. Boundary Hitter is claimed (instruction 7) by a player of a finished Magic Over match whose side hit at least one four or six, win, lose or tie. The program reads the match from the Magic Over table itself.
- **Freeflow Winner** (achievement 2, also instruction 7): claimed by a player whose Smaran profile shows Ludo Freeflow points, which are given only for an online win that brought all four tokens home against other players. The profile lives on MagicBlock's public rollup; this program reads the copy the profile saves to Solana (at most once an hour), which the private rollup sees with its real owner. Once per player.
- **Market Ludo** (achievements 3, 4 and 5, also instruction 7): Market Winner (a race won), Hot Streak (three top-3 finishes in a row) and Market Champion (30 points). Each is read from the player's own record in a Market Ludo player group (programs/vegam), from the copy saved on Solana, which players can save once a minute. Each is claimed once per player.
- **Relics:** 4 accounts of 91 places. For each achievement, MagicBlock VRF draws one relic (instruction 8). The relic records its holder's Smaran key.
- **Giving:** only the holder can give a relic to another key (instruction 10).
- **Saving to Solana:** after a change, the program asks MagicBlock to save the account in the same transaction. The account pays from its own reserve above rent (at least 0.001 SOL for one save; the save fund tops a low account up to 0.025 SOL, 25 paid saves at MagicBlock's announced 0.001 SOL fee) through MagicBlock's fee vault. When the reserve is too low, the change stays on the rollup and anyone can save it later (instruction 2) once the reserve is refilled.
- **Anyone can refill:** once an account has fewer than 10 paid saves left, anyone may take it off the rollup (instruction 3), have the [save fund](../save-fund) top it up and delegate it again (instruction 1), but only to the same private rollup validator with a 30-second commit interval. A forced save of an account with nothing new (instruction 2 with the force byte) is open to anyone once a day per account, so it cannot burn the reserve; the operator may force one every 30 seconds.
- **Operator only:** set up accounts (0), take an account with a healthy reserve off the rollup (3), delegate with other settings (1), register a game and set or freeze relic odds (4 to 6).
- Instructions 11 to 13 (`vault.rs`) keep relic ownership in base-layer vault accounts, which are never delegated.

A relic records a deed. It has no price, and nothing in the program sells, stakes or wagers it.

`operator.bin` holds the operator's public key, `HDbeKypeJHXMM5Xs2RHKj8XGQgJeP4jnQ1Jiugf8mXPn`. It is a public key, not a secret. To build for another operator, write that operator's 32-byte public key there.

## How MagicBlock is used

- **Private rollup (devnet-tee).** The relic and achievement accounts are delegated to MagicBlock's private rollup, the same rollup as Magic Over's match tables. A claim reads the finished match straight from its Magic Over table there, so the program sees the match's own count of fours and sixes.
- **VRF.** For each achievement, MagicBlock VRF draws which relic the player gets (instruction 8).
- **Players pay nothing.** Claims and gifts are rollup transactions signed with the player's Smaran key.
- **Saved to Solana in the same transaction** (see Saving to Solana above), so apps that read Solana, such as EternalBliss and SmaranWorld, see every relic and its holder.

## The way home without MagicBlock

If MagicBlock's rollup stops for good, the accounts it holds can still come back to Solana, and no key is needed for it.

- **Delegate with the home payer.** When Delegate is given a ninth account, the home payer `["play-home-payer"]` (a system-owned address of this program), the delegation's rent comes from it, topped up by the caller to 0.01 SOL. MagicBlock's delegation program records it as the rent payer, which is what lets this program alone ask for the account back.
- **RequestHome (14).** Anyone may call it. The program signs for the account and the home payer itself, and asks MagicBlock's delegation program to hand the account back. Its timeout is 9,000 slots, about an hour.
- **ReturnHome (15).** Anyone may call it once the request has timed out. The delegation program hands the account back with its last state saved on Solana (anything the rollup never saved is lost). It empties the account on the way, so this program copies the data aside first and writes it back after.

Accounts delegated without the home payer (by the operator key, or by an older page) can only come back this way after they are returned once and delegated again with it.

## Build and test

- **Build:** run `cargo build-bpf` in this folder. It uses `programs/.cargo/config.toml`, the pinned nightly toolchain and `sbpf-linker 0.2.8`, and builds sBPF v3. Programs deployed before 3 December 2026 were built in the older sBPF v0 format with `sbpf-linker 0.2.5`, `target-cpu=v2` and `--arch=v0`; use those settings to reproduce their exact bytes.
- **Tests:** run from outside `programs/` so the on-chain build settings are not picked up, for example `cd /tmp && cargo test --manifest-path <repo>/programs/play/Cargo.toml`. There are 72 host tests, including the claim rules (`claim_is_personal_to_a_player_who_hit_a_boundary`, `a_four_alone_is_a_boundary`, `claim_is_lifetime_and_once_per_player`) and the refill rules (`anyone_can_hand_back_an_account_whose_reserve_is_low`, `a_stranger_can_delegate_an_account_back_to_the_same_validator`, `forced_commit_is_idempotent_rate_limited_and_permissionless`).

Project code: [MIT](../../LICENSE).
