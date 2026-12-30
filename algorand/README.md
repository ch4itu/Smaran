# Smaran names on Algorand

The second list of names. A page uses it by itself when Solana cannot be reached, or when nobody there pays the fee of a new name (see `programs/door`). The player notices nothing: same name, same password, same key.

| File | What it is |
| --- | --- |
| `names.teal` | the list: one box for each name, with the owner's public key and the key locked with the password. No owner, no update, no delete |
| `fund.teal` | the rule of the fund: an account without a key that anybody can send ALGO to |
| `../login/algo.js` | the page's side, without any Algorand library |

## Why nobody can empty the fund

On Solana the fee is taken even when a transaction fails, so the fee money there can be burnt. On Algorand a group of transactions happens as a whole or not at all, and a refused one costs nothing. The fund's rule lets it pay only together with a call that makes a new name, and the list accepts that call only with a solved puzzle and a name that is new. Otherwise not one microALGO moves.

What a script *can* do is make real new names. So the fund pays for at most 40 in a day, and the puzzle gets harder with every three names in the same ten minutes and every eight of the day.

The limit is about the fund's money, not about the list. A script that takes all 40 does not shut the door: with `own` instead of `reg` anybody else can pay for a name (an app, a friend, the player), as many as they like, and the counters do not move.

## Cost

0.1149 ALGO for one name: 0.1129 stays as the deposit for its box, 0.002 is the network fee. At most 40 names and 4.68 ALGO in a UTC day (somebody who makes names may choose a fee of up to 0.004). Around midnight UTC two days can follow each other at once: 80 names, 9.35 ALGO. The list itself needs about 0.45 ALGO once.

## Limits

- On Algorand's test network since 30 Dec 2026: program 782599044 (`launch.mjs`). With Solana cut off a sign-up took 13 s there, a sign-in 1.1 s. Not on MainNet. Off unless a page has `SMARAN_CONFIG.algorand = { app, fund, servers }`.
- 40 names in a day is little when many come at once. A script that takes all 40 each day leaves only the way in which somebody else pays (`own`).
- **Neither list can see the other.** A name made here is made known on Solana too, with the same key, as soon as its owner signs in while Solana answers. Until then somebody who goes around the pages can take it there, and while one list is unreachable even an honest sign-up can. `Smaran.lookup` then says `disputed: true` and gives both keys, and both owners can still sign in. An app that hands out anything of value must look at the key, not at the name.
- Until then the games' programs on MagicBlock do not know the name: relics, profiles and their leaderboards. Games on Sākṣin need only the key.
- A name can be taken before you by whoever watches the network and is faster. They get the empty name, not your key.
- A graphics card can make a day's 40 names within minutes.
- No outside security audit yet. Two other AI models read the code on 30 Dec 2026, without running it. Neither found a way to take or burn the fund's ALGO. One found the two owners, sign-ups that did not go on to Algorand when Solana gave no answer, and too few tries while the puzzle grows. All three are dealt with above and in the tests.

## Tests, on a private Algorand network (node 5.1.2)

- `tests/local.mjs`: 20 checks, among them fourteen ways to rob or burn the fund, each refused by the rule itself. The puzzle is made easy there.
- `tests/pages.mjs`: 13 checks with real browser pages and the full puzzle: Solana dead, no payer on Solana, the fund empty. A sign-up took 7 seconds.
- The two transactions that `algo.js` writes were compared with Algorand's own library: 40 random pairs, the same bytes.
