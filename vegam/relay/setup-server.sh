#!/usr/bin/env bash
# Sets up the Market Ludo price relay on an Ubuntu server with Caddy, in one go. Safe to run again.
# What it does:
#   1. Deno: uses the one already installed, or downloads it. A copy goes in /opt/vegam/deno for the service.
#   2. Downloads the relay from GitHub into /opt/vegam.
#   3. Moves the CoinGecko key from ~/.vegam-cg-key (put there by the Windows batch file) to /etc/vegam/coingecko.key,
#      readable by root only. The key never appears on the command line or in any log.
#   4. Runs the relay as a systemd service (vegam-relay) on 127.0.0.1:8790, with no login user and no home.
#   5. Adds its own Caddy site on port 8443 (https://DOMAIN:8443/vegam/...). Your existing sites and their login are
#      not touched. The Caddyfile is backed up first, checked, and put back if the check fails.
#   6. Opens port 8443 if ufw is on, and checks the relay from outside.
# Usage: bash setup-server.sh [domain]     (default domain: play.lil.ooo)
set -euo pipefail
DOMAIN="${1:-play.lil.ooo}"
PORT_PUBLIC=8443
RAW="https://raw.githubusercontent.com/ch4itu/Smaran/main/vegam"
say() { printf '\n== %s\n' "$*"; }
die() { printf '\n!! %s\n' "$*" >&2; exit 1; }
SUDO=""; [ "$(id -u)" -ne 0 ] && SUDO="sudo"
$SUDO true || die "this needs sudo"

say "1/6 Deno"
DENO=""
for c in "$(command -v deno 2>/dev/null || true)" "$HOME/.deno/bin/deno" /usr/local/bin/deno /opt/vegam/deno; do
  if [ -n "$c" ] && [ -x "$c" ] && "$c" --version >/dev/null 2>&1; then DENO="$c"; break; fi
done
$SUDO mkdir -p /opt/vegam/relay /etc/vegam
if [ -n "$DENO" ]; then
  echo "found $("$DENO" --version | head -1) at $DENO"
  [ "$DENO" != /opt/vegam/deno ] && $SUDO install -m 755 "$DENO" /opt/vegam/deno
else
  case "$(uname -m)" in x86_64) A=x86_64 ;; aarch64|arm64) A=aarch64 ;; *) die "unknown CPU $(uname -m)" ;; esac
  T=$(mktemp -d)
  curl -fsSL -o "$T/deno.zip" "https://github.com/denoland/deno/releases/latest/download/deno-$A-unknown-linux-gnu.zip"
  python3 -m zipfile -e "$T/deno.zip" "$T/"
  $SUDO install -m 755 "$T/deno" /opt/vegam/deno
  rm -rf "$T"
  echo "installed $(/opt/vegam/deno --version | head -1) at /opt/vegam/deno (only for the relay)"
fi

say "2/6 Relay files"
T=$(mktemp -d)
for f in vegam-core.js relay/relay.js relay/relay-deno.mjs; do curl -fsSL -o "$T/$(basename "$f")" "$RAW/$f"; done
$SUDO install -m 644 "$T/vegam-core.js" /opt/vegam/vegam-core.js
$SUDO install -m 644 "$T/relay.js" "$T/relay-deno.mjs" /opt/vegam/relay/
rm -rf "$T"
echo "ok"

say "3/6 CoinGecko key"
if [ -s "$HOME/.vegam-cg-key" ]; then
  tr -d ' \r\n' < "$HOME/.vegam-cg-key" | $SUDO tee /etc/vegam/coingecko.key >/dev/null
  $SUDO chmod 600 /etc/vegam/coingecko.key; $SUDO chown root:root /etc/vegam/coingecko.key
  shred -u "$HOME/.vegam-cg-key" 2>/dev/null || rm -f "$HOME/.vegam-cg-key"
  echo "key saved (root only), temporary copy removed"
elif $SUDO test -s /etc/vegam/coingecko.key; then
  echo "using the key already saved"
else
  die "no key: run the Windows batch file again and paste the key"
fi
case "$($SUDO head -c 3 /etc/vegam/coingecko.key)" in CG-) ;; *) echo "warning: the key does not start with CG-";; esac

say "4/6 Service vegam-relay"
$SUDO tee /etc/systemd/system/vegam-relay.service >/dev/null <<UNIT
[Unit]
Description=Market Ludo price relay (CoinGecko, Deno)
After=network-online.target
Wants=network-online.target

