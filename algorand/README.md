# Smaran names on Algorand

The second list of names. A page uses it by itself when Solana cannot be reached, or when nobody there pays the fee of a new name (see `programs/door`). The player notices nothing: same name, same password, same key.

| File | What it is |
| --- | --- |
| `names.teal` | the list: one box for each name, with the owner's public key and the key locked with the password. No owner, no update, no delete |
| `fund.teal` | the rule of the fund: an account without a key that anybody can send ALGO to |
| `../login/algo.js` | the page's side, without any Algorand library |

## Why nobody can empty the fund

On Solana the fee is taken even when a transaction fails, so the fee money there can be burnt. On Algorand a group of transactions happens as a whole or not at all, and a refused one costs nothing. The fund's rule lets it pay only together with a call that makes a new name, and the list accepts that call only with a solved puzzle and a name that is new. Otherwise not one microALGO moves.

What a script *can* do is make real new names. So there are at most 40 in a day, and the puzzle gets harder with every three names in the same ten minutes.

## Cost

0.1149 ALGO for one name: 0.1129 stays as the deposit for its box, 0.002 is the network fee. At most 4.6 ALGO in a day. The list itself needs about 0.45 ALGO once.

## Limits

- Not on any public network yet. Off unless a page has `SMARAN_CONFIG.algorand = { app, fund, servers }`.
- 40 names in a day is little when many come at once. A script that takes all 40 each day shuts this way for that day.
- A name that stands only here is not known to the games' programs on MagicBlock: relics, profiles and their leaderboards do not find it. Games on Sākṣin need only the key.
- If Algorand does not answer while a name is made on Solana, the same name may come to stand on both lists with two owners. Then Solana's list is asked first, and the password decides who comes in.
- No outside review yet.

## Tests, on a private Algorand network (node 5.1.2)

- `tests/local.mjs`: 15 checks, among them fourteen ways to rob or burn the fund, each refused by the rule itself. The puzzle is made easy there.
- `tests/pages.mjs`: 10 checks with real browser pages and the full puzzle: Solana dead, no payer on Solana, the fund empty. A sign-up took 7 seconds.
- The two transactions that `algo.js` writes were compared with Algorand's own library: 40 random pairs, the same bytes.
