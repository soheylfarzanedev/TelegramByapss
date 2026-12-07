#!/usr/bin/env bash
# Sets up a Telegram MTProto proxy (mtg, fake-TLS) with Docker on a VPS that
# can reach Telegram (outside Iran). Prints a tg://proxy link for the Telegram app.
#
#   sudo ./install.sh                         # port 443, domain front: cloudflare.com
#   sudo ./install.sh --port 8443 --domain www.google.com
#   ./install.sh --dry-run --ip 203.0.113.10  # only print the config and link, change nothing
set -euo pipefail

PORT=443
DOMAIN=cloudflare.com
IP=""
DRY_RUN=0
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

usage() {
  sed -n '2,8p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
}

while [ $# -gt 0 ]; do
  case "$1" in
    --port) PORT="${2:-}"; shift 2 ;;
    --domain) DOMAIN="${2:-}"; shift 2 ;;
    --ip) IP="${2:-}"; shift 2 ;;
    --dry-run) DRY_RUN=1; shift ;;
    -h | --help) usage; exit 0 ;;
    *) echo "Unknown option: $1" >&2; usage >&2; exit 1 ;;
  esac
done

if ! [[ "$PORT" =~ ^[0-9]+$ ]] || [ "$PORT" -lt 1 ] || [ "$PORT" -gt 65535 ]; then
  echo "Invalid port: $PORT" >&2
  exit 1
fi
if ! [[ "$DOMAIN" =~ ^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$ ]]; then
  echo "Invalid domain: $DOMAIN" >&2
  exit 1
fi

# Fake-TLS secret: "ee" + 16 random bytes + the front domain, all in hex.
generate_secret() {
  local random domain_hex
  random="$(openssl rand -hex 16)"
  domain_hex="$(printf '%s' "$DOMAIN" | od -An -tx1 | tr -d ' \n')"
  printf 'ee%s%s' "$random" "$domain_hex"
}

detect_ip() {
  local ip
  for url in https://api.ipify.org https://ifconfig.me https://icanhazip.com; do
    ip="$(curl -fsS --max-time 5 "$url" 2>/dev/null | tr -d '[:space:]')" || continue
    if [[ "$ip" =~ ^[0-9a-fA-F.:]+$ ]]; then
      printf '%s' "$ip"
      return 0
    fi
  done
  return 1
}

ensure_docker() {
  if command -v docker >/dev/null 2>&1; then return 0; fi
  echo "Docker is not installed. Installing it with the official script (https://get.docker.com)..."
  curl -fsSL https://get.docker.com | sh
}

SECRET="$(generate_secret)"

if [ -z "$IP" ]; then
  if [ "$DRY_RUN" -eq 1 ]; then
    IP="YOUR_SERVER_IP"
  else
    IP="$(detect_ip)" || { echo "Could not detect the public IP. Pass it with --ip." >&2; exit 1; }
  fi
fi

CONFIG="secret = \"$SECRET\"
bind-to = \"0.0.0.0:3128\"
"

if [ "$DRY_RUN" -eq 0 ]; then
  ensure_docker
  printf '%s' "$CONFIG" >"$DIR/config.toml"
  # The container may run as another user, so it must be able to read the config.
  chmod 644 "$DIR/config.toml"
  printf 'MTG_PORT=%s\n' "$PORT" >"$DIR/.env"
  (cd "$DIR" && docker compose up -d --force-recreate)
else
  echo "--- dry run: nothing was written or started ---"
  printf '%s\n' "$CONFIG"
fi

echo
echo "Telegram proxy link (open it on your phone or computer, or send it to friends):"
echo "  tg://proxy?server=$IP&port=$PORT&secret=$SECRET"
echo "  https://t.me/proxy?server=$IP&port=$PORT&secret=$SECRET"
echo
echo "Keep the secret private. Anyone who has this link can use your proxy."
if [ "$DRY_RUN" -eq 0 ]; then
  echo "Make sure TCP port $PORT is open in your server firewall."
fi
