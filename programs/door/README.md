# Smaran door

Lets somebody without any SOL make a name on **Solana itself**, with no rollup, no server and nobody online to help.

## How

Every Solana transaction needs an account that pays the fee, and a new player has none. So there are eight **doors**: nonce accounts of Solana's own System Program. Their private keys are public on purpose (`sha256("smaran-door|" + program + "|" + number)`), so any page can let a door pay.

Nobody can take money out of a door, not even with its key: the System Program does not move money out of an account that carries data, and a nonce account gives money back only to its authority. The authority is the fund's address, which has no key, and this program never signs for it.

A door holds five sign-ups' worth of fees (0.00005 SOL). This program fills it up again from one fund, `["smaran-door"]`, that anyone can send SOL to:

- in a transaction that also makes a new name (that costs the sender the sign-up puzzle), or
- once an hour, when anybody asks.

There is no withdraw. After the start nobody has special rights. At most 0.0292 SOL can leave the fund in a day: 0.01 for new names (0.00002 for one name), and 0.0192 for the hourly filling. Neither can use up the other's share.

## Cost

A sign-up is two signatures: 0.00001 SOL. The space for the names is paid once per group of 35 names, as before.

## What it cannot do

- **Somebody can burn the doors' money** by using them for fees of their own. They gain almost nothing, and the fund loses little, but while all doors are empty nobody without SOL can sign up. A program that burns them again after every fill can keep that up for as long as it runs. Then a sign-up needs somebody else who pays: the registry accepts any payer, but the pages have no way to ask for one yet. Signing in never needs a door.
- **It needs a public Solana server** that answers web pages. `baseUrls` in `SMARAN_CONFIG` takes several.
- **The registry's own limits stay:** 10 names in ten minutes and 40 a day for each group.
- No outside security review yet.

## Use

```js
SMARAN_CONFIG = { registryProgram: '...', door: '<door program>', baseUrls: ['https://...', 'https://...'] }
```

The registry's groups must be on Solana, not delegated to a rollup. So that nobody can send them back there and shut the door, only the admin may delegate them now (`programs/registry`). On Devnet the door below is the default; `door: null` switches it off. With another `registryProgram` and no `door` everything works as before, over the rollup.

## Tests

- `tests/local.js`: the door and the real registry together in litesvm, 32 checks, seven ways to steal among them.
- `login/tests/door-devnet.cjs`: real browser pages on Solana Devnet with MagicBlock blocked. 30 Dec 2026: a sign-up took 9 seconds, three at once took 22 to 64. Later runs took up to 165 seconds: each name already made in the same group within ten minutes doubles the puzzle for the next one, and the tests had filled some groups with four or five. That rule is the registry's own and was there before.

**Devnet:** program `9qWtcnFSRvQz47jrM2KDDq3kYj6RcBqtHUQFShDBfxT1`, fund `35X1qe6wuuV8KPML8nRuErJZ1egJH44iVS9tU2xBJZHx`.

Devnet rehearsal: program `EVz5F55Ln4fvDLGjjSfCHAabwXb6dFNdqV65LV6Mqv3Z`, fund `5xekQL1xHKUoKhjXpF7PM2VWHJxkBN4mcsPLE3x8HFwc`. Build: `cargo build-bpf` in this folder.
