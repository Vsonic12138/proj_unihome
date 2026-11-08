# 生产 CMS 补丁发布流程

本文档说明如何将已经在代码中定义、但需要写入生产数据库和媒体库的 CMS 内容补丁发布到阿里云生产环境。

所有本地应用命令均从 `frontend/` 执行；生产服务器目录 `/opt/proj_unihome` 不变。

## 适用场景

使用本流程处理需要修改生产 CMS 数据的发布，例如：

- 新增 Payload 区块后，需要给生产页面写入对应区块内容
- 上传并注册新的 CMS 媒体资源
- 修正多语言 CMS 字段内容
- 将本地验证过的一次性 CMS 内容补丁发布到生产库

不适用场景：

- 只改前端代码：使用 `npm run deploy:aliyun:update`
- 只在 Payload Admin 手动改内容：不需要代码补丁包
- 首次部署或灾备恢复：使用 `npm run deploy:aliyun:init`

## 核心原则

生产 CMS 补丁与普通应用更新分开执行。

- 普通 `update` 只更新应用镜像，不改生产数据库和媒体目录
- 通用 CMS 内容补丁先备份生产数据库和媒体，再写入数据
- 通用内容补丁若依赖新的 Payload schema，必须先部署同版本应用
- 案例排序缺列使用本文记录的 schema-only 例外：先补 schema，成功后再发布应用
- 补丁脚本默认要求补丁版本与服务器当前部署版本一致

## 案例排序 schema-only 例外

生产仍运行 `1.36.3` 且缺少案例排序列时，不使用通用 CMS 内容补丁包。先从待发布代码构建并执行 `schema-only` 补丁，补丁成功后再发布 `1.37.1` 应用；该补丁只执行 `20260721_020000_case_studies_sort_order`，不写入 CMS 内容或媒体。

```bash
cd frontend
npm run cms:patch:case-studies-schema
npm run deploy:aliyun:case-studies-schema-patch
npm run deploy:aliyun:case-studies-schema-patch -- --apply
npm run deploy:aliyun:update
```

补丁执行器固定检查 `/opt/proj_unihome/deploy/RELEASE.json` 的版本，默认要求 `1.36.3`；执行前会备份数据库和媒体，执行时强制 `PAYLOAD_SCHEMA_PUSH=false`，完成后验证 migration 记录以及两个排序列。

该顺序是针对当前案例排序缺列状态的特例。其他 CMS schema/content 补丁仍按本文后续的通用流程执行。

## 当前命令

本地生成补丁包：

```bash
cd frontend
npm run cms:patch:bundle
```

上传到阿里云但不执行：

```bash
cd frontend
npm run deploy:aliyun:cms-patch
```

上传并立即执行：

```bash
cd frontend
npm run deploy:aliyun:cms-patch -- --apply
```

## 标准发布顺序

当补丁依赖新的 Payload schema 时，按以下顺序发布：

1. 本地确认 `frontend/package.json` 版本号、仓库根目录 `version.md` 和提交已经完成
2. 本地构建并发布应用更新

```bash
cd frontend
npm run deploy:aliyun:update
```

3. 本地上传 CMS 补丁包

```bash
cd frontend
npm run deploy:aliyun:cms-patch
```

4. 登录服务器检查补丁

```bash
ssh unibot_aliyun
cd /opt/proj_unihome/cms-patches
find . -maxdepth 2 -name run-production-cms-patch.sh -print
```

5. 进入最新补丁目录执行检查

```bash
cd /opt/proj_unihome/cms-patches/<patch-id>/proj-unihome-cms-patch-bundle
SERVER_DIR=/opt/proj_unihome bash run-production-cms-patch.sh check
```

6. 执行补丁

```bash
SERVER_DIR=/opt/proj_unihome bash run-production-cms-patch.sh apply
```

也可以将第 3 到第 6 步合并为：

```bash
cd frontend
npm run deploy:aliyun:cms-patch -- --apply
```

## 服务器端执行内容

