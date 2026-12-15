# Market Ludo

**Play:** [ch4itu.github.io/Smaran/market-ludo](https://ch4itu.github.io/Smaran/market-ludo/)

Ludo moved by live prices. Four trending Solana tokens from CoinGecko race round a 3D Ludo board, one token per colour. No dice: each token's price change since the start moves its pawn. Like real Ludo, every pawn starts on its own start square: when its coin goes up it walks towards home (about 15 squares for every 1%), and when the coin is down it waits at the start. A live chart under the board shows every token's line. No money, only points.

## How a race goes

- **Pick (1 minute).** Tap a token to start a race with it. Other players have the rest of the minute to join with a free token. One player per token. Tokens nobody takes race as bots.
- **Race (2 minutes).** Live prices move the pawns.
- **Your own times.** Under **Advanced** in the lobby, whoever starts a race can set from 10 seconds to 2 minutes to join and from 20 seconds to 5 minutes of racing (the program allows up to 15 minutes to join and an hour in all). Everyone who joins plays by that race's times.
- **Finish.** Finish prices from CoinGecko are written on Solana. The token that climbed most wins. Points: 3 for 1st, 2 for 2nd, 1 for 3rd. Points build a town in SmaranWorld.

## Relics

Three achievements each earn one relic, drawn with MagicBlock VRF by the shared relic program ([`programs/play`](../programs/play/README.md)), the same one as Magic Over's and Ludo Freeflow's:

- **Market Winner:** win a race.
- **Hot Streak:** finish in the top 3 three races in a row.
- **Market Champion:** reach 30 points.

After the race the page saves the player's record to Solana, the relic program checks the achievement from that saved copy on MagicBlock's private rollup, and VRF draws the relic. It belongs to the player, shows in every Smaran game, and can be given away. A player's first relic also gives them a village in [SmaranWorld](../smaranworld/README.md), theirs for good, even if the relic is given away or the password is lost. The game points there with a quiet link after each race. No money is involved.

Sign-in is Smaran: a name and a password. No wallet, no seed phrase, no SOL.

## How it is built

| Part | Where |
|---|---|
| Page | `index.html`, one file that runs from any static host or from disk |
| Source | `app/src/`, a copy of [Ludo 3D](../ludo-freeflow-3d/README.md)'s table (React and three.js) with the market race added |
| Market race | `app/src/market.ts` and `app/src/MarketPanel.tsx` |
| Chain reads, CoinGecko calls | `../vegam/vegam-core.js` |
| Program | `programs/vegam` (one player per token, owners and prices on chain), on MagicBlock's rollup |
| Live prices every few seconds | `../vegam/relay` (a paid CoinGecko key on our server; the key never reaches the page). Without it, CoinGecko's free feed |

Build: `cd market-ludo/app && node build.mjs`. It uses the same packages as Ludo 3D (`app/node_modules` can be a link to `../../ludo-freeflow-3d/app/node_modules`). This writes `../index.html` and then runs `login/build.py` to add sign-in.

Prices powered by [CoinGecko API](https://www.coingecko.com/en/api/?utm_source=vegam&utm_medium=referral).

## Tests

- `tests/market-browser.js`: two new players on phone-sized screens play a full race on the devnet rollup. It checks one player per token, bots, live prices through the relay (`VEGAM_RELAY`), finish prices and scoring.
