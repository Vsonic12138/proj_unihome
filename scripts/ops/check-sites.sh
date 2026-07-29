#!/usr/bin/env bash
# Check HTTP accessibility of all Nginx-hosted sites on the production server.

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
Usage: bash scripts/ops/check-sites.sh [--host <ssh-host>]

Checks HTTP status of all Nginx-hosted sites from the server itself.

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

log "Checking site accessibility from server ${HOST}."

# Sites to check: name, url
declare -A SITES
SITES=(
  [主站]='https://unitc.cn'
  [CMS后台]='https://cms.unitc.cn'
  [维基]='https://wiki.unitc.cn'
  [鼠标授权]='https://mouselicense.unitc.cn'
)

PASS=0
FAIL=0

for name in "${!SITES[@]}"; do
  url="${SITES[$name]}"
  status=$(ssh "$HOST" "curl -s -o /dev/null -w '%{http_code}' --max-time 10 '$url'" 2>/dev/null || echo '000')

  if [ "$status" = '200' ]; then
    printf '%b %-10s %b %s\n' "${GREEN}[${status}]${NC}" "$name" "${GREEN}OK${NC}" "$url"
    PASS=$((PASS + 1))
  elif [ "$status" = '301' ] || [ "$status" = '302' ]; then
    printf '%b %-10s %b %s (redirect)\n' "${YELLOW}[${status}]${NC}" "$name" "${YELLOW}WARN${NC}" "$url"
    PASS=$((PASS + 1))
  else
    printf '%b %-10s %b %s\n' "${RED}[${status}]${NC}" "$name" "${RED}FAIL${NC}" "$url"
    FAIL=$((FAIL + 1))
  fi
done

echo ''
log "Result: ${GREEN}${PASS} passed${NC}, ${RED}${FAIL} failed${NC} (total: $((PASS + FAIL)))"

[ "$FAIL" -eq 0 ] || die "${FAIL} site(s) returned unexpected status codes."
