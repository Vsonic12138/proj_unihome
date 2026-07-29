#!/usr/bin/env bash
# Initialize production from a full deployment bundle after a protected backup.

set -euo pipefail

RED='\033[0;31m'
YELLOW='\033[1;33m'
GREEN='\033[0;32m'
NC='\033[0m'
HOST="${OPS_HOST:-unibot_aliyun}"
SERVER_DIR="${OPS_SERVER_DIR:-/opt/proj_unihome}"
SKIP_BACKUP="${OPS_SKIP_BACKUP:-false}"

log() { printf '%b\n' "${GREEN}[ops]${NC} $*"; }
warn() { printf '%b\n' "${YELLOW}[warning]${NC} $*" >&2; }
die() { printf '%b\n' "${RED}[error]${NC} $*" >&2; exit 1; }

usage() {
  cat <<'EOF'
Usage: bash scripts/ops/deploy-init.sh [--host <ssh-host>] [--skip-backup]

Runs a full production initialization. This overwrites production database and media.

Options:
  --host <ssh-host>  SSH host alias (default: $OPS_HOST or unibot_aliyun)
  --skip-backup      Do not create the protected remote backup first
  -h, --help         Show this help message
EOF
}

while [ "$#" -gt 0 ]; do
  case "$1" in
    --host) [ "$#" -ge 2 ] || die '--host requires a value'; HOST="$2"; shift 2 ;;
    --skip-backup) SKIP_BACKUP='true'; shift ;;
    -h|--help) usage; exit 0 ;;
    *) die "Unknown argument: $1" ;;
  esac
done

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT_DIR"

printf '%b\n' "${RED}[danger] This will overwrite the production database and media on ${HOST}.${NC}" >&2
read -r -p 'Type YES to continue: ' confirmation
[ "$confirmation" = 'YES' ] || die 'Initialization cancelled.'

if [ "$SKIP_BACKUP" = 'false' ]; then
  log "Creating remote backup including media on ${HOST}."
  ssh "$HOST" "cd '$SERVER_DIR/deploy' && INCLUDE_MEDIA=true bash backup.sh run" \
    || die 'Remote backup failed; initialization was not started.'
else
  warn 'Remote backup skipped by --skip-backup.'
fi

log "Starting full initialization on ${HOST}."
bash ops/deploy/remote/aliyun-deploy.sh --host "$HOST" --mode init
