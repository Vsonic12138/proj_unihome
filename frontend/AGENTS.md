# Repository Guidelines

## Application architecture

`frontend/` is the current workspace's only deployable application. Next.js 15 App Router hosts the localized frontend, Payload CMS Admin, and Payload API in one process; PostgreSQL 16 stores CMS data.

```text
/{locale}/*  frontend pages (zh, en, ja; zh is default)
/admin       Payload Admin
/api/*       Payload and application APIs
```

- Keep this Next.js/Payload application together. Do not split its frontend, CMS, or API into a separate service unless the task explicitly introduces an independently deployable service.
- `next-intl` owns frontend locale routing and `messages/{zh,en,ja}` dictionaries. Payload owns localized CMS content. Keep both layers aligned.
- `src/middleware.ts` controls locale routing and production Admin access. `/admin`, `/api`, `/_next`, and static files do not receive a locale prefix.

## Repository map

- `src/app/`: App Router pages and route handlers; localized frontend is under `src/app/[locale]`.
- `src/components/`: reusable frontend UI.
- `src/i18n/`: locale routing and request configuration.
- `src/payload/`: Payload collections, globals, blocks, and Admin customizations.
- `src/lib/`: CMS data access, SEO, and shared helpers.
- `src/migrations/`: Payload schema migrations.
- `messages/`: frontend translation JSON and seed input.
- `scripts/payload/`: CMS checks, seed, publish, migration, patch, snapshot, and backup operations.
- `scripts/ops/`, `ops/`: Docker, deployment, remote operations, and environment templates.
- `media/`, `backups/`: local CMS uploads and backup artifacts. They are gitignored; do not edit or commit them during normal work.
- Cross-application architecture and operational docs live in `../docs/`; historical material is under `../docs/archive/`.

Read `../docs/repo-layout.md` for workspace boundaries instead of duplicating them here.

## Before changing code or data

1. Read the affected module and reuse its established pattern.
2. For routing, locale behavior, or CMS integration, read these together before editing:
   - `payload.config.ts`
   - `next.config.mjs`
   - `src/middleware.ts`
3. For CMS content or schema work, read `../docs/cms.md` and the relevant `scripts/payload/` command first.
4. For deployment or production data work, read `../docs/deployment.md`, `../docs/production-cms-patch-flow.md`, and `scripts/ops/README.md` first.
5. Check the active environment file for connection values. App/CMS startup requires `PAYLOAD_SECRET` and `DATABASE_URI` or `DATABASE_URL`; never assume a database port or commit `.env` files.
6. Local PostgreSQL uses the external Docker volume named by `POSTGRES_VOLUME_NAME` (default: `proj_unihome_frontend_postgres_data`). Preserve an existing local CMS volume by setting that variable; create the default volume once before first startup, and never delete or recreate a populated volume during normal work. Keep `POSTGRES_HOST_PORT`, `MAILPIT_SMTP_PORT`, and `MAILPIT_WEB_PORT` aligned with the active local environment.

## Development conventions

- Use TypeScript for new application code; follow existing 2-space indentation.
- Use `PascalCase` filenames for components and Payload schema files. Use `camelCase` for utilities, except framework-conventional names such as `page.tsx` and `request.ts`.
- Use the `@/*` alias for `src/*` imports when it matches surrounding code.
- Tailwind class ordering is handled by `prettier-plugin-tailwindcss`; do not manually regroup classes.
- Frontend routes always carry a locale. Static copy must be added consistently to `messages/zh`, `messages/en`, and `messages/ja` when the feature is available in all locales.
- Prefer the existing scripts in `scripts/payload/` over ad hoc data scripts. They preserve established content and publication flows.
- Database-schema changes under `src/payload/**` or `payload.config.ts` require a generated migration (`npm run cms:schema:create`) and registration in `src/migrations/index.ts`, plus `npm run generate:types`; treat `src/payload-types.ts` as generated output. Do not apply blanket production schema migration or schema push without explicit approval; follow `../docs/production-cms-patch-flow.md` for production.
- When adding or removing a custom Payload Admin component registered in `payload.config.ts`, also run `npm run generate:importmap`.
- Update the relevant current documentation under `../docs/` when a durable developer, deployment, API, or CMS operation changes. Do not update archival documents as a substitute.

