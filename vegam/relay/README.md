# Market Ludo price relay

A tiny server that gives every Market Ludo (and Vegam) page live CoinGecko prices, every second, for the race that is running.

- It holds the CoinGecko key. The key never goes into a web page or this repository.
- It asks CoinGecko once a second, only while a race is running, and shares that one answer with every player.
- It answers only for the tokens of the race on the Vegam board, and only to Vegam's own pages, so it is not a general price feed (CoinGecko API terms 4.1.6).
- Vegam does not depend on it: when the relay is down, or the key expires, pages use CoinGecko's free feed (prices about once a minute).

One race uses about 180 CoinGecko calls (3 minutes, one call a second). CoinGecko's own prices change about every 3 seconds, sometimes every second, so asking faster gains nothing. The paid plan's 500,000 calls a month cover about 2,700 races (about 138 hours of racing). With no race running it makes no CoinGecko calls.

## Run it

Node 18 or newer, no packages:

```
CG_KEY_FILE=/etc/vegam/coingecko.key PORT=8790 node relay.js
```

It needs `../vegam-core.js` next to its folder, as in this repo.

| Setting | Default |
| --- | --- |
| `CG_KEY_FILE` | file holding the key (or `CG_KEY` with the key itself) |
| `PORT`, `HOST` | `8790`, `127.0.0.1` (put Caddy in front) |
| `ORIGINS` | `https://ch4itu.github.io,https://foreverarcade.ar.io` |
| `BOARD` | the devnet Vegam board |
| `ER` | `https://devnet-as.magicblock.app` |
| `EVERY_MS` | `3000` |

Paths: `/vegam/prices` for pages, `/vegam/health` for a quick check.

## On a server with Caddy (as a systemd service)

```
sudo mkdir -p /opt/vegam/relay /etc/vegam
sudo curl -fsSL https://raw.githubusercontent.com/ch4itu/Smaran/main/vegam/vegam-core.js -o /opt/vegam/vegam-core.js
sudo curl -fsSL https://raw.githubusercontent.com/ch4itu/Smaran/main/vegam/relay/relay.js -o /opt/vegam/relay/relay.js
sudo sh -c 'umask 077; cat > /etc/vegam/coingecko.key'    # paste the key, press Enter, then Ctrl-D
```

`/etc/systemd/system/vegam-relay.service`:

```
[Unit]
Description=Vegam price relay
After=network-online.target

[Service]
Environment=PORT=8790
ExecStart=/usr/bin/env node /opt/vegam/relay/relay.js
Restart=always
DynamicUser=yes
LoadCredential=coingecko.key:/etc/vegam/coingecko.key
Environment=CG_KEY_FILE=%d/coingecko.key

[Install]
WantedBy=multi-user.target
```

```
sudo systemctl daemon-reload && sudo systemctl enable --now vegam-relay
curl -s http://127.0.0.1:8790/vegam/health
```

In Caddy, inside the site block, before any login or auth rule so pages can reach it:

```
handle /vegam/* {
	reverse_proxy 127.0.0.1:8790
}
```
