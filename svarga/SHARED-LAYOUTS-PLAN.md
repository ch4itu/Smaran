# Plan: shared villa layouts for Svarga

Status: built, not deployed. The program change is in its own pull request (`programs/city`, `launch/setup.js
--svarga`); the page side is in `svarga/svarga-smaran.js`. Until the upgrade and the accounts are live, layouts stay in
each browser and the page says so.

Today a villa's keeper can rebuild their villa with Svarga's editor, but the layout stays in the browser that saved
it. This plan stores each layout on MagicBlock's public rollup, next to SmaranWorld's rooms and plans, so every player
sees it.

## Why SmaranWorld's plan accounts can't hold villas

A village plan holds up to 30 edits of 3 bytes for one village. A villa layout holds up to 180 pieces, each with a
catalog piece (67 today), a position, a floor, a turn and a colour. The 5 plan accounts are also shared by all 144
villages, and their entries can be pushed out by other writers. Villas need their own space.

## Accounts

Twelve new accounts in the SmaranWorld program (`programs/city`), one per Svarga neighbourhood:

| | |
| --- | --- |
| Address | PDA `["svarga-villas", n]`, n = 0 to 11 (villas V001 to V012 in account 0, and so on) |
| Size | 16-byte header ("SVVILLA1", index) and 12 villa slots of 768 bytes: 9,232 bytes |
| One villa slot | the keeper's key (32 bytes), written-at u32, times written u32, starting layout u8 (original, open plan, cleared plot), piece count u8, 2 spare bytes, then up to 180 pieces of 4 bytes |
| One piece | catalog piece (1 byte, its place in `PIECES`), x (1 byte, (x + 14) x 2), z (1 byte, (z + 19) x 2), then floor, turn and colour as floor + turn x 4 + colour x 16 |
| Rent | (9,232 + 128) bytes x 3,480 lamports = about 0.033 SOL each, about 0.39 SOL for all 12 (today's rate, as the launch plan's measured costs show; `setup.js --dry-run` reads the day's) |

Created and delegated once by the operator, as `launch/setup.js` does for SmaranWorld's accounts (`--dry-run` reads the
day's rent). Like SmaranWorld's rooms and plans, they never save to Solana, so they need no save reserve. A player's
write on the rollup costs the player nothing.

## Who may write: checked by the program

Each villa slot is written only by that villa's keeper. The program checks this itself, so nobody can wipe or fill
another player's villa:

- New instruction 9, "SetVilla": `[9, villa 0-143, starting layout, piece count, pieces...]`, with accounts
  `[player (signer), villas account n (writable), the 4 relic shards of SMARAN PLAY (read only)]`. About 1,100 bytes
  for a full villa, with a compute limit of 600,000 units, inside one transaction.
- The program reads the relic shards (364 relic slots in all), finds the signer's first relic, counts the distinct
  earners before it, and accepts the write only if the signer is earner number villa + 1. This is the same order the
  pages use today (relics in states 1 and 2, by minted time then id, the earner being the origin, or the owner where
  an old record has none). A shard is accepted as SMARAN PLAY's PDA `["play-rel", i]` with its header, owned by SMARAN
  PLAY (on the rollup) or by the delegation program (its record on Solana).
- It also checks every piece is in range (catalog index, position, floor, turn, colour). Whether a piece fits on the
  plot is checked by the page, as the editor does now.

On mainnet, SMARAN PLAY's relic shards and the villa accounts are on the same public rollup, so the program reads
the live shards. On devnet, SMARAN PLAY's shards are delegated to the TEE validator instead, and the mainnet rehearsal
network has neither program. The program also accepts a shard's record on Solana (owned by the delegation program), so
devnet can work if the public rollup loads those records; that is the first thing the devnet test checks.

Fallback, if reading the shards turns out too costly: an operator instruction that names each villa's keeper, run from
the operator's computer whenever new players earn a relic. It works, but needs that step each time, so it isn't the
first choice.

## The page

- `svarga-smaran.js` reads the 12 accounts from the rollup on load and every minute, and shows each villa as its
  keeper built it, using Svarga's own layout code (`patch.py` exposes the editor's "show this layout" function). A
  slot shows only if its writer is the villa's keeper by the page's own reading of the relic records too.
- On Save & visit, the keeper's layout goes to the rollup, signed with their Smaran key. The browser copy stays as a
  backup. If the accounts aren't there yet, the page says the layout is saved in this browser only.

## What redeploys

- `programs/city`: an upgrade of the SmaranWorld program, on devnet first, then mainnet, with `tools/deploy.js
  --upgrade` from the operator's computer. Nothing existing in SmaranWorld changes: rooms, chat, signs and village
  plans keep working as they are. The upgrade needs rent on the extra program bytes, and for a moment about twice the
  program's rent for the upload buffer, which comes back when the deploy finishes.
- `launch/setup.js`: a new step that creates and delegates the 12 accounts.
- `svarga/`: the page changes above.

## Timing

This can wait until after Monday's mainnet launch, and that's the suggested order: Svarga isn't in the mainnet page
set yet, and the layouts keep working in each browser until then. The upgrade touches the live SmaranWorld program,
so it's safer once the launch has settled.

## Steps

1. Done: the program change and host tests in `programs/city` (the keeper order with second relics, moved relics, an
   old record with no origin, ties, players whose keys share a prefix and full shards; the piece checks).
2. Devnet: upgrade the program, create the accounts (`setup.js --svarga`), then the checks in the pull request: the
   keeper's save lands, another account's save is refused, and a second phone sees the rebuilt villa.
3. Mainnet: the same upgrade and accounts, after Monday's launch.
