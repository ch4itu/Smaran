# Smaran Profile

One profile for every Smaran app: the player's home dynasty and their results, kept on MagicBlock's rollup and saved on Solana.

**Page:** [profile](https://ch4itu.github.io/Smaran/profile/). Sign in with a Smaran username and password. If the player has no profile yet, it is made when they sign in (or when they first enter a Sovereign Vale online room).

## What a profile holds

| Field | What it is |
|---|---|
| Username | Checked against the Smaran registry when the profile is made |
| Home dynasty | One of Sovereign Vale's seven houses, or none. The player's banner. In a match they can still lead any house |
| Sovereign Vale | Online matches played and won, points, solo matches played and won, and matches played and won with each house |
| Kept free | 12 bytes in each record for other games' results |

## Who can write what

- **The player** makes their own profile and sets their home dynasty. Nobody else can.
- **A game** writes its own results, and only that game can. It signs with its "profile-writer" address, a PDA of the game's own program. Today that is Sovereign Vale.
- A match is counted once per player: the record keeps the last match it counted.

## Sovereign Vale results

- An online match counts when two players' screens report the same result: the turn it was decided, the match checksum at that moment, and the winning seats. A win gives 3 points.
- A match with one player against AI houses counts as solo, with no points, because nobody else can confirm it.
- Every player seated at the start gets the result, players who left included.
- A free-for-all player knocked out while two or more sides still fight cannot know who wins. So a win is confirmed by the screens still in the match at the decisive moment. If fewer than two such screens are left, the match is not counted.
- A match with cheats allowed never counts.

## On chain

| Part | What it is |
|---|---|
| Program | `6NZWXqDkxTDEAjyqvYxkYJSbXbrMQxjFiWB9X1rjBjem` on Solana Devnet (source: `programs/profile`) |
| Groups | 8 accounts of 10,176 bytes, PDA `["smaran-profile", i]`, 79 profiles each (632 in all), delegated to MagicBlock's devnet rollup |
| Saving | Each group saves itself to Solana at most once an hour, when it has changes, paid from its own reserve, as Smaran Streaks does. Anyone may ask for a save |

The program is built on Smaran Streaks' program: the registry check, the saving and the delegation are the same code.

`setup-groups.js` creates the groups and delegates them (run once per network by the operator after deploying the program). Tests: `cd programs/profile && cargo test`.
