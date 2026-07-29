#!/usr/bin/env bash
# Show or follow the production application container logs.

set -euo pipefail

RED='\033[0;31m'
YELLOW='\033[1;33m'
GREEN='\033[0;32m'
NC='\033[0m'
HOST="${OPS_HOST:-unibot_aliyun}"
TAIL="${OPS_LOG_TAIL:-100}"
FOLLOW="${OPS_LOG_FOLLOW:-false}"

log() { printf '%b\n' "${GREEN}[ops]${NC} $*"; }
warn() { printf '%b\n' "${YELLOW}[warning]${NC} $*" >&2; }
die() { printf '%b\n' "${RED}[error]${NC} $*" >&2; exit 1; }

usage() {
  cat <<'EOF'
Usage: bash scripts/ops/logs-app.sh [--host <ssh-host>] [--tail <lines>] [--follow]

Shows production application logs. The default is the latest 100 lines.

Options:
  --host <ssh-host>  SSH host alias (default: $OPS_HOST or unibot_aliyun)
  --tail <lines>     Number of recent lines to show (default: 100)
  --follow           Stream logs continuously
  -h, --help         Show this help message
EOF
}

while [ "$#" -gt 0 ]; do
  case "$1" in
    --host) [ "$#" -ge 2 ] || die '--host requires a value'; HOST="$2"; shift 2 ;;
    --tail) [ "$#" -ge 2 ] || die '--tail requires a value'; TAIL="$2"; shift 2 ;;
    --follow) FOLLOW='true'; shift ;;
    -h|--help) usage; exit 0 ;;
    *) die "Unknown argument: $1" ;;
  esac
done

[[ "$TAIL" =~ ^[0-9]+$ ]] || die '--tail must be a non-negative integer'

if [ "$FOLLOW" = 'true' ]; then
  log "Following application logs on ${HOST}."
  exec ssh "$HOST" 'docker logs -f proj_unihome_app'
fi

log "Showing the latest ${TAIL} application log lines from ${HOST}."
ssh "$HOST" "docker logs --tail '$TAIL' proj_unihome_app"
