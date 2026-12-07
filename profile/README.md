# Smaran Profile

One profile for every Smaran app: the player's home dynasty and their results, kept on MagicBlock's rollup and saved on Solana.

**Page:** [profile](https://ch4itu.github.io/Smaran/profile/). Sign in with a Smaran username and password. If the player has no profile yet, it is made when they sign in (or when they first enter a Sovereign Vale online room, or sign in to Sector Siege or Ludo Freeflow).

## What a profile holds

| Field | What it is |
|---|---|
| Username | Checked against the Smaran registry when the profile is made |
| Home dynasty | One of Sovereign Vale's seven houses, or none. The player's banner. In a match they can still lead any house |
| Sovereign Vale | Online matches played and won, points, solo matches played and won, and matches played and won with each house |
| Sector Siege | Online matches played and won, points, matches against the computer played and won (in the game pages) |
| Ludo Freeflow | Online matches played and won, points (in the game pages) |
| Magic Over | Not written here: Magic Over runs on MagicBlock's private rollup, and one transaction cannot reach two rollups. The page shows the player's row from Magic Over's own leaderboard as last saved on Solana: wins, draws, losses, points, runs, fours, sixes, wickets (friend matches) |
| Kept free | 12 bytes in each record; two spare game slots in the pages |

## Who can write what

- **The player** makes their own profile and sets their home dynasty. Nobody else can.
- **A game** writes its own results, and only that game can. It signs with its "profile-writer" address, a PDA of the game's own program. Today that is Sovereign Vale, Sector Siege and Ludo Freeflow.
- A match is counted once per player: the record keeps the last match it counted.

## Sovereign Vale results

- An online match counts when two players' screens report the same result: the turn it was decided, the match checksum at that moment, and the winning seats. A win gives 3 points.
- A match with one player against AI houses counts as solo, with no points, because nobody else can confirm it.
- Every player seated at the start gets the result, players who left included.
- A free-for-all player knocked out while two or more sides still fight cannot know who wins. So a win is confirmed by the screens still in the match at the decisive moment. If fewer than two such screens are left, the match is not counted.
- A match with cheats allowed never counts.

## Sector Siege results

- The arena program decides the match when a core falls, so the result needs no confirming: the program itself sends it.
- A win gives 3 points when there were pilots on two sides or more. A match against the computer only (one pilot with AI fill, or two pilots in co-op) counts separately, with no points.
- Leaving mid-match counts as a loss, even if the AI that took the mech goes on to win. A pilot whose seat someone else takes over afterwards is not counted.
- If every pilot leaves, the match has no winner and is not counted.

## Ludo Freeflow results

- Every seated player gets the match once it ends (instruction 11 of programs/ludo). The winner gets 3 points only for bringing all four tokens home.
- A win because everyone else left is a win with no points. A player who left gets a loss.
- The Ludo leaderboard on its own page is unchanged and separate.

## On chain

| Part | What it is |
|---|---|
| Program | `6NZWXqDkxTDEAjyqvYxkYJSbXbrMQxjFiWB9X1rjBjem` on Solana Devnet (source: `programs/profile`) |
| Groups | 8 accounts of 10,176 bytes, PDA `["smaran-profile", i]`, 79 profiles each (632 in all), delegated to MagicBlock's devnet rollup |
| Game pages | 8 accounts of 5,120 bytes, PDA `["smaran-profile-p", i]`. Page i holds 64 bytes for each profile in group i (same place): 16 for Sector Siege, 16 for Ludo Freeflow, and two spare. The profiles themselves were full, and MagicBlock delegation caps an account at 10,240 bytes, so the pages sit beside them |
| Saving | Each group and each page saves itself to Solana at most once an hour, when it has changes, paid from its own reserve, as Smaran Streaks does. Anyone may ask for a save |

The program is built on Smaran Streaks' program: the registry check, the saving and the delegation are the same code.

`setup-groups.js` creates the groups and delegates them, and `--pages` does the same for the game pages (run once per network by the operator after deploying the program). Tests: `cargo test --manifest-path programs/profile/Cargo.toml`, run from outside `programs/` (its build settings are for the chain).
