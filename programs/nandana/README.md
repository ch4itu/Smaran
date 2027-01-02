# Nandana and Naraka on MagicBlock

One small program for two places in Svarga: **Nandana**, a garden where everybody can have a plot, and **Naraka** below it, a trip with a lamp for two to
four friends. Going down alone needs no program and no sign-in.

**In plain words.** You sign in with your Smaran name, take a plot, sow, water, harvest, and bring the kitchen what it asks for each day. Plants go on growing
when nobody is there, because what has grown is worked out from the clock when somebody looks. No server and no timer runs for it. Nothing dies: a dry plant
waits, and after twelve hours away the gardener waters for you. A plot nobody comes to for two weeks is for somebody else.

**For developers.** The rules are in `src/rules.rs`, on plain bytes. `src/lib.rs` holds the accounts, MagicBlock and the way home; its first lines list every
instruction. The page is `svarga/nandana/`: `chain.js` reads the accounts and signs, `view.js` is the garden, `below.js` and `trip.js` are Naraka.

| Account | Size | Saved to Solana |
|---|---|---|
| the garden (255) | 10,212 | at most once a UTC day, from its own reserve of 0.03 SOL (30 saves at MagicBlock's announced 0.001) |
| more gardens (240 to 253) | 10,212 each | as the garden. Made when they are needed: `setup.js --gardens=4` |
| words and news (254) | 5,552 | never, and wiped before the account could go back |
| eight parties (0 to 7) | 640 each | never |

- **If MagicBlock stops for good,** anybody can bring the garden home to Solana with its last save, without a key: RequestHome, then ReturnHome, as in `programs/play`.
  These two are taken over from there and were not tried again with this program.
- **Names.** Players say their Smaran name; only letters a Smaran name can have are accepted, and pages show it only once the registry confirms it.
- **What is not checked:** where somebody stands in Naraka. Who lies about their own steps cheats only their own party. Lamps and coins are worth nothing outside the game.
- **Limits:** in each garden 21 plots and 80 farmers remembered (then the one without a plot who has been away longest is forgotten), eight parties at once.
- **When the reserve runs low** (fewer than 10 saves), anybody may hand the garden back to Solana (instruction 3) and lend it again with a filled reserve (instruction 1).

Build: `cargo build-bpf` in this folder. Tests: `cd /tmp && cargo test --manifest-path <repo>/programs/nandana/Cargo.toml` (12 tests, one with 200,000 random moves).
Devnet: `FAs9E1QcPzTtdRKVNMfT6dFEc4EcHjwndn7ptBGpvbEA`. Accounts: `node programs/nandana/setup.js <network.json> <funded key>`.
Measured on Devnet, 1 January 2027: the program about 0.15 SOL, its ten accounts with the reserve 0.117 SOL.
