# 项目概览

## 当前结论

本仓库是预留多应用边界的工作区；当前只有 `frontend/` 一个可部署应用。该应用使用 Next.js 15 App Router 同时承载前台、Payload CMS v3 Admin 和 Payload API，PostgreSQL 16 存储 CMS 数据。

```text
浏览器
  │
  ▼
Nginx（生产环境）
  │
  ▼
frontend/ 中构建的 Next.js 服务
  ├─ /{locale}/*  前台页面
  ├─ /admin       Payload Admin
  └─ /api/*       Payload 与应用 API
                 │
                 ▼
            PostgreSQL
```

当前不包含独立 `backend/` 服务，也不将 Payload 从 `frontend/` 拆出。

## 路由与国际化

- 前台页面：`frontend/src/app/[locale]/...`。
- CMS 后台：`/admin`。
- Payload 与应用 API：`/api/*`。
- `next-intl` 启用 `zh`、`en`、`ja`；前台路由始终携带语言前缀。
- `frontend/src/middleware.ts` 排除 `/admin`、`/api`、`/_next` 和静态资源路径，不为其添加语言前缀。

## 应用目录

- `frontend/src/app/`：路由与页面。
- `frontend/src/components/`：前台组件。
- `frontend/src/payload/`：collections、globals、blocks 与 Admin 定制。
- `frontend/src/i18n/`：语言路由与请求配置。
- `frontend/src/lib/`：CMS 数据访问、SEO 与共享工具。
- `frontend/src/migrations/`：Payload schema migrations。
- `frontend/messages/`：前端文案 JSON 与部分 seed 输入。
- `frontend/scripts/`：CMS 检查、seed、发布、迁移、补丁、快照、备份和应用运维脚本。
- `frontend/ops/`：Docker、部署、远程操作与环境模板。
- `docs/`：跨应用架构和运维文档。

## CMS 结构

当前主要 collections：`users`、`mediaFolders`、`media`、`pages`、`productSeries`、`products`、`faq`、`caseStudies`、`news`、`tickets`。

当前 globals：`siteSettings`、`navigation`、`footer`。

站点页面内容、产品、案例、新闻、媒体、导航、页脚和工单均由 CMS 管理。
