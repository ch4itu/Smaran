# Long Tail Derby

Five trending Solana tokens race for three minutes. You pick the one you think climbs the most. Live prices come from CoinGecko. Points only: no money, no stakes, nothing to buy.

Play: https://ch4itu.github.io/Smaran/derby/

## How a race goes

1. Someone presses **Start the next race**. Their page asks CoinGecko for Solana's trending pools and takes the top five tokens. Stable coins, SOL itself, pools under $25,000 of liquidity and pools under $100,000 of daily volume are left out, and no two tokens share a name.
2. The pick window is open for 45 seconds. Sign in with Smaran, tap a token, then press Pick. One pick per race.
3. The race runs for 3 minutes on a live chart: each token is a line, with its logo riding the end of it. The faint lines before the start show the last minutes of real trading from CoinGecko's minute data. CoinGecko's free prices change about once a minute, so the lines move in steps.
4. When the race ends, any open Derby page posts the finish prices. The token whose price rose the most (or fell the least) comes first.
5. The next race starts on its own a few seconds later while a signed-in player is watching.
6. Your page scores your pick: 1st place is 3 points, 2nd is 2, 3rd is 1. Three or more top-3 finishes in a row add 1 more each time. 30 points make you a Derby Champion.

## Who sets the prices, and how you can check them

The Derby program on Solana cannot read CoinGecko. So whoever starts or ends a race posts the prices their page got from CoinGecko, and the program records who did it. Every Derby page then checks those prices against CoinGecko itself and shows one of:

- "prices came from CoinGecko through your page" (your page posted them),
- "prices match CoinGecko, checked by your page" (within 5%),
- "prices differ from CoinGecko by up to X%",
- "not checked: this page was not open when they were posted".

A race nobody ends within 10 minutes of its finish is void: no points either way. There is no money in the game, so a wrong price can only move points.

The Derby keeper is optional. It is a small script (`keeper.js`) that starts and ends races on its own. Races it runs are marked "Started by the Derby keeper".

## CoinGecko

- `GET /networks/solana/trending_pools?include=base_token,quote_token` picks the runners.
- `GET /simple/networks/solana/token_price/{addresses}` gives the live and finish prices.
- `GET /networks/solana/tokens/multi/{addresses}?include=top_pools` gives each token's logo, name and main pool.
- `GET /networks/solana/pools/{pool}/ohlcv/minute` gives the minute-by-minute history drawn before the start.

Both are GeckoTerminal's free keyless API (api.geckoterminal.com/api/v2), called straight from the player's browser. There is no API key anywhere, so none can leak. Prices are stored on chain as whole units of 0.000000000001 USD. Data by CoinGecko.

## Solana and MagicBlock

- Program `51nuozr1tSJmnSpdePJEFb6Uxxh8xq5Ns3eoCCYaYQNz` on Solana Devnet ([source](../programs/derby/src/lib.rs), 10 host tests).
- One board account (a ring of the last 8 races) and 4 player groups (79 players each), all delegated to MagicBlock's public rollup, so picks are instant and free.
- Each player's first pick checks their username against the Smaran registry. The pick is signed by the player's own Smaran key. Players never hold SOL.
- The accounts are saved back to Solana at most once an hour, paid from their own reserve.

## Run it yourself

```
python3 login/build.py                       # inlines arcade.css, smaran.js and derby-core.js into index.html
node derby/keeper.js <program> <keypair file> --loop     # optional keeper
node derby/tests/derby-browser.js            # two new players, one real race on devnet
```

## Limits, plainly

- Prices are only as honest as the page that posted them. The game shows the check; it cannot enforce it.
- The keyless CoinGecko API is rate limited per address (about 10 quick calls, then a pause) and its prices refresh about once a minute. The page spaces its calls out and retries; races cannot usefully be shorter than a few minutes.
- This runs on Solana's test network, which can be reset.
- It is a game about short price moves, not advice.
