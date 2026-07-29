#!/usr/bin/env bash
# Create a backup on the production server, optionally including media files.

set -euo pipefail

RED='\033[0;31m'
YELLOW='\033[1;33m'
GREEN='\033[0;32m'
NC='\033[0m'
HOST="${OPS_HOST:-unibot_aliyun}"
SERVER_DIR="${OPS_SERVER_DIR:-/opt/proj_unihome}"
WITH_MEDIA="${OPS_WITH_MEDIA:-false}"

log() { printf '%b\n' "${GREEN}[ops]${NC} $*"; }
warn() { printf '%b\n' "${YELLOW}[warning]${NC} $*" >&2; }
die() { printf '%b\n' "${RED}[error]${NC} $*" >&2; exit 1; }

usage() {
  cat <<'EOF'
Usage: bash scripts/ops/backup-remote.sh [--host <ssh-host>] [--with-media]

Creates a production backup on the remote server.

Options:
  --host <ssh-host>  SSH host alias (default: $OPS_HOST or unibot_aliyun)
  --with-media       Include production media files in the backup
  -h, --help         Show this help message
EOF
}

while [ "$#" -gt 0 ]; do
  case "$1" in
    --host) [ "$#" -ge 2 ] || die '--host requires a value'; HOST="$2"; shift 2 ;;
    --with-media) WITH_MEDIA='true'; shift ;;
    -h|--help) usage; exit 0 ;;
    *) die "Unknown argument: $1" ;;
  esac
done

log "Starting remote backup on ${HOST}."
if [ "$WITH_MEDIA" = 'true' ]; then
  warn 'Including media files in the backup; this may take longer.'
  ssh "$HOST" "cd '$SERVER_DIR/deploy' && INCLUDE_MEDIA=true bash backup.sh run"
else
  ssh "$HOST" "cd '$SERVER_DIR/deploy' && bash backup.sh run"
fi
log 'Remote backup completed successfully.'