## Verification

- Runnable code changes: run `npm run lint` at minimum.
- Frontend, CMS-backed page, or API changes: manually exercise the affected localized route, Admin flow, or API in addition to linting.
- Payload schema changes: run `npm run generate:types`, then `npm run lint`; verify the affected CMS flow or data check.
- The repository has focused `node:test` tests under `src/**/__tests__/`; there is no `npm test` script. Run the closest affected test file with `node --import tsx/esm --test <path>` in addition to the checks above.

Core commands:

```bash
npm run docker:up:dev:db  # local PostgreSQL and Mailpit
npm run dev               # development server
npm run build && npm run start
npm run lint
npm run generate:types
```

## CMS maintenance

- Use `npm run cms:check:*` for database and content-state checks.
- Use `npm run cms:seed:*`, `cms:publish:*`, and `cms:local:patches` only for the operation their names describe; inspect the target script before data-writing work.
- Snapshot restore, backup, and production-to-local sync modify or replace data. Do not run `cms:snapshot:restore`, `cms:sync:prod:local`, or backup/restore procedures without explicit user direction.
- A public ticket submission enters through `POST /api/public/tickets` and writes to the `tickets` collection. Preserve Turnstile verification, spam protection, validation, and notification behavior; read `../docs/turnstile-ticket-verification.md` and `../docs/mail-service.md` before changing this path.

## Commit and version rules

`package.json` is the single source of truth for the version. Every normal commit includes a subject and body:

```text
VX.Y.Z type(scope): imperative summary

One or two sentences explaining why the change is needed and its intended effect.
```

- The version in the message must equal `package.json`.
- `feat`, `refactor`, and `remove` increment MINOR: `npm run version:minor`.
- `fix`, `ui`, `docs`, `chore`, and `test` increment PATCH: `npm run version:patch`.
- Update `../version.md` with the same version before committing; `npm run changelog` creates its entry template.
- Keep `scope` specific to the affected area, for example `cms`, `middleware`, `components`, `i18n`, `deploy`, or `ops`.
- Separate the subject and body with one blank line. The body is required even when `../version.md` contains the detailed changelog; keep it concise and do not duplicate the changelog.
- For operations, production, CMS data, migration, or security changes, state the data/service impact and any required release order in the body.
- Run required generation and verification before the commit. Do not include generated backups, media, environment files, or deployment bundles.

The authoritative detailed version policy is `../version.md`.

## Operations and production safety

- `deploy:bundle:init` / `deploy:aliyun:init`: first deployment or disaster recovery; may restore database and media.
- `deploy:bundle:update` / `deploy:aliyun:update`: routine application update only; does not modify production CMS data or media.
- `cms:patch:bundle` / `deploy:aliyun:cms-patch`: separately package and apply reviewed production CMS data changes.
- A CMS patch that depends on a new schema must follow this order: commit/version locally, deploy the matching application update, then upload/check/apply the matching CMS patch.
- Production CMS patches create backups and require application/patch version consistency. Do not bypass version checks, backups, or confirmation safeguards unless the user explicitly requests that exception.
- Do not launch remote deployment, production backup/restore, production sync, or any data-writing production command without explicit user approval. Inspect `--help` before unfamiliar operations.
- `npm run ops:deploy-cms` applies a CMS patch to production by default. Use `npm run ops:deploy-cms -- --no-apply` to upload only; do not confuse it with `deploy:aliyun:cms-patch`, which needs `-- --apply` to execute.

## Reference documents

- `../docs/overview.md`: architecture and routes
- `../docs/repo-layout.md`: workspace ownership and future-service boundaries
- `../docs/development.md`: local setup and commands
- `../docs/cms.md`: CMS model and operations
- `../docs/deployment.md`: deployment model
- `../docs/production-cms-patch-flow.md`: production CMS data patch process
- `../docs/database.md`: database connection, backup, restore, production-to-local sync, and media permissions
- `../version.md`: repository changelog and commit policy
- `scripts/ops/README.md`: operations wrapper usage
- `../docs/turnstile-ticket-verification.md`: public ticket verification and spam-protection flow
- `../docs/mail-service.md`: ticket email delivery and notification testing
