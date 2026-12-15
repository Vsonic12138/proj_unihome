# UniHome 维护交接

在内部台账记录交出人、接手人、验收人、交接时间和各项验收结果。密钥、恢复码、客户工单和备份文件通过受控渠道移交，不写入仓库。

## 1. 迁移到维护人的仓库

现有 Gitee 和 GitHub 仓库的主分支均为 `main`。后续由维护人提供获授权的私有仓库地址。先确认目标为空、仓库可见性和双方访问权限。以下命令在仓库根目录执行，保留原远端便于核对。

```bash
git status -sb
git remote -v
git rev-parse main
git remote add maintainer <维护人提供的仓库地址>
git ls-remote maintainer
```

确认目标为空且获准迁移后执行以下命令。若已有历史，先协商合并方式，避免强推。

```bash
git push maintainer main:main
git ls-remote maintainer refs/heads/main
```

由接手人独立克隆并核对提交哈希，设置默认分支和保护规则。以上只迁移 main 及其历史，标签、其他分支、议题和平台权限按需单独交割。双方确认后记录今后的主仓地址与旧仓维护安排。

## 2. 复现开发环境

1. 阅读根目录和 frontend/ 下的 AGENTS.md。唯一部署单元是 frontend/，Next.js、Payload Admin 和 API 同进程运行，数据存储在 PostgreSQL 16。
2. 按[本地开发](development.md)准备 Node、npm 和 Docker Compose。使用 Mailpit 模板，设置独立的本地密钥，核对数据库密码、端口和外部卷名。仅在全新环境创建缺失的卷，已有卷需保留。
3. 在 frontend/ 运行 `npm ci`、`npm run docker:up:dev:db`、`npm run cms:check:db`。确认连接本地库后，按授权导入脱敏数据与配套媒体。仅对全新隔离空库，可首次使用 `PAYLOAD_SCHEMA_PUSH=true npm run dev` 建表，之后关闭该选项。空库不含线上内容。
4. 运行 `npm run lint` 和 `npm run dev`，检查 /zh、/en、/ja、/zh/news、/admin。前台字典在 messages/，CMS 内容与发布状态见 [CMS 指南](cms.md)。

## 3. 接管生产和数据

- 对照[生产部署](deployment.md)核对当前发布清单、容器版本、磁盘空间和数据库状态。运维脚本使用本机 SSH 别名 `unibot_aliyun`，也可用 OPS_HOST 指定独立账号的连接目标，见[脚本说明](../frontend/scripts/ops/README.md)。
- 2026-12-15 核对时，服务器 backups/ 下最新一对数据库和媒体备份日期为 2026-11-08。先确认云快照、异地副本、失败告警和最近成功时间。文件存在不能证明可恢复。
- 获批后按[数据库指南](database.md)保护旧副本、备份数据库与媒体，另存生产配置。在隔离环境禁用真实外发邮件，演练恢复，核对三语内容、管理员登录和媒体，记录恢复点与耗时。
- 日常代码更新使用 update。init 可能覆盖数据。涉及结构或内容时先读[生产补丁流程](production-cms-patch-flow.md)，根据具体迁移确定顺序。注意 `ops:deploy-cms` 默认执行写入。交接演练无需发布或执行补丁。

## 4. 双方签收

- [ ] 接手人能独立克隆、启动、查日志，并能说明旧镜像与数据库兼容性及回退步骤。
- [ ] 阿里云 RAM、ECS、SSH、续费与告警已交割。核对域名注册、DNS、备案、TLS 自动续期和 developer.unitc.cn 文档站负责人。
- [ ] 独立 CMS 管理员能登录 [后台](https://cms.unitc.cn/admin)，确认 [官网](https://unitc.cn/zh) 三语页面和新闻显示正常。
- [ ] 核对 [Turnstile](turnstile-ticket-verification.md)、[阿里云 Direct Mail](mail-service.md) 和工单收件人。获准测试后分别验证 tickets 入库和邮件送达，发信失败不会回滚工单。
- [ ] 核对[搜索平台](search-indexing.md)权限、备份恢复记录、密钥库和 MFA 恢复渠道。
- [ ] 双方签收后撤销不再需要的个人账号、SSH 公钥和令牌，按依赖分批轮换共享凭据并复测。