`run-production-cms-patch.sh apply` 会依次执行：

1. 检查生产目录、环境变量、Docker Compose、app/Postgres 容器和数据库健康状态
2. 检查补丁版本是否与 `/opt/proj_unihome/deploy/RELEASE.json` 一致
3. 执行生产备份

```bash
cd /opt/proj_unihome/deploy
INCLUDE_MEDIA=true bash backup.sh run
```

4. 使用临时 Node 容器安装补丁包依赖
5. 临时启用 `PAYLOAD_SCHEMA_PUSH=true`，初始化 Payload schema
6. 关闭 schema push，执行 CMS 内容补丁
7. 修复 `/opt/proj_unihome/media` 权限
8. 重启生产 app 容器

如果刚发布的新应用依赖尚未初始化的 schema，app 容器可能处于非 running 状态。补丁脚本会对此发出警告，但只要 Postgres 正常运行，仍会继续执行补丁，并在补丁完成后重新拉起 app。

## 新闻公众号链接 schema-only 补丁（V1.40.0）

V1.40.0 为新闻新增 `wechatUrl` 字段。新增列均可为空，旧版应用会忽略多出的列，因此采用**先补 schema、后发布应用**的顺序，避免新应用查询缺失列：

```bash
cd frontend
npm run deploy:aliyun:cms-patch -- --apply-news-wechat-schema   # 校验补丁、备份 DB/media，只执行 20261108_000000_news_wechat_url
npm run deploy:aliyun:update                                     # 再发布 1.40.0 应用
```

`apply-news-wechat-schema` 允许服务器当前版本为补丁版本或 `NEWS_WECHAT_SCHEMA_FROM_VERSION`（默认 `1.39.0`），先校验 `SHA256SUMS`、执行备份，再只运行 `scripts/payload/ops/migrate-news-wechat-url.ts`；migration 幂等，已登记时直接跳过。不要用通用 `apply` 代替，它会重跑演示新闻 upsert 等内容补丁。

## 当前补丁内容

当前 CMS 补丁包包含：

 - 定向执行已审阅的 News migration（不执行线上未登记的历史 migration）
 - 定向执行案例 `sortOrder` migration（`case_studies.sort_order` / `_case_studies_v.version_sort_order`）
 - 定向执行新闻公众号链接 migration（`news.wechat_url` / `_news_v.version_wechat_url`）
 - 首页 `sponsorLogos` 区块写入
 - `frontend/public/images/sponsors/` 下的赞助商 Logo 媒体注册
 - 中英日首页赞助商字段内容
 - 演示新闻条目 upsert 与首页 `newsShowcase` 区块写入

## 版本一致性

默认情况下，补丁执行会比较：

- 补丁包：`CMS_PATCH_RELEASE.json`
- 当前部署：`/opt/proj_unihome/deploy/RELEASE.json`

两个文件中的 `version` 必须一致。这样可以避免旧应用镜像运行新 CMS schema 或新内容。

只有在明确知道风险并完成备份后，才允许临时覆盖：

```bash
REQUIRE_APP_VERSION=false SERVER_DIR=/opt/proj_unihome bash run-production-cms-patch.sh apply
```

## 回滚

CMS 补丁会在执行前自动创建生产备份。若补丁执行后需要回滚，优先使用执行前生成的最新备份。

数据库备份目录：

```text
/opt/proj_unihome/backups
```

媒体备份文件形如：

```text
media_backup_YYYYMMDD_HHMMSS.tar.gz
```

数据库 dump 文件形如：

```text
db_backup_YYYYMMDD_HHMMSS.dump.gz
```

回滚生产数据库和媒体属于高风险操作，应在维护窗口手动执行，并先停止 app 容器。

## 文档中心迁移（历史一次性操作）

以下页面发布说明对应 V1.38.0/V1.38.1。V1.38.2 已暂时隐藏 `/developers` 的公开入口与 sitemap，无需为本次清理发布该页面；文档中心外链和开源项目继续保留。

