# Market Ludo price relay

A tiny server that gives every Market Ludo page live CoinGecko prices, every second, for the race that is running.

- It holds the CoinGecko key. The key never goes into a web page or this repository.
- It asks CoinGecko once a second, only while a race is running, and shares that one answer with every player.
- It answers only for the tokens of the race on the race board, and only to Market Ludo's own pages, so it is not a general price feed (CoinGecko API terms 4.1.6).
- Market Ludo does not depend on it: when the relay is down, or the key expires, pages use CoinGecko's free feed (prices about once a minute).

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
| `BOARD` | the devnet race board |
| `ER` | `https://devnet-as.magicblock.app` |
| `EVERY_MS` | `1000` |

Paths: `/vegam/prices` for pages, `/vegam/health` for a quick check.

## On the server, in one go (Deno, systemd, Caddy)

`setup-server.sh` does everything on an Ubuntu server with Caddy: Deno (uses the installed one or downloads it), the relay files, the key (root only), a `vegam-relay` service, its own Caddy site on port 8443 (existing sites and their login untouched; the Caddyfile is backed up and checked first), ufw, and a check from outside. Safe to run again.

From Windows, `setup-from-windows.bat` asks for the key, puts it on the server without showing it in any command, and runs the script over `ssh sabha`.

The game asks `https://play.lil.ooo:8443/vegam/prices`. On Deno the relay runs through `relay-deno.mjs` (same settings).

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
Description=Market Ludo price relay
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
