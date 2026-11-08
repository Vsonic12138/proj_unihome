# CMS

Payload CMS 属于 `frontend/` 应用；Payload Admin 位于 `/admin`，API 位于 `/api/*`。所有 CMS 命令必须从 `frontend/` 执行。

## 内容结构

主要 collections：`users`、`mediaFolders`、`media`、`pages`、`productSeries`、`products`、`faq`、`caseStudies`、`news`、`tickets`。

主要 globals：`siteSettings`、`navigation`、`footer`。

已发布的 `news` 在三处展示：首页 `newsShowcase` 区块（按发布日期取最新 1–6 篇，底部带「查看全部动态」入口）、`/{locale}/news` 列表页（每页 9 篇，支持 `?category=company|industry|media` 与 `?page=N`，超出范围返回 404）和 `/{locale}/news/{slug}` 详情页。列表页无需 CMS 页面记录，在后台发布新闻后即可出现。

公众号文章以跳转卡片形式展示：在新闻中填写「公众号文章链接」（必须以 `https://mp.weixin.qq.com/` 开头）后，正文可留空，标识留空时自动生成 `wechat-YYYYMMDD-xxxxxx`；卡片带「公众号」标识，点击在新窗口打开原文。此类新闻只在中文站展示，英/日站的首页与列表页会排除；其站内详情地址在中文站跳转到原文、在英/日站返回 404，且不进入 sitemap。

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

## 官网入口与产品文案

- `frontend/src/lib/publicRoutes.ts` 暂时隐藏 `/developers`、`/case-studies`、`/case-studies/co-research`，同时作用于三语 Header、Footer 和 sitemap。CMS 配置和页面保留，恢复入口时需先确认三语页面可用，再移除对应隐藏规则。
- 产品介绍、SEO 描述和目录标题支持 `{count}` 占位符，前台以实际展示的已发布产品目录计数；兼容 CMS 现存的中文/日文 7 款和英文 seven/eight 等旧文案。不要把数量写成固定营销数字；硬件规格中的数字不参与替换。
- 三语种子目录统一为当前 6 款产品，RAI-Q2 历史详情数据保留但不再纳入种子目录和 FAQ 推荐。
- 现有 CMS 的旧“大模型产品”FAQ 需通过 `cms:data:migrate:product-faq-copy` 定向修正。该命令默认只预览，加 `-- --apply` 才写入本地数据库；生产必须使用受控的 `apply-product-copy` 流程，见 `production-cms-patch-flow.md`。补丁仅匹配已知三语问题，修正旧答案及其 RAI-Q2 关联，重复执行会跳过已修正内容。

## 工单提交

公开工单走 `POST /api/public/tickets`，通过 Turnstile、反垃圾和输入验证后写入 `tickets` collection，并按环境配置发送通知。修改该链路前阅读 `docs/turnstile-ticket-verification.md` 与 `docs/mail-service.md`。
