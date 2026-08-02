#!/usr/bin/env bash
# Deploy the latest application update to the production server.

set -euo pipefail

RED='\033[0;31m'
YELLOW='\033[1;33m'
GREEN='\033[0;32m'
NC='\033[0m'
HOST="${OPS_HOST:-unibot_aliyun}"

log() { printf '%b\n' "${GREEN}[ops]${NC} $*"; }
warn() { printf '%b\n' "${YELLOW}[warning]${NC} $*" >&2; }
die() { printf '%b\n' "${RED}[error]${NC} $*" >&2; exit 1; }

usage() {
  cat <<'EOF'
Usage: bash scripts/ops/deploy-app.sh [--host <ssh-host>]

Deploys an application update to production.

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

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT_DIR"

log "Deploying application update to ${HOST}."
bash ops/deploy/remote/aliyun-deploy.sh --host "$HOST" --mode update
