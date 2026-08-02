# UniHome Frontend

此目录是当前唯一可部署应用。Next.js 15 App Router 同时承载多语言前台、Payload CMS Admin（`/admin`）和 Payload API（`/api/*`）；PostgreSQL 存储 CMS 数据。

## 本地开发

```bash
npm install
npm run docker:up:dev:db
npm run dev
```

默认地址：

- 前台：`http://localhost:3000`
- CMS：`http://localhost:3000/admin`
- API：`http://localhost:3000/api`
- Mailpit：`http://localhost:8025`

启动至少需要 `PAYLOAD_SECRET` 与 `DATABASE_URI` 或 `DATABASE_URL`。环境模板：`.env.example`、`ops/env/.env.local.mailpit.example`、`ops/env/.env.production.example`。

开发、CMS、迁移、部署和提交规则见 `AGENTS.md`；跨应用架构与运维文档在父目录 `../docs/`。
