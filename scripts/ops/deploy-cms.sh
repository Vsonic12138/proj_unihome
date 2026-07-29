#!/usr/bin/env bash
# Build, upload, and optionally apply a CMS data patch in production.

set -euo pipefail

RED='\033[0;31m'
YELLOW='\033[1;33m'
GREEN='\033[0;32m'
NC='\033[0m'
HOST="${OPS_HOST:-unibot_aliyun}"
APPLY="${OPS_CMS_APPLY:-true}"

log() { printf '%b\n' "${GREEN}[ops]${NC} $*"; }
warn() { printf '%b\n' "${YELLOW}[warning]${NC} $*" >&2; }
die() { printf '%b\n' "${RED}[error]${NC} $*" >&2; exit 1; }

usage() {
  cat <<'EOF'
Usage: bash scripts/ops/deploy-cms.sh [--host <ssh-host>] [--no-apply]

Builds and uploads a CMS patch, then applies it by default.

Options:
  --host <ssh-host>  SSH host alias (default: $OPS_HOST or unibot_aliyun)
  --no-apply         Upload only; do not apply the patch on the server
  -h, --help         Show this help message
EOF
}

while [ "$#" -gt 0 ]; do
  case "$1" in
    --host) [ "$#" -ge 2 ] || die '--host requires a value'; HOST="$2"; shift 2 ;;
    --no-apply) APPLY='false'; shift ;;
    -h|--help) usage; exit 0 ;;
    *) die "Unknown argument: $1" ;;
  esac
done

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT_DIR"

warn 'Confirm the corresponding application version has already been deployed before applying this CMS patch.'
log "Building and uploading CMS patch to ${HOST}."

args=(--host "$HOST")
if [ "$APPLY" = 'true' ]; then
  args+=(--apply)
fi
bash ops/deploy/remote/aliyun-cms-patch.sh "${args[@]}"