应用 V1.38.x 与对应 CMS 补丁部署完成后，仍需在 Payload Admin 人工完成两项页面状态变更（不通过脚本自动执行，避免补丁重跑覆盖人为状态）：

| 操作 | 位置 | 动作 |
| --- | --- | --- |
| `developers` 页面 | Admin → 页面 → developers | 发布（published） |
| `developers-knowledge-base` 页面 | Admin → 页面 → developers-knowledge-base | 下线（draft） |

说明：

- CMS 补丁中的 `migrate-documentation-center.ts` 只替换导航/页脚旧链接为 `https://developer.unitc.cn`，幂等可重跑，**不修改页面发布状态**。
- 页面状态变更由管理员在 Admin 手工执行一次（Payload 版本历史留痕），不依赖脚本重跑。

## V1.38.2 产品 FAQ 定向补丁

本次应用更新直接隐藏三处失效入口、按实际展示目录修正三语产品数量，并清除页面标题中的 Startup。生产数据库中已保存的旧“大模型产品”FAQ 使用独立补丁修正，不需要重跑新闻、首页、媒体或 schema 补丁。

经明确批准后，从 `frontend/` 按顺序执行：

```bash
npm run deploy:aliyun:update
npm run deploy:aliyun:cms-patch -- --apply-product-copy
```

`--apply-product-copy` 上传同版本补丁后调用 `run-production-cms-patch.sh apply-product-copy`，沿用版本门禁、校验和和数据库/媒体备份；仅修复已知三语大模型 FAQ 中的旧三款推荐与 RAI-Q2 关联，不改变页面发布状态，不删除产品。默认完整 `apply` 也已登记该幂等补丁，但本次发布应选用定向入口。

本地可以先运行 `npm run cms:data:migrate:product-faq-copy` 预览；`-- --apply` 为显式写入。本脚本关闭语言回退，缺少对应语言问题时跳过，不用中文内容覆盖其他语言。

## 发布后检查

执行补丁后检查：

```bash
curl -I https://<your-domain>/zh
curl -I https://<your-domain>/en
curl -I https://<your-domain>/ja
```

然后在浏览器打开首页，确认：

- 中文、英文、日文首页都能访问
- 赞助商 Logo 区块出现
- Logo 图片可以加载
- 三语导航/页脚不出现 `/developers`、`/case-studies`、`/case-studies/co-research` 入口，sitemap 也不包含这些地址
- 三语产品页介绍、目录标题和 SEO 描述中的数量与实际展示产品卡片一致，标题不含 Startup
- 定向补丁后，大模型 FAQ 仅推荐 RAI-P4、RAI-M4，关联标签不含 RAI-Q2
- 旧知识库地址 `/zh/developers/knowledge-base` 返回 404
- 导航/页脚“文档中心”外链指向 `https://developer.unitc.cn`（新标签页打开）
- Payload API 公开查询 `developers-knowledge-base` 返回空（`GET /api/pages?where[slug][equals]=developers-knowledge-base` 的 `totalDocs=0`）

## 常见问题

### 为什么不让 `deploy:aliyun:update` 自动执行 CMS 补丁？

普通应用更新应该保持可预测：只替换应用镜像，不触碰数据库和媒体。CMS 补丁会写生产数据，必须有单独备份、检查和版本一致性约束。

### 为什么补丁包需要安装依赖？

生产 app 镜像是 Next.js standalone 运行镜像，不包含完整仓库源码。补丁包会携带 Payload 配置和必要源码，并在临时 Node 容器中运行 Payload local API，避免直接手写 SQL 修改 Payload 表结构。

### 执行时拉取 `node:20-bookworm-slim` 很慢怎么办？

可提前在服务器拉取：

```bash
docker pull node:20-bookworm-slim
```

也可以指定已有 Node 镜像：

```bash
RUNNER_IMAGE=node:20-bookworm-slim SERVER_DIR=/opt/proj_unihome bash run-production-cms-patch.sh apply
```
