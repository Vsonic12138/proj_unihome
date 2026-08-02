#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVER_DIR="${SERVER_DIR:-$(cd "$SCRIPT_DIR/../.." && pwd)}"
DEPLOY_DIR="${DEPLOY_DIR:-$SERVER_DIR/deploy}"
ENV_FILE="${ENV_FILE:-$SERVER_DIR/shared/.env.production}"
RUNNER_IMAGE="${RUNNER_IMAGE:-node:20-bookworm-slim}"
INCLUDE_MEDIA_BACKUP="${INCLUDE_MEDIA_BACKUP:-true}"
PATCH_STATE=""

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

json_string_value() {
  local file="$1"
  local key="$2"
  [ -f "$file" ] || return 0
  sed -nE "s/^[[:space:]]*\"${key}\"[[:space:]]*:[[:space:]]*\"([^\"]*)\".*/\1/p" "$file" | head -n 1
}

json_boolean_value() {
  local file="$1"
  local key="$2"
  [ -f "$file" ] || return 0
  sed -nE "s/^[[:space:]]*\"${key}\"[[:space:]]*:[[:space:]]*(true|false).*/\1/p" "$file" | head -n 1
}

get_env_value() {
  local key="$1"
  local default_value="${2:-}"
  if [ ! -f "$ENV_FILE" ]; then
    echo "$default_value"
    return 0
  fi
  local line
  line="$(grep -E "^${key}=" "$ENV_FILE" | tail -n 1 || true)"
  if [ -z "$line" ]; then
    echo "$default_value"
    return 0
  fi
  echo "${line#*=}"
}

docker_network_name() {
  local network
  network="$(docker inspect proj_unihome_app --format '{{range $name, $_ := .NetworkSettings.Networks}}{{println $name}}{{end}}' 2>/dev/null | head -n 1 || true)"
  if [ -z "$network" ]; then
    network="$(docker inspect proj_unihome_postgres --format '{{range $name, $_ := .NetworkSettings.Networks}}{{println $name}}{{end}}' 2>/dev/null | head -n 1 || true)"
  fi
  echo "$network"
}

verify_checksums() {
  [ -f "$SCRIPT_DIR/SHA256SUMS" ] || die "补丁包缺少 SHA256SUMS"
  (
    cd "$SCRIPT_DIR"
    sha256sum --check --status SHA256SUMS
  ) || die "补丁包校验失败"
}

