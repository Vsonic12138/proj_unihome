#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
cd "$ROOT_DIR"

PKG_DIR="proj-unihome-case-studies-schema-patch"
BUNDLE_NAME="proj-unihome-case-studies-schema-patch.tar.gz"
EXPECTED_DEPLOY_VERSION="${CASE_STUDIES_SCHEMA_EXPECTED_DEPLOY_VERSION:-1.36.3}"

log() {
  echo "==> $*"
}

die() {
  echo "[error] $*" >&2
  exit 1
}

need_cmd() {
  command -v "$1" >/dev/null 2>&1 || die "未找到命令: $1"
}

sha256_file() {
  local file="$1"
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$file" | awk '{print $1}'
    return 0
  fi
  if command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$file" | awk '{print $1}'
    return 0
  fi
  die "缺少 sha256sum/shasum，无法生成校验文件"
}

copy_path() {
  local src="$1"
  local dest="$PKG_DIR/$src"
  [ -e "$src" ] || die "缺少补丁包输入: $src"
  mkdir -p "$(dirname "$dest")"
  cp -a "$src" "$dest"
}

prepare_pkg_dir() {
  log "初始化案例排序 schema 补丁目录: $PKG_DIR"
  rm -rf "$PKG_DIR" "$BUNDLE_NAME"
  mkdir -p "$PKG_DIR"
}

assemble_pkg() {
  log "复制 schema migration 运行所需文件"

  copy_path "package.json"
  copy_path "package-lock.json"
  copy_path "payload.config.ts"
  copy_path "tsconfig.json"
  copy_path "scripts/payload/ops/migrate-case-studies-sort-order.ts"
  copy_path "src/migrations/20260721_020000_case_studies_sort_order.ts"
  copy_path "src/payload"
  copy_path "src/lib"
  copy_path "src/i18n"
  copy_path "src/payload-types.ts"

  cp "ops/deploy/run-case-studies-schema-patch.sh" "$PKG_DIR/run-case-studies-schema-patch.sh"
  chmod +x "$PKG_DIR/run-case-studies-schema-patch.sh"

  local version git_commit built_at
  version="$(node -p "require('./package.json').version")"
  git_commit="$(git rev-parse HEAD 2>/dev/null || echo "unknown")"
  built_at="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"

  cat > "$PKG_DIR/CASE_STUDIES_SCHEMA_PATCH_RELEASE.json" <<EOF
{
  "version": "${version}",
  "expectedDeployVersion": "${EXPECTED_DEPLOY_VERSION}",
  "gitCommit": "${git_commit}",
  "builtAtUtc": "${built_at}",
  "patchType": "schema-only",
  "migration": "20260721_020000_case_studies_sort_order",
  "writesContent": false,
  "writesMedia": false
}
EOF
}

write_checksums() {
  log "生成补丁文件校验和"
  : > "$PKG_DIR/SHA256SUMS"
  while IFS= read -r -d '' file; do
    [ "$file" = "$PKG_DIR/SHA256SUMS" ] && continue
    local rel
    rel="${file#"$PKG_DIR/"}"
    printf "%s  %s\n" "$(sha256_file "$file")" "$rel" >> "$PKG_DIR/SHA256SUMS"
  done < <(find "$PKG_DIR" -type f -print0 | sort -z)
}

pack_bundle() {
  log "压缩案例排序 schema 补丁"
  tar -czf "$BUNDLE_NAME" "$PKG_DIR"
  echo ""
  echo "补丁包构建完成: $ROOT_DIR/$BUNDLE_NAME"
  echo "服务器执行入口: $PKG_DIR/run-case-studies-schema-patch.sh"
}

main() {
  need_cmd cp
  need_cmd find
  need_cmd git
  need_cmd node
  need_cmd tar
  if ! command -v sha256sum >/dev/null 2>&1 && ! command -v shasum >/dev/null 2>&1; then
    die "缺少 sha256sum/shasum，无法生成校验文件"
  fi

  prepare_pkg_dir
  assemble_pkg
  write_checksums
  pack_bundle
}

main "$@"
