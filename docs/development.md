# 本地开发

当前可运行应用位于 `frontend/`。以下全部命令均从该目录执行。

## 必要条件

- Node.js
- npm
- Docker
- Docker Compose

应用和 CMS 启动至少需要：

- `PAYLOAD_SECRET`
- `DATABASE_URI` 或 `DATABASE_URL`

环境模板：

- `frontend/.env.example`
- `frontend/ops/env/.env.local.mailpit.example`

## 启动

```bash
cd frontend
npm install
npm run docker:up:dev:db
npm run dev
```

默认地址：

- 前台：`http://localhost:3000`
- CMS：`http://localhost:3000/admin`
- API：`http://localhost:3000/api`
- Mailpit：`http://localhost:8025`（或 `frontend/.env` 中的 `MAILPIT_WEB_PORT`）

开发数据库编排位于 `frontend/ops/docker/compose.dev.yml`，包含 `proj_unihome_postgres` 与 `proj_unihome_mailpit`。PostgreSQL 使用由 `POSTGRES_VOLUME_NAME` 指定的 external Docker 卷，默认卷名为 `proj_unihome_frontend_postgres_data`；首次启动默认环境前需创建该卷，若需保留旧本地 CMS 数据则在 `frontend/.env` 指向原卷名。模板默认使用宿主机端口 `5432` 与 Mailpit 端口 `1025`/`8025`；当前环境应通过 `frontend/.env` 中的 `POSTGRES_HOST_PORT`、`MAILPIT_SMTP_PORT`、`MAILPIT_WEB_PORT` 覆盖，并保持 `DATABASE_URI` 与 SMTP 配置一致。

## 常用命令

```bash
cd frontend
npm run dev
npm run build
npm run start
npm run lint
npm run generate:types
npm run generate:importmap
```

CMS 检查、seed、发布、快照、备份、schema migration 和生产补丁命令均由 `frontend/package.json` 提供。详细约束见 `frontend/AGENTS.md`、`frontend/scripts/payload/README.md` 和 `docs/cms.md`。
