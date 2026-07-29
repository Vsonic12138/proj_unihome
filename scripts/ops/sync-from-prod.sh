#!/usr/bin/env bash
# Replace local CMS data with a synchronized copy from production.

set -euo pipefail

RED='\033[0;31m'
YELLOW='\033[1;33m'
GREEN='\033[0;32m'
NC='\033[0m'

log() { printf '%b\n' "${GREEN}[ops]${NC} $*"; }
warn() { printf '%b\n' "${YELLOW}[warning]${NC} $*" >&2; }
die() { printf '%b\n' "${RED}[error]${NC} $*" >&2; exit 1; }

usage() {
  cat <<'EOF'
Usage: bash scripts/ops/sync-from-prod.sh

Synchronizes production CMS data to the local environment after confirmation.

Options:
  -h, --help  Show this help message
EOF
}

while [ "$#" -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    *) die "Unknown argument: $1" ;;
  esac
done

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT_DIR"

warn 'Local CMS data will be overwritten with production data.'
read -r -p 'Type yes to continue: ' confirmation
[ "$confirmation" = 'yes' ] || die 'Synchronization cancelled.'

log 'Synchronizing production CMS data to local.'
npm run cms:sync:prod:local -- --yes
