#!/usr/bin/env bash
# Inspect production containers, storage, database connectivity, and application logs.

set -euo pipefail

RED='\033[0;31m'
YELLOW='\033[1;33m'
GREEN='\033[0;32m'
NC='\033[0m'
HOST="${OPS_HOST:-unibot_aliyun}"
SERVER_DIR="${OPS_SERVER_DIR:-/opt/proj_unihome}"

log() { printf '%b\n' "${GREEN}[ops]${NC} $*"; }
warn() { printf '%b\n' "${YELLOW}[warning]${NC} $*" >&2; }
die() { printf '%b\n' "${RED}[error]${NC} $*" >&2; exit 1; }

usage() {
  cat <<'EOF'
Usage: bash scripts/ops/check-server.sh [--host <ssh-host>]

Checks production container state, disk use, database connectivity, and recent app logs.

Options:
  --host <ssh-host>  SSH host alias (default: $OPS_HOST or unibot_aliyun)
  -h, --help         Show this help message
EOF
}

while [ "$#" -gt 0 ]; do
  case "$1" in
    --host) [ "$#" -ge 2 ] || die '--host requires a value'; HOST="$2"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) die "Unknown argument: $1" ;;
  esac
done

log "Checking production server ${HOST}."
ssh "$HOST" "SERVER_DIR='$SERVER_DIR' bash -s" <<'EOF'
set -euo pipefail

printf '\n==> Containers\n'
docker ps --filter 'name=^/proj_unihome_app$' --filter 'name=^/proj_unihome_postgres$'

printf '\n==> Disk usage\n'
df -h "$SERVER_DIR"

# Disk usage alert
USAGE_PCT=$(df "$SERVER_DIR" | awk 'NR==2 {gsub(/%/,"",$5); print $5}')
if [ "$USAGE_PCT" -ge 90 ]; then
  printf '\033[0;31m[CRITICAL] Disk usage at %s%%! Immediate cleanup required.\033[0m\n' "$USAGE_PCT" >&2
elif [ "$USAGE_PCT" -ge 80 ]; then
  printf '\033[1;33m[warning] Disk usage at %s%%, approaching limit.\033[0m\n' "$USAGE_PCT" >&2
else
  printf '\033[0;32mDisk usage at %s%%, OK.\033[0m\n' "$USAGE_PCT"
fi

printf '\n==> Database connectivity\n'
docker exec proj_unihome_app node -e "const net = require('net'); const url = new URL(process.env.DATABASE_URL); const socket = net.createConnection({ host: url.hostname, port: Number(url.port || 5432) }); socket.once('connect', () => { console.log('Database TCP connection succeeded.'); socket.end(); }); socket.once('error', (error) => { console.error('Database TCP connection failed:', error.message); process.exit(1); });"

printf '\n==> Recent application logs\n'
docker logs --tail 20 proj_unihome_app
EOF
