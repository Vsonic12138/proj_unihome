#!/usr/bin/env bash

set -euo pipefail

HOST="unibot_aliyun"
SERVER_DIR="/opt/proj_unihome"
APPLY="false"
EXPECTED_DEPLOY_VERSION="${CASE_STUDIES_SCHEMA_EXPECTED_DEPLOY_VERSION:-1.36.3}"
BUNDLE_NAME="proj-unihome-case-studies-schema-patch.tar.gz"
PKG_DIR="proj-unihome-case-studies-schema-patch"

usage() {
  cat <<'EOF'
Usage:
  bash ops/deploy/remote/aliyun-case-studies-schema-patch.sh \
    [--host <ssh-host>] [--server-dir <dir>] \
    [--expected-deploy-version <version>] [--apply]

Notes:
  - Without --apply, this script builds and uploads the schema-only patch bundle.
  - With --apply, it runs check, backup, and the caseStudies sort-order migration on the server.
  - The patch is intended for a server currently running the expected old application version.
  - The application update must be deployed only after the schema patch succeeds.
EOF
}

parse_args() {
  while [ "$#" -gt 0 ]; do
    case "$1" in
      --host)
        HOST="${2:-}"
        shift 2
        ;;
      --server-dir)
        SERVER_DIR="${2:-}"
        shift 2
        ;;
      --expected-deploy-version)
        EXPECTED_DEPLOY_VERSION="${2:-}"
        shift 2
        ;;
      --apply)
        APPLY="true"
        shift
        ;;
      -h|--help)
        usage
        exit 0
        ;;
      *)
        echo "[error] Unknown arg: $1" >&2
        exit 1
        ;;
    esac
  done

  [ -n "$HOST" ] || { echo "[error] --host 不能为空" >&2; exit 1; }
  [ -n "$SERVER_DIR" ] || { echo "[error] --server-dir 不能为空" >&2; exit 1; }
  [ -n "$EXPECTED_DEPLOY_VERSION" ] || {
    echo "[error] --expected-deploy-version 不能为空" >&2
    exit 1
  }
}

remote() {
  ssh "$HOST" "$@"
}

main() {
  parse_args "$@"

  local version patch_id remote_patch_dir
  version="$(node -p "require('./package.json').version")"
  patch_id="case-studies-schema-v${version}-$(date -u +"%Y%m%d%H%M%S")"
  remote_patch_dir="$SERVER_DIR/cms-patches/$patch_id"

  echo "==> Build caseStudies schema-only patch bundle"
  CASE_STUDIES_SCHEMA_EXPECTED_DEPLOY_VERSION="$EXPECTED_DEPLOY_VERSION" \
    npm run cms:patch:case-studies-schema

  echo "==> Prepare remote patch dir: $HOST:$remote_patch_dir"
  remote "set -euo pipefail
    mkdir -p \"$remote_patch_dir\"
  "

  echo "==> Upload caseStudies schema-only patch bundle"
  scp "$BUNDLE_NAME" "$HOST:$remote_patch_dir/$BUNDLE_NAME"

  echo "==> Extract caseStudies schema-only patch bundle"
  remote "set -euo pipefail
    cd \"$remote_patch_dir\"
    rm -rf \"$PKG_DIR\"
    tar -xzf \"$BUNDLE_NAME\"
    test -f \"$PKG_DIR/CASE_STUDIES_SCHEMA_PATCH_RELEASE.json\"
    test -x \"$PKG_DIR/run-case-studies-schema-patch.sh\" || chmod +x \"$PKG_DIR/run-case-studies-schema-patch.sh\"
  "

  if [ "$APPLY" = "true" ]; then
    echo "==> Check, backup, and apply caseStudies schema-only patch"
    remote "set -euo pipefail
      cd \"$remote_patch_dir/$PKG_DIR\"
      SERVER_DIR=\"$SERVER_DIR\" bash run-case-studies-schema-patch.sh apply
    "
  else
    echo ""
    echo "[ok] 案例排序 schema 补丁已上传，未执行。"
    echo "服务器路径: $remote_patch_dir/$PKG_DIR"
    echo "执行检查:"
    echo "  cd $remote_patch_dir/$PKG_DIR"
    echo "  SERVER_DIR=$SERVER_DIR bash run-case-studies-schema-patch.sh check"
    echo "执行补丁（会先备份 DB 和 media）:"
    echo "  SERVER_DIR=$SERVER_DIR bash run-case-studies-schema-patch.sh apply"
    echo "应用 schema 补丁成功后，再执行应用版本更新。"
  fi
}

main "$@"
