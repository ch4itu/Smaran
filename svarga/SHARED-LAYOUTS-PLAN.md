# Plan: shared villa layouts for Svarga

Status: a plan only. Nothing under `programs/` or `launch/` is changed, and nothing is deployed, until the owner says
to build it.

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
| Size | 16-byte header and 12 villa slots of 736 bytes: 8,848 bytes |
| One villa slot | written-at u32, update count u32, starting layout u8 (original, open plan, cleared plot), piece count u8, 2 spare bytes, then up to 180 pieces of 4 bytes |
| One piece | catalog piece (1 byte), x (1 byte, half steps -14 to +14), z (1 byte, half steps -19 to +13), then floor (2 bits), turn (2 bits) and colour (3 bits) |
| Rent | (8,848 + 128) bytes x 6,960 lamports = about 0.0625 SOL each, about 0.75 SOL for all 12 |

Created and delegated once by the operator, as `launch/setup.js` does for SmaranWorld's accounts (`--dry-run` reads the
day's rent). Like SmaranWorld's rooms and plans, they never save to Solana, so they need no save reserve. A player's
write on the rollup costs the player nothing.

## Who may write: checked by the program

Each villa slot is written only by that villa's keeper. The program checks this itself, so nobody can wipe or fill
another player's villa:

- New instruction 9, "villa": `[9, villa 0-143, starting layout, piece count, pieces...]`, with accounts
  `[player (signer), villas account n (writable), the 4 relic shards of SMARAN PLAY (read only)]`. About 1,050 bytes
  for a full villa, inside one transaction.
- The program reads the relic shards (364 relic slots in all), finds the signer's first relic, counts the distinct
  earners before it, and accepts the write only if the signer is earner number villa + 1. This is the same order the
  pages use today.
- It also checks every piece is in range (catalog index, position, floor, turn, colour). Whether a piece fits on the
  plot is checked by the page, as the editor does now.

This needs the relic shards and the villa accounts on the same rollup. On mainnet and the rehearsal build they are
(SMARAN PLAY uses the public rollup there). On the plain devnet build SMARAN PLAY uses the TEE validator, so testing
has to use the rehearsal build.

Fallback, if reading the shards turns out too costly: an operator instruction that names each villa's keeper, run from
the operator's computer whenever new players earn a relic. It works, but needs that step each time, so it isn't the
first choice.

## The page

- `svarga-smaran.js` reads the 12 accounts with the room (one more read every few seconds, only near villas) and shows
  each villa as its keeper built it, using Svarga's own layout code (patch.py exposes the editor's "apply a layout"
  function).
- On Save & visit, the keeper's layout goes to the rollup, signed with their Smaran key. The browser copy stays as a
  backup for when the rollup can't be reached.
- The editor note and the help text change back to "everyone sees it".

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

## Steps, once approved

1. Program change and tests in `programs/city`, with Rust tests for the keeper check (right earner, wrong earner, a
   player's second relic, a moved relic), the range checks and a full 180-piece villa.
2. Devnet (rehearsal build): upgrade, create the 12 accounts, then check with two phones that one player's rebuilt
   villa shows on the other's screen, and that another account can't write it.
3. Mainnet: the same upgrade and accounts, after Monday's launch.
