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
| Size | 32-byte header ("SVVILLA1", index, last saved to Solana, unsaved changes) and 12 villa slots of 768 bytes: 9,248 bytes |
| One villa slot | the keeper's key (32 bytes), written-at u32, times written u32, starting layout u8 (original, open plan, cleared plot), piece count u8, 2 spare bytes, then up to 180 pieces of 4 bytes |
| One piece | catalog piece (1 byte, its place in `PIECES`), x (1 byte, (x + 14) x 2), z (1 byte, (z + 19) x 2), then floor, turn and colour as floor + turn x 4 + colour x 16 |
| Rent | (9,248 + 128) bytes x 6,960 lamports = about 0.065 SOL each, about 0.78 SOL for all 12 (the launch plan's measured costs suggest half that today; `setup.js --dry-run` reads the day's) |
| Save reserve | 0.025 SOL each, 0.3 SOL for all 12 |

Created and delegated once by the operator with `launch/setup.js --svarga`. A player's write on the rollup costs the
player nothing.

## Saving to Solana

So that layouts survive anything happening to the rollup, each villa account saves to Solana from its own 0.025 SOL
reserve, as SMARAN PLAY's shards and the ads accounts do:

- A keeper's write marks the account as having unsaved changes. Instruction 10, SaveVillas, `[anyone (signer), villas
  account n (writable), magic program, magic context (writable), fee vault (writable)]`, data `[10, n]`, asks
  MagicBlock to save it, paid from the account's reserve.
- Anyone may send it, but it saves only unsaved changes and at most every 10 minutes per account, so nobody can burn
  the reserve. Each signed-in Svarga page sends it for any account that's due (free on the rollup), so a keeper's
  change reaches Solana even after they leave.
- A save costs about 0.0001 SOL today (MagicBlock has announced 0.001), so 0.025 SOL is about 250 saves per account
  (25 at the announced fee). Once the reserve is below rent plus 0.001 SOL, saves stop and changes stay on the rollup
  until the operator tops it up.

Room 1 and chat 1 don't save to Solana, like SmaranWorld's room and chat: positions change several times a second and
chat keeps 24 lines, so a saved copy would be out of date at once and would use up a reserve fast.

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