cmd_check() {
  need_cmd docker
  need_cmd sha256sum

  [ -d "$DEPLOY_DIR" ] || die "缺少部署目录: $DEPLOY_DIR"
  [ -f "$ENV_FILE" ] || die "缺少生产环境文件: $ENV_FILE"
  [ -f "$SCRIPT_DIR/CASE_STUDIES_SCHEMA_PATCH_RELEASE.json" ] || die "补丁包缺少发布元数据"
  [ -f "$DEPLOY_DIR/RELEASE.json" ] || die "缺少部署发布元数据: $DEPLOY_DIR/RELEASE.json"
  [ -f "$SCRIPT_DIR/package.json" ] || die "补丁包缺少 package.json"
  [ -f "$SCRIPT_DIR/package-lock.json" ] || die "补丁包缺少 package-lock.json"
  [ -f "$SCRIPT_DIR/payload.config.ts" ] || die "补丁包缺少 payload.config.ts"
  [ -f "$SCRIPT_DIR/scripts/payload/ops/migrate-case-studies-sort-order.ts" ] || die "补丁包缺少案例排序 migration 脚本"
  [ -f "$SCRIPT_DIR/src/migrations/20260721_020000_case_studies_sort_order.ts" ] || die "补丁包缺少案例排序 migration"
  [ -d "$SCRIPT_DIR/src/payload" ] || die "补丁包缺少 Payload schema"

  verify_checksums

  local app_status pg_status
  app_status="$(docker inspect -f '{{.State.Status}}' proj_unihome_app 2>/dev/null || true)"
  pg_status="$(docker inspect -f '{{.State.Status}}' proj_unihome_postgres 2>/dev/null || true)"
  [ "$app_status" = "running" ] || die "生产 app 容器未运行，当前状态: ${app_status:-missing}"
  [ "$pg_status" = "running" ] || die "生产 Postgres 容器未运行，当前状态: ${pg_status:-missing}"

  local db_user db_name
  db_user="$(get_env_value POSTGRES_USER "proj_unihome")"
  db_name="$(get_env_value POSTGRES_DB "proj_unihome")"
  docker exec proj_unihome_postgres pg_isready -U "$db_user" -d "$db_name" >/dev/null 2>&1 \
    || die "Postgres 未就绪"

  local network
  network="$(docker_network_name)"
  [ -n "$network" ] || die "无法解析生产 Docker network"

  local patch_version expected_deploy_version deploy_version patch_type writes_content writes_media
  patch_version="$(json_string_value "$SCRIPT_DIR/CASE_STUDIES_SCHEMA_PATCH_RELEASE.json" version)"
  expected_deploy_version="$(json_string_value "$SCRIPT_DIR/CASE_STUDIES_SCHEMA_PATCH_RELEASE.json" expectedDeployVersion)"
  patch_type="$(json_string_value "$SCRIPT_DIR/CASE_STUDIES_SCHEMA_PATCH_RELEASE.json" patchType)"
  writes_content="$(json_boolean_value "$SCRIPT_DIR/CASE_STUDIES_SCHEMA_PATCH_RELEASE.json" writesContent)"
  writes_media="$(json_boolean_value "$SCRIPT_DIR/CASE_STUDIES_SCHEMA_PATCH_RELEASE.json" writesMedia)"
  deploy_version="$(json_string_value "$DEPLOY_DIR/RELEASE.json" version)"

  [ "$patch_type" = "schema-only" ] || die "补丁类型不是 schema-only"
  [ "$writes_content" = "false" ] || die "补丁元数据声明会写入 CMS 内容"
  [ "$writes_media" = "false" ] || die "补丁元数据声明会写入媒体"
  [ -n "$patch_version" ] || die "补丁版本缺失"
  [ -n "$expected_deploy_version" ] || die "补丁预期部署版本缺失"
  [ "$deploy_version" = "$expected_deploy_version" ] || die "当前部署版本 ($deploy_version) 与补丁预期版本 ($expected_deploy_version) 不一致"

  local db_user db_name migration_exists column_exists version_column_exists
  db_user="$(get_env_value POSTGRES_USER "proj_unihome")"
  db_name="$(get_env_value POSTGRES_DB "proj_unihome")"
  migration_exists="$(docker exec proj_unihome_postgres psql -U "$db_user" -d "$db_name" -Atc "SELECT EXISTS (SELECT 1 FROM payload_migrations WHERE name = '20260721_020000_case_studies_sort_order');")"
  column_exists="$(docker exec proj_unihome_postgres psql -U "$db_user" -d "$db_name" -Atc "SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'case_studies' AND column_name = 'sort_order');")"
  version_column_exists="$(docker exec proj_unihome_postgres psql -U "$db_user" -d "$db_name" -Atc "SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = '_case_studies_v' AND column_name = 'version_sort_order');")"
  if [ "$migration_exists" = "t" ]; then
    if [ "$column_exists" != "t" ] || [ "$version_column_exists" != "t" ]; then
      die "案例排序 migration 已登记但 schema 不完整，停止以避免覆盖未知生产状态"
    fi
    PATCH_STATE="applied"
  elif [ "$column_exists" = "f" ] && [ "$version_column_exists" = "f" ]; then
    PATCH_STATE="pending"
  elif [ "$column_exists" = "t" ] && [ "$version_column_exists" = "t" ]; then
    # The target migration uses IF NOT EXISTS, so it can safely record a prior interrupted run.
    PATCH_STATE="record-missing"
  else
    die "案例排序 schema 处于部分状态，停止以避免覆盖未知生产状态"
  fi

  log "check 通过"
  echo "Patch version: $patch_version"
  echo "Expected deploy version: $expected_deploy_version"
  echo "Current deploy version: $deploy_version"
  echo "Docker network: $network"
  echo "Patch state: $PATCH_STATE"
}

