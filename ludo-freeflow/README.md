# Ludo Freeflow

Four colours on one board, and no turns: every player rolls and moves whenever their own die is played. The page opens with a choice: play with bots, or play online.

- **Local preview** (no sign-in): you are red, three bots play the other colours, dice come from the browser. Fully offline. The bots roll on their own, about once every two seconds each, whether you roll or not. Pause stops them.
- **Online match** (sign in with Smaran): two to four people, one colour each. A match starts 30 seconds after a second player joins. Every die comes from MagicBlock VRF and is applied on chain before the page shows it, and every finished match goes on a leaderboard. The board is turned so your colour sits at the bottom left. Nobody needs SOL, a wallet or a seed phrase.

- **Capacity:** 8 tables of 4 seats, so 32 players online at once.

## Who it is for, who pays, how long it lasts

- **For people who will never touch crypto,** and for places where buying or holding it is banned, restricted, heavily taxed or legally unclear. Players use a username and a password in any browser, on a phone or a computer. They never buy, hold or send any coin or token, there is no KYC step, and nothing has cash value. This is a design note, not legal advice.
- **Who pays.** Players pay nothing, ever. Whoever runs the apps pays the chain costs, mostly once as account deposits, to be covered by non-intrusive ads only: a sponsor's name on a stadium board or a village sign, never anything that interrupts play. There are no ads in this demo, and the plan is not proven yet. Anyone can also send SOL to the [save fund](../programs/save-fund), one address that can only pay for saving these apps' accounts to Solana. It is a gift, not an investment: nothing comes back.
- **How long it lasts.** As long as Solana and MagicBlock run, once the save fund has SOL, someone runs its refill script (anyone can, with a little SOL for fees) and our upgrade key is given up, which we plan for mainnet. No server: the pages are static and open source, so anyone can host them. Logins are stored on Solana with their storage paid up front, so players can still sign in if we stop. Devnet can be reset, so lasting records need mainnet. Details: [Built to outlive us](../BLITZ.md#built-to-outlive-us).

More on all the Smaran apps (four games and Smaran Streaks): [BLITZ.md](../BLITZ.md).

## How MagicBlock is used

- **Tables on the public rollup.** The 8 tables are accounts created on Solana and delegated to MagicBlock's public rollup (devnet-as). Creating, joining, rolling and moving are rollup transactions that cost players nothing.
- **Every die from VRF.** A roll asks MagicBlock VRF for randomness tied to that table, match, seat and action, and the die exists only once the VRF program's signed answer has been applied on chain (details below).
- **No pop-ups while playing.** A seat belongs to a Smaran key, and a key made for the match signs its rolls and moves.
- **Tables stay on the rollup; the leaderboard is saved to Solana.** Tables are reused match after match and pay for no saves. The leaderboard is saved to Solana at most once in ten minutes (once a day while its reserve is low), and only after a new match was recorded (instruction 12, anyone may send it; the page of a signed-in player does). It pays MagicBlock's fee from its own reserve (0.3 SOL at launch: 300 saves at MagicBlock's announced 0.001 SOL fee, 3,000 at today's 0.0001). If the rollup cannot be reached, the page reads Solana's copy, which may miss the last ten minutes' matches. When the reserve runs low, anyone can hand it back, refill it from the save fund and put it back (`programs/save-fund/refill`), with no key of ours.

## How an online match works

| Part | What it is |
|---|---|
| Program | `2i2REZWzDeAqKuJBEypH9fBtVZB6jmZbBRX7YH4fiETp` on Solana Devnet (source: `programs/ludo`) |
| Rollup | MagicBlock devnet rollup `devnet-as.magicblock.app` (validator `MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57`) |
| Tables | 8 accounts, PDA `["lf-table", i]`, delegated to the rollup |
| Leaderboard | 1 account, PDA `["lf-table", 255]` (`HuMrtVFwX3Zcs6koon59vbjDmC41Lzvo1nsXjDtA3T2B`), 160 rows, delegated to the same rollup |
| Dice | MagicBlock VRF (`Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz`, rollup queue `5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc`) |

- **Seats belong to Smaran keys.** Create and Join are approved once with the player's Smaran key: here in Smaran's sign-in window, so the Smaran key never enters this page, or, in the [Smaran apps version](./), on the page itself after signing in there like the other Smaran apps. The approval names a *session key* that the page makes for the match, and that key signs every roll and move. "Continue here" on another device (one approval) gives the seat a new session key, and the old one stops working at once. A reloaded tab keeps playing with its session key.
- **Rolls.** A roll asks MagicBlock VRF for randomness tied to the table, the match, the seat and the seat's action number. The die exists only once the VRF program's signed callback for exactly that request has been applied. A seat waiting for its die never blocks another seat. If no answer comes within 8 seconds, the seat may roll again: the new request replaces the old one, whose late answer is then refused.
- **Fair dice.** The die is the first randomness byte below 252, mod 6, plus 1. Each face gets exactly 42 of those 252 byte values.
- **A lost roll is sent again.** If a roll or move does not reach the rollup (a weak signal, a tab in the background), the page sends the same transaction again every 2 seconds. It can only count once. After 12 seconds the page says so and the player can roll again.
- **No double actions.** Every roll and move carries the seat's next action number, so a retry, a replay or the same player on two devices can never apply an action twice. A move also names the token's current square: if a capture sent that token home first, the move is refused instead of becoming a different move.
- **Same rules as the preview.** A six enters a token; a token walks 51 squares from its start square round to its column entrance, then its 5 column squares, then home, with the exact count. Landing alone on an opponent's single token off the stars and start squares sends it home. Two tokens of one colour block other colours, except on the stars and start squares, which every colour shares. A third six in a row is forfeited. The program's rules were compared with this page's own JavaScript over 400 random four-colour games (281,564 actions). They agree on every state.

### Choices made for online play (please confirm)

1. A match needs two to four people. When a second player joins, a 30-second clock starts, and anyone who joins in those 30 seconds plays too. Then the match starts by itself with everyone seated (2, 3 or 4). Four joined start it at once. A colour with nobody in it stays empty (there are no online bots). If players leave the lobby and fewer than two remain, the clock starts again with the next second player. The program refuses an earlier start; with no server, each seated page sends Start when the clock runs out and the first one counts.
2. Leaving mid-match takes that colour off the board (except tokens already home). If only one colour is left, it wins.
3. "Pass" is allowed only when the waiting die has no legal move left, for example when someone has just formed a block.
4. The bonus after a six or a capture is shown, as in the preview. With no turns, everyone may always roll again once their die is played.
5. Every finished match goes on the leaderboard once: a game for each seated player, a win for the winner, and their captures. The page of any seated player records it as soon as the match ends. The board has three pages (accounts 255, 254, 253) of 160 players each, 480 in all, more than there are names. Each player keeps one row; a page is opened by the operator before the one before it is full, and a match is refused, never dropped, if a page that might hold a player is left out.
6. The same page also sends the match to every seated player's [Smaran Profile](../profile/README.md) (instruction 11): a game each, a win for the winner, and 3 points only when the winner brought all four tokens home. A win because everyone else left counts as a win with no points, and the players who left get a loss. Each match counts once per player. Signing in makes the player's profile if there is none.
6. A finished match stays on its table for 20 seconds. A lobby or match with no action for 15 minutes can be replaced by a new one.

## Checks

- `programs/ludo/src/tests.rs`: rule tests and random games (host).
- `programs/ludo/check/ludo-diff.js`: the program's rules against this page's JavaScript, game by game.
- `programs/ludo/check/check_ludo.py`: instruction-level checks on a local ledger (LiteSVM).
- `programs/ludo/check/ludo-er-test.js`, `ludo-vrf-batch.js`, `ludo-vrf-audit.js`: real matches on the rollup with VRF dice.
- `ludo-freeflow/tests/ludo-browser.js`: two browsers (desktop and phone) through Smaran's real window. Credentials come from the environment.
