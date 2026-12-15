# vegam: shared parts of Market Ludo

The game is **[Market Ludo](../market-ludo/README.md)**. "vegam" is only its internal name, kept for the Solana program and the code, so nothing on chain had to move. Players never see it.

| File | What it is |
| --- | --- |
| `vegam-core.js` | Reads the race board and players, calls CoinGecko, builds the program's instructions. Used by Market Ludo |
| `relay/` | The price relay on our server (paid CoinGecko key, prices every second), with its one-click setup |
| `setup.js`, `keeper.js` | Operator tools: create the board on devnet, and an optional keeper that opens and closes races |
| `index.html` | Sends old links to Market Ludo |

The program is in [`programs/vegam`](../programs/vegam).
