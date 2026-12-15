# Vegam: market Ludo

Four trending Solana tokens race around a Ludo board for two minutes, moved by their live prices. You pick the one you think climbs the most. Prices come from CoinGecko. Points only: no money, no stakes, nothing to buy. You play with just a name and a password: no wallet, no crypto needed.

Play: https://ch4itu.github.io/Smaran/vegam/

(Vegam, వేగం, means speed. It was called Long Tail Derby during the first build; the old link still works.)

## How a race goes

1. A race starts with four tokens from CoinGecko's trending Solana pools, one per Ludo colour. Stable coins, SOL itself, pools under $25,000 of liquidity and pools under $100,000 of daily volume are left out, and no two tokens share a name.
2. You have 1 minute to pick. Tap a token, then press Pick. One pick per race.
3. The race runs for 2 minutes on a Ludo board. Each token's logo is its piece, standing as far from its start as its price has moved since the race opened: squares = 50 × (1 − e^(−|change| / 3%)), so small moves show clearly and big ones slow down near home. A rise moves it forward; a fall of about 0.8% or more sends it back to its yard. The piece furthest along is the token that has risen most, so the board and the result always agree. A CHART button shows the same race as price lines, with faint lines for the last minutes of real trading from CoinGecko's minute data. Live prices come every few seconds through a small [price relay](relay/README.md) that holds a CoinGecko key; when it is down, the page uses CoinGecko's free prices, which change about once a minute, and the corner of the chart counts down to the next move.
4. When the race ends, any open Vegam page posts the finish prices. The token whose price rose the most (or fell the least) comes first.
5. The next race starts on its own a few seconds later while a signed-in player is watching.

## What you win

| | |
| --- | --- |
| Every race | 1st place 3 points, 2nd 2, 3rd 1. A run of 3 or more top-3 finishes adds 1 more each time. |
| 1st race | Your racer flag on your player profile |
| 10 points | A racetrack plot in SmaranWorld, the town map shared by all the Smaran games |
| 20 points | A stable on your plot |
| 30 points | Vegam Champion: your own town in SmaranWorld and a crown on your profile |

Points are kept on Solana today. The SmaranWorld rewards are being built and will count every point earned from the start.

## Who sets the prices, and how you can check them

The Vegam program on Solana cannot read CoinGecko. So whoever starts or ends a race posts the prices their page got from CoinGecko, and the program records who did it. Every Vegam page then checks those prices against CoinGecko itself and shows one of:

- "prices: from CoinGecko through your page" (your page posted them),
- "prices match CoinGecko" (within 10%, checked in the first 45 seconds; these tokens move fast),
- "prices differ from CoinGecko by up to X%",
- "prices not checked by this page" (it was not open when they were posted).

A race nobody ends within 10 minutes of its finish is void: no points either way. There is no money in the game, so a wrong price can only move points.

The keeper is optional. It is a small script (`keeper.js`) that starts and ends races on its own. Races it runs are marked "Started by the Vegam keeper".

## CoinGecko

- `GET /networks/solana/trending_pools?include=base_token,quote_token` picks the runners.
- `GET /simple/networks/solana/token_price/{addresses}` gives the live and finish prices.
- `GET /networks/solana/tokens/multi/{addresses}?include=top_pools` gives each token's logo, name and main pool.
- `GET /networks/solana/pools/{pool}/ohlcv/minute` gives the minute-by-minute history drawn before the start.

These are GeckoTerminal's free keyless API (api.geckoterminal.com/api/v2), called straight from the player's browser. The optional relay uses the paid `/onchain/simple/networks/solana/token_price` endpoint with a key kept only on the server: no key is in this repository or in any page. Prices are stored on chain as whole units of 0.000000000001 USD. Data by CoinGecko.

## Solana and MagicBlock

- Program `51nuozr1tSJmnSpdePJEFb6Uxxh8xq5Ns3eoCCYaYQNz` on Solana Devnet ([source](../programs/derby/src/lib.rs), 10 host tests). Its on-chain names still say "derby", from the first build.
- One board account (a ring of the last 8 races) and 4 player groups (79 players each), all delegated to MagicBlock's public rollup, so picks are instant and free.
- Accounts come from Smaran: a name and a password make a Solana key in the browser, and the locked key is kept on Solana. Each player's first pick checks their name against the Smaran registry. Players never hold SOL.
- The accounts are saved back to Solana at most once an hour, paid from their own reserve.

## Run it yourself

```
python3 login/build.py                        # inlines arcade.css, smaran.js and vegam-core.js into index.html
node vegam/keeper.js <program> <keypair file> --loop      # optional keeper
node vegam/tests/vegam-browser.js             # two new players, one real race on devnet
```

## Limits, plainly

- Prices are only as honest as the page that posted them. The game shows the check; it cannot enforce it.
- The keyless CoinGecko API allows about 10 calls a minute per address and its prices refresh about once a minute. The page spaces its calls out and retries; races cannot usefully be shorter than a couple of minutes.
- This runs on Solana's test network, which can be reset.
- It is a game about short price moves, not advice.
