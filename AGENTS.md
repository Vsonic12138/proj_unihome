# Workspace Guidelines

## Repository layout

```text
frontend/   Current Next.js + Payload application
docs/       Current cross-application architecture and operations documentation
```

- `frontend/` is the only deployable application today. It contains the localized Next.js frontend, Payload Admin, Payload API, CMS schema, application scripts, Docker/deployment configuration, and its local `media/` and `backups/` data directories.
- Read `frontend/AGENTS.md` before changing anything under `frontend/`. Run application commands from that directory.
- Keep `docs/` at the repository root for cross-application architecture, operations, and future-service contracts. Current frontend-specific document paths use the `frontend/` prefix.
- Do not create an empty `backend/`, workspace, shared package, or compatibility path. Add `backend/` only when a task introduces an independently deployable service.
- A future backend MUST have its own dependency manifest, runtime configuration, deployment unit, and explicit API/data ownership. It MUST NOT import `frontend/src/**` or mutate Payload/PostgreSQL data through undocumented internals.

## Shared maintenance rules

- Root `.gitignore` owns workspace-wide local artifacts. Application-local data and builds remain ignored under their application path.
- Current application version lives in `frontend/package.json`; repository-wide changelog and commit policy live in root `version.md`. Run versioning and commit preparation commands from `frontend/`.
- Every normal commit has a versioned subject and a concise body separated by one blank line. Follow the detailed rules in `frontend/AGENTS.md`.
- Do not run remote deployment, production backup/restore, production synchronization, or data-writing production commands without explicit user approval.
