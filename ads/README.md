# Smaran Ads

What the billboards and base-wall banners in Yantram show, changed by the owner from a dashboard.

- **Dashboard:** `ads/index.html` (https://ch4itu.github.io/Smaran/ads/). Anyone can see the ads as players see
  them. Only the owner's Smaran account (`chaitu` on Devnet) can sign in to change them: edit, switch on or off,
  reorder, add (up to 8) or go back to the built-in ads, with a live preview of each billboard and banner.
- **Where they live:** one account per app in `programs/ads` (Devnet program
  `E2gPpQwqUQdWuqnZL1EQBAnAgtUaLtWyRqWxQKgZkKD8`; Yantram's account `6qFyEspTymohN1Th3Eh9dFAhxFpoYiyjfcv7RwMCA2zm`),
  on MagicBlock's rollup, so saving needs no SOL. Each save is saved to Solana from the account's own reserve.
- **Only the owner:** the owner's key is built into the program and written into each ads account. A change is sent
  in parts (staged), then published in one step that the program checks against the SHA-256 of the whole change, so
  a game never shows half of it.
- **Words and colours only:** no pictures, no links. `ads/ads.js` checks and trims everything read from the account,
  and draws the billboards and banners for both the game and the dashboard preview.
- **Where they show:** the dashboard says it under the app picker. SmaranWorld's ads also show in Svarga, on its 25
  billboards and 10 airships.
- **In the game:** `yantram/billboards.js` reads the account when the page opens and before each new battle (if a
  minute has passed). Empty or unreadable means the built-in ads.
- **Setup (once per app, by the operator):** `node programs/ads/setup.js <program> <operator keypair> <app id>`.
- **Tests:** `cargo test --manifest-path programs/ads/Cargo.toml` from outside `programs/` (6 tests: staged parts must
  fit, publish only what was staged, a shorter change clears the old tail, the layout, the owner key).
  `ads/test-ads-browser.js` runs the dashboard and Yantram end to end on Devnet against a throwaway copy of the
  program built with `--features test-owner`, whose owner is a test account.
