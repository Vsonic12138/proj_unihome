# CMS

Payload CMS 属于 `frontend/` 应用；Payload Admin 位于 `/admin`，API 位于 `/api/*`。所有 CMS 命令必须从 `frontend/` 执行。

## 内容结构

主要 collections：`users`、`mediaFolders`、`media`、`pages`、`productSeries`、`products`、`faq`、`caseStudies`、`news`、`tickets`。

主要 globals：`siteSettings`、`navigation`、`footer`。

## 常用命令

```bash
cd frontend

# 检查
npm run cms:check:db
npm run cms:check:pages
npm run cms:check:home
npm run cms:check:products

# 种子与发布
npm run cms:seed:base
npm run cms:seed:images
npm run cms:seed:cases
npm run cms:seed:news
npm run cms:publish:all
npm run cms:publish:pages
npm run cms:publish:products
npm run cms:publish:cases
npm run cms:publish:news

# 本地数据操作
npm run cms:snapshot:export
npm run cms:snapshot:restore
npm run cms:backup:local
npm run cms:local:patches
```

Schema 变更先创建并注册 migration，再执行 `npm run generate:types`；Admin 自定义组件变更还需执行 `npm run generate:importmap`。生产 CMS 数据写入必须遵循 `production-cms-patch-flow.md`，不得以全量 schema push 替代定向迁移。

## 工单提交

公开工单走 `POST /api/public/tickets`，通过 Turnstile、反垃圾和输入验证后写入 `tickets` collection，并按环境配置发送通知。修改该链路前阅读 `docs/turnstile-ticket-verification.md` 与 `docs/mail-service.md`。
