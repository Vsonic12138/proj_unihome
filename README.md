# UniHome Workspace

当前仓库预留为多应用工作区；目前只有一个可部署应用：`frontend/`。它仍是 Next.js、Payload CMS Admin、Payload API 和 PostgreSQL 内容模型共存的单体应用。

```text
proj_unihome/
├─ frontend/  Next.js + Payload 应用、应用脚本、部署配置与本地运行数据
├─ docs/      架构、开发、CMS、数据库与部署文档
├─ AGENTS.md  工作区边界与协作规则
├─ version.md  仓库级变更日志与提交规范
└─ .gitignore 工作区忽略规则
```

## 维护交接

从[交接清单](docs/handover.md)开始，按[本地开发指南](docs/development.md)准备环境变量和外部数据库卷。

## 本地开发

```bash
cd frontend
npm install
npm run docker:up:dev:db
npm run dev
```

默认地址：

- 前台：`http://localhost:3000`
- Payload Admin：`http://localhost:3000/admin`
- Payload API：`http://localhost:3000/api`

修改 `frontend/` 前先阅读 `frontend/AGENTS.md`。架构与运维文档见 `docs/README.md`。

`backend/` 仅在出现独立部署服务时创建；当前不包含空目录、根 workspace 或跨应用共享包。
