# 生产部署

本文档说明当前仓库的生产部署方式。以阿里云 ECS 为主，部署模型以本地构建部署包再上传服务器为准。

本地应用命令和路径均以 `frontend/` 为工作目录；生产服务器目录 `/opt/proj_unihome` 与容器名称保持不变。

## 生产核对记录（2026-12-15）

- ECS 上 `deploy/RELEASE.json` 记录的提交为 `e47511bae8b71fb911588bb62c99026c1ae01082`，应用容器内版本为 V1.40.0。文档更新后的仓库版本可能领先生产，交接时重新核对这两项。
- PostgreSQL 容器健康，已确认 `news.wechat_url` 和 `_news_v.version_wechat_url` 存在。无需为此次交接重复执行微信新闻补丁。
- 从服务器访问三语首页、中文新闻列表、sitemap 和后台入口均返回 HTTP 200。后台登录和工单收信需单独验收，见[交接清单](handover.md)。

## 历史部署记录（2026-10-29）

- 阿里云已发布 V1.38.2，发布目录为 `/opt/proj_unihome/releases/v1.38.2-20261029T042605Z`；三语页面、6 款产品目录、SEO 标题、FAQ 与 sitemap 已验收，CMS 返回 HTTP 200，PostgreSQL 健康。
- 数据库及媒体备份保存在 `/opt/proj_unihome/backups/v1.38.2-20261029T042605Z`。旧部署保存在该发布目录的 `previous-deploy/`，旧应用镜像标签为 `proj-unihome-app:rollback-1.38.1-20261029`。
- 本次因本机 Docker 不可用，在本地继承线上公开域名/Turnstile 参数构建 Next.js standalone，再用服务器已有的 Node 20 基础镜像封装运行镜像；候选容器验收后，仍通过 `deploy.sh update` 切换应用，数据库与媒体沿用原目录。
- FAQ 定向补丁修订 3 补齐了日文 CMS 的“3 種類”旧表述；最后一轮仅修改日文答案，随后预览返回 0 处待修改。最终验收记录位于发布目录的 `final-verification.jsonl`。

## 当前结论

当前推荐的生产发布方式是：

1. 在本地构建部署包
2. 上传到服务器
3. 在服务器执行 `init` 或 `update`

## 部署模型

部署包由 `frontend/ops/deploy/create-deploy-bundle.sh` 生成，分为两类：

- `init`
  - 用于首次部署或恢复
  - 可包含应用镜像、数据库 dump、CMS 快照和媒体备份
- `update`
  - 用于常规更新
  - 只更新应用，不恢复数据库和媒体目录

常用命令：

```bash
cd frontend
npm run deploy:bundle:init        # [本地执行] 生成完整部署包：包含应用镜像、Postgres 镜像、本地数据库 dump、CMS 快照及媒体备份，适用于首次部署或灾备恢复
npm run deploy:bundle:update      # [本地执行] 生成更新部署包：仅包含应用镜像及部署脚本，体积较小，适用于日常代码更新，不会覆盖服务器的数据库和媒体数据
npm run deploy:aliyun:bootstrap   # [本地执行] 远程初始化阿里云服务器：安装 Docker、Nginx 并配置基础的反向代理，准备生产目录环境
npm run deploy:aliyun:init        # [本地执行] 远程首次部署：自动执行打包 init、上传部署包并在服务器执行 deploy.sh init，初始化密钥和环境
npm run deploy:aliyun:update      # [本地执行] 远程更新部署：自动执行打包 update、上传部署包并在服务器执行 deploy.sh update，实现零停机（或极短停机）更新
npm run deploy:aliyun:cms-patch   # [本地执行] 上传生产 CMS 补丁包；加 -- --apply 可在服务器备份后执行补丁
npm run deploy:aliyun:case-studies-schema-patch # [本地执行] 上传案例排序 schema-only 补丁；加 -- --apply 可在服务器备份后执行补丁
```

## 生产 CMS 补丁

普通 `update` 只更新应用镜像，不修改生产数据库和媒体目录。

当发布内容依赖新的 Payload schema 或需要写入生产 CMS 数据时，使用独立 CMS 补丁流程：

```bash
cd frontend
npm run deploy:aliyun:update             # 先发布包含新 schema 的应用
npm run deploy:aliyun:cms-patch          # 再上传 CMS 补丁包
npm run deploy:aliyun:cms-patch -- --apply  # 或上传后立即备份并执行补丁
```

完整流程见：

- `docs/production-cms-patch-flow.md`

## 案例排序 schema-only 补丁

当生产服务器仍运行 `1.36.3`，但 `caseStudies.sortOrder` 对应的数据库列尚未创建时，使用独立 schema-only 补丁。该补丁的构建版本为待发布的应用版本，默认预期服务器版本为 `1.36.3`，不会执行新闻、首页区块、媒体注册或其他 CMS 内容写入。

```bash
cd frontend
npm run cms:patch:case-studies-schema
npm run deploy:aliyun:case-studies-schema-patch
npm run deploy:aliyun:case-studies-schema-patch -- --apply
npm run deploy:aliyun:update
```

`--apply` 会先检查版本、容器、数据库状态和补丁校验和，再创建 DB/media 备份并执行唯一的 `20260721_020000_case_studies_sort_order` migration。schema 补丁成功后才允许发布应用更新；若目标服务器版本不同，应通过 `--expected-deploy-version` 显式指定并重新审阅发布顺序。

## 生产结构

生产环境默认包含两个容器：

- `proj_unihome_app`
- `proj_unihome_postgres`

运行关系如下：

```text
公网流量
  -> Nginx
  -> 127.0.0.1:3005
  -> proj_unihome_app
  -> proj_unihome_postgres
```

## 服务器目录

生产目录约定为：

```text
/opt/proj_unihome
```

主要目录：

- `deploy/`
- `shared/`
- `media/`
- `postgres-data/`
- `backups/`

## 阿里云 ECS

当前仓库已经提供阿里云一键脚本：

```bash
cd frontend
npm run deploy:aliyun:bootstrap   # [本地执行] 远程初始化服务器环境（Docker/Nginx/目录）
npm run deploy:aliyun:init        # [本地执行] 远程首次部署全量包（含数据库与媒体初始化）
npm run deploy:aliyun:update      # [本地执行] 远程更新部署增量包（仅更新代码镜像）
npm run deploy:aliyun:cms-patch   # [本地执行] 上传生产 CMS 补丁包；加 -- --apply 可执行补丁
```

建议使用方式：

1. 首次准备服务器时执行 `bootstrap`
2. 首次上线执行 `init`
3. 后续发版执行 `update`

如果只是通过 CMS 修改内容，通常不需要重新部署代码。

## 生产环境变量

生产环境变量以 `shared/.env.production` 为准。示例模板见：

- `frontend/ops/env/.env.production.example`

至少需要确认以下配置：

- `NEXT_PUBLIC_SERVER_URL`
- `PAYLOAD_SECRET`
- `PREVIEW_SECRET`
- `POSTGRES_PASSWORD`
- `DATABASE_URI`

## 备份

执行前先检查[备份保留策略](database.md)，保护需要保留的旧副本。

```bash
cd /opt/proj_unihome/deploy
bash backup.sh run  # [服务器执行] 只导出 PostgreSQL dump，不生成 CMS JSON 快照
```

同时备份媒体：

```bash
cd /opt/proj_unihome/deploy
INCLUDE_MEDIA=true bash backup.sh run  # [服务器执行] 执行全量备份，包含所有上传的媒体文件
```
