# 仓库布局说明

## 当前工作区

仓库为未来多应用演进预留顶层边界；当前只有一个可部署应用。`frontend/` 仍是 Next.js、Payload CMS Admin、Payload API 与 PostgreSQL 内容模型共存的单体应用，不拆分为独立前后端服务。

```text
proj_unihome/
├─ frontend/                 # 当前可部署应用
│  ├─ src/                   # Next.js 路由、组件、Payload、i18n、迁移与共享逻辑
│  ├─ public/                # Next.js 静态资源
│  ├─ messages/              # next-intl 文案与部分 CMS seed 输入
│  ├─ scripts/               # CMS 与应用运维脚本
│  ├─ ops/                   # Docker、部署、远程操作与环境模板
│  ├─ media/                 # 本地 Payload 上传文件（忽略）
│  ├─ backups/               # 本地 CMS 与数据库备份（忽略）
│  ├─ package.json           # 应用依赖、命令与版本真值
│  ├─ payload.config.ts      # Payload 入口
│  └─ AGENTS.md              # 应用开发、CMS、部署与验证规则
├─ docs/                     # 跨应用架构与运维文档
├─ AGENTS.md                 # 工作区边界与协作规则
├─ README.md                 # 工作区入口
├─ version.md                # 仓库级变更日志与提交规范
└─ .gitignore                # 工作区忽略规则
```

所有 Node、CMS、Docker 构建与部署命令必须在 `frontend/` 运行。根目录不提供代理 `package.json`、workspace 或旧路径兼容层。

## 应用职责边界

- 前台展示：`frontend/src/app/[locale]/`、`frontend/src/components/`、`frontend/messages/`。
- 内容后端：`frontend/src/payload/`、`frontend/payload.config.ts`、`frontend/src/migrations/`。
- 共享取数与业务逻辑：`frontend/src/lib/`。
- 内容运维：`frontend/scripts/payload/`。
- 部署运维：`frontend/ops/`、`frontend/scripts/ops/`。
- 本地运行数据：`frontend/media/`、`frontend/backups/`、`frontend/node_modules/`、`frontend/.next/`；均不提交。

`pages` collection 保存页面骨架与 blocks；`caseStudies`、`products`、`news` 等保存业务实体。列表 block 只保存筛选和数量，页面渲染时查询对应 collection。

## 未来 backend 边界

仅当新增服务可独立部署时，才创建 `backend/`。它必须具有独立依赖清单、运行配置、部署单元，以及明确的 API 与数据所有权。

```text
frontend/
   │  明确 HTTP、队列或版本化 API 契约
   ▼
backend/
```

- 不创建空 `backend/`、`packages/` 或根 workspace 配置。
- `backend/` 不得直接导入 `frontend/src/**`，也不得通过未定义的内部方式写入 Payload 或 PostgreSQL。
- 仅在真实跨应用复用出现后，再评估 `packages/` 中的 API contract 或共享类型。

## 相关文档

- `overview.md`：系统架构与路由。
- `development.md`：在 `frontend/` 启动本地开发环境。
- `cms.md`：Payload 内容模型与 CMS 命令。
- `deployment.md`：应用部署模型。
- `production-cms-patch-flow.md`：生产 CMS 数据补丁流程。
- `database.md`：数据库、备份、恢复与媒体权限。