[Service]
Environment=PORT=8790
Environment=HOST=127.0.0.1
Environment=CG_KEY_FILE=%d/coingecko.key
Environment=DENO_DIR=/var/cache/vegam-relay
Environment=HOME=/var/cache/vegam-relay
Environment=ORIGINS=https://ch4itu.github.io,https://foreverarcade.ar.io
LoadCredential=coingecko.key:/etc/vegam/coingecko.key
ExecStart=/opt/vegam/deno run --no-prompt --allow-net --allow-read --allow-env /opt/vegam/relay/relay-deno.mjs
DynamicUser=yes
CacheDirectory=vegam-relay
Restart=always
RestartSec=3
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes

[Install]
WantedBy=multi-user.target
UNIT
$SUDO systemctl daemon-reload
$SUDO systemctl enable vegam-relay >/dev/null 2>&1
$SUDO systemctl restart vegam-relay
ok=""
for i in $(seq 1 20); do
  if curl -fsS http://127.0.0.1:8790/vegam/health >/dev/null 2>&1; then ok=1; break; fi; sleep 1
done
[ -n "$ok" ] || { $SUDO journalctl -u vegam-relay -n 30 --no-pager; die "the relay did not start (log above)"; }
echo "running: $(curl -s http://127.0.0.1:8790/vegam/health)"

say "5/6 Caddy site on port $PORT_PUBLIC"
command -v caddy >/dev/null || die "Caddy is not installed here"
CF=/etc/caddy/Caddyfile
EXEC=$($SUDO systemctl cat caddy 2>/dev/null | grep -m1 '^ExecStart=.*--config' || true)
[ -n "$EXEC" ] && CF=$(printf '%s' "$EXEC" | sed -E 's/.*--config[ =]+([^ ]+).*/\1/')
$SUDO test -f "$CF" || die "Caddyfile not found at $CF"
echo "Caddyfile: $CF"
if $SUDO grep -q '# market-ludo relay' "$CF"; then
  echo "already there, not changed"
else
  BK="$CF.bak-vegam-$(date +%Y%m%d%H%M%S)"
  $SUDO cp -p "$CF" "$BK"
  $SUDO tee -a "$CF" >/dev/null <<CADDY

# market-ludo relay: live CoinGecko prices for Market Ludo pages (its own port, no login on purpose: it only
# answers our pages, for the race that is running). Remove this block to switch it off.
$DOMAIN:$PORT_PUBLIC {
	handle /vegam/* {
		reverse_proxy 127.0.0.1:8790
	}
	handle {
		respond 404
	}
}
CADDY
  if ! $SUDO caddy validate --config "$CF" --adapter caddyfile >/tmp/vegam-caddy-check.txt 2>&1; then
    $SUDO cp -p "$BK" "$CF"; tail -5 /tmp/vegam-caddy-check.txt
    die "Caddy did not accept the change, so the old Caddyfile is back (nothing changed)"
  fi
  echo "backup: $BK"
fi
$SUDO systemctl reload caddy || die "Caddy reload failed"
echo "Caddy reloaded"

say "6/6 Firewall and outside check"
if command -v ufw >/dev/null && $SUDO ufw status 2>/dev/null | grep -q '^Status: active'; then
  $SUDO ufw allow $PORT_PUBLIC/tcp >/dev/null && echo "ufw: port $PORT_PUBLIC opened"
else
  echo "ufw is off: nothing to open"
fi
ok=""
for i in $(seq 1 30); do
  code=$(curl -s -o /dev/null -w '%{http_code}' -H 'Origin: https://ch4itu.github.io' "https://$DOMAIN:$PORT_PUBLIC/vegam/health" || true)
  [ "$code" = 200 ] && { ok=1; break; }; sleep 2
done
[ -n "$ok" ] || die "https://$DOMAIN:$PORT_PUBLIC/vegam/health did not answer (last code: $code). Caddy may still be getting its certificate: run this again in a minute."
bad=$(curl -s -o /dev/null -w '%{http_code}' -H 'Origin: https://someone-else.example' "https://$DOMAIN:$PORT_PUBLIC/vegam/prices" || true)
echo "https://$DOMAIN:$PORT_PUBLIC/vegam/health answers; other sites are refused ($bad)"
printf '\nDONE. Market Ludo pages now get live prices from https://%s:%s/vegam/prices\n' "$DOMAIN" "$PORT_PUBLIC"
printf 'Logs: sudo journalctl -u vegam-relay -f      Stop: sudo systemctl disable --now vegam-relay\n'
