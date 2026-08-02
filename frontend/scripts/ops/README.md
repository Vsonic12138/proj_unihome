# Operations Scripts

These wrappers use `OPS_HOST` to override the default SSH alias (`unibot_aliyun`). Scripts that access the deployment directory also accept `OPS_SERVER_DIR`, which defaults to `/opt/proj_unihome`. Optional operation defaults can be set with `OPS_CMS_APPLY`, `OPS_SKIP_BACKUP`, `OPS_WITH_MEDIA`, `OPS_LOG_TAIL`, and `OPS_LOG_FOLLOW`; command-line options take precedence.

| Script | Purpose |
| --- | --- |
| `deploy-app.sh` | Build and deploy an application update without changing production data. |
| `deploy-cms.sh` | Build, upload, and apply a CMS patch; use `--no-apply` to upload only. |
| `deploy-init.sh` | Create a protected remote backup and run a full production initialization. Requires `YES`; `--skip-backup` bypasses only the backup. |
| `backup-remote.sh` | Run the server backup; use `--with-media` to include production media. |
| `check-server.sh` | Check relevant containers, disk usage, database TCP connectivity, and recent application logs. |
| `check-sites.sh` | Check HTTP accessibility of all Nginx-hosted sites from the server. |
| `logs-app.sh` | Show the latest 100 application log lines; supports `--tail N` and `--follow`. |
| `sync-from-prod.sh` | Replace local CMS data with production data after typing `yes`. |

Use `--help` with any script for its arguments. The wrappers are exposed through the `ops:*` npm scripts in `frontend/package.json`; run them from `frontend/`.
