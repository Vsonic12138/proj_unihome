# 文档说明

`docs/` 保留跨应用架构和运维文档；当前应用源码、命令与部署配置位于 `../frontend/`。历史材料在 `archive/`。

## 当前主文档

- [维护交接](handover.md) 包含仓库迁移、运行环境、权限与验收清单。

- `overview.md`：系统架构、路由和应用边界。
- `repo-layout.md`：工作区结构与未来 `backend/` 边界。
- `development.md`：从 `frontend/` 启动本地开发环境。
- `deployment.md`：从 `frontend/` 执行的生产部署。
- `production-cms-patch-flow.md`：生产 CMS 数据补丁流程。
- `database.md`：数据库、备份、恢复和媒体权限。
- `mail-service.md`：工单邮件通知服务。
- `search-indexing.md`：搜索收录流程。
- `nginx-rate-limit.md`：Nginx 限流配置。
- `turnstile-ticket-verification.md`：工单 Turnstile 验证。
- `cms.md`：Payload CMS 结构与命令。

## 应用入口

- `../frontend/README.md`：应用启动。
- `../frontend/AGENTS.md`：开发、CMS、提交和部署规则。
- `../frontend/ops/env/.env.local.mailpit.example`：本地环境模板。
- `../frontend/ops/env/.env.production.example`：生产环境模板。

## 归档入口

- `archive/README.md`