run_backup() {
  log "创建生产数据库和媒体备份"
  if [ "$INCLUDE_MEDIA_BACKUP" = "true" ]; then
    (cd "$DEPLOY_DIR" && INCLUDE_MEDIA=true bash backup.sh run)
  else
    (cd "$DEPLOY_DIR" && bash backup.sh run)
  fi
}

cmd_backup() {
  cmd_check
  run_backup
}

cmd_apply() {
  cmd_check
  if [ "$PATCH_STATE" = "applied" ]; then
    log "案例排序 migration 已完成；不重复备份或执行"
    return
  fi
  run_backup
  local network database_uri
  network="$(docker_network_name)"
  database_uri="$(get_env_value DATABASE_URI "")"
  if [ -z "$database_uri" ]; then
    database_uri="$(get_env_value DATABASE_URL "")"
  fi
  [ -n "$database_uri" ] || die "DATABASE_URI / DATABASE_URL 未设置"

  log "执行案例排序 schema migration"
  docker run --rm \
    --network "$network" \
    --env-file "$ENV_FILE" \
    -e NODE_ENV=production \
    -e DATABASE_URI="$database_uri" \
    -e DATABASE_URL="$database_uri" \
    -e PAYLOAD_SCHEMA_PUSH=false \
    -v "$SCRIPT_DIR:/source:ro" \
    -w /tmp \
    "$RUNNER_IMAGE" \
    bash -lc 'set -euo pipefail
      workdir="$(mktemp -d)"
      cp -a /source/. "$workdir/"
      cd "$workdir"
      npm ci
      PAYLOAD_SCHEMA_PUSH=false node --import tsx/esm scripts/payload/ops/migrate-case-studies-sort-order.ts
    '

  log "验证案例排序 schema migration"
  local db_user db_name migration_exists column_exists version_column_exists
  db_user="$(get_env_value POSTGRES_USER "proj_unihome")"
  db_name="$(get_env_value POSTGRES_DB "proj_unihome")"
  migration_exists="$(docker exec proj_unihome_postgres psql -U "$db_user" -d "$db_name" -Atc "SELECT EXISTS (SELECT 1 FROM payload_migrations WHERE name = '20260721_020000_case_studies_sort_order');")"
  column_exists="$(docker exec proj_unihome_postgres psql -U "$db_user" -d "$db_name" -Atc "SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'case_studies' AND column_name = 'sort_order');")"
  version_column_exists="$(docker exec proj_unihome_postgres psql -U "$db_user" -d "$db_name" -Atc "SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = '_case_studies_v' AND column_name = 'version_sort_order');")"
  [ "$migration_exists" = "t" ] || die "案例排序 migration 记录缺失"
  [ "$column_exists" = "t" ] || die "case_studies.sort_order 缺失"
  [ "$version_column_exists" = "t" ] || die "_case_studies_v.version_sort_order 缺失"

  log "案例排序 schema migration 已完成；未修改 CMS 内容或媒体"
}

usage() {
  cat <<'EOF'
Usage:
  bash run-case-studies-schema-patch.sh check
  bash run-case-studies-schema-patch.sh backup
  bash run-case-studies-schema-patch.sh apply

Notes:
  - This is a one-time schema-only patch for the missing caseStudies sortOrder columns.
  - It only runs 20260721_020000_case_studies_sort_order.
  - It refuses to run unless the server version matches expectedDeployVersion.
  - apply creates a PostgreSQL and media backup before changing schema.
  - It never seeds news, writes page blocks, registers media, or enables PAYLOAD_SCHEMA_PUSH.
EOF
}

main() {
  local cmd="${1:-}"
  case "$cmd" in
    check) cmd_check ;;
    backup) cmd_backup ;;
    apply) cmd_apply ;;
    ""|-h|--help) usage ;;
    *) usage; die "未知命令: $cmd" ;;
  esac
}

main "$@"
