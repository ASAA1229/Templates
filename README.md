# ASAA Templates Platform

ASAA Templates is a private, internal platform where ASAA management and employees discover, review, configure and generate reusable software-project templates. It is an internal engineering workspace, not a public marketplace.

Project status, epic scores and the release decision live in [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) and [docs/RELEASE_READINESS.md](docs/RELEASE_READINESS.md). Code being present here is not evidence that a requirement is accepted.

## What is in the repository

A modular monolith in one npm workspace:

| Path | What it is |
|---|---|
| `apps/api/` (`@asaa/api`) | Express 5 API on PostgreSQL through Prisma 6. Prisma schema and migrations in `apps/api/prisma/`; template packages in `apps/api/template-library/`. |
| `apps/web/` (`@asaa/web`) | React 19 + Vite 7 + Tailwind CSS 4 web app; Playwright E2E tests in `apps/web/e2e/`. |
| `packages/contracts/` (`@asaa/contracts`) | Shared Zod schemas and TypeScript types used by the API and web app. |
| `contracts/asaa-ecosystem/v1/` | ASAA ecosystem registry, event envelope and service manifest JSON schemas. |
| `catalog/template-coverage.json` | Machine-readable template and sector coverage. |
| `tools/` | Packaged tools (`env-snapshot`, `env_snapshot`) with integrity manifests (`npm run tools:manifest`). |
| `scripts/` | Local database helper, smoke test, backup, release packaging, certification support and other checks. |
| `deploy/local-prod/` | Docker-based local production stack (web on 8200, API on 8201) with deploy, rollback and restore-drill scripts. |
| `deploy/free-tier/` | Free-tier hosting configs: Render blueprint and Fly.io for the API; Vercel, Netlify and Cloudflare Pages for the static web app. |
| `ci/jenkins/`, `Jenkinsfile` | Windows Jenkins agent pipeline. |
| `.github/workflows/` | GitHub Actions `CI` and `Organization gates`. |

Implemented API areas (under `/api`): authentication with sessions, roles, password reset, access requests, TOTP MFA and optional OIDC single sign-on; projects, requirements, members and sharing; dashboard and search; catalog, taxonomy and template library; project generation, template releases, update plans and project-to-template submissions; template authoring; engineering workspace (files, diff, history, commit, environment); collaboration (comments, presence); delivery and approvals; connectors (local mocks, optional Jenkins/Nexus HTTP adapters); build/test jobs; export; audit; ops overview; optional AI suggestions and JARVIS features; ASAA ecosystem events and the `/.well-known/asaa-service` manifest; `GET /api/health` and `GET /api/health/ready`.

The template library holds 29 packages: 25 website demos (five business types: clinic, education, professional, restaurant, retail, each in essential, booking, catalog, editorial and multisite variants), `landing-page`, and the `starter-blank`, `starter-web-app` and `starter-api-service` starters.

## Local setup

Prerequisites:

- Node.js 24 (`.nvmrc` pins 24.16.0; `package.json` allows `>=24.0.0 <25`) and npm 11 or newer.
- PostgreSQL server tools on `PATH` (`initdb`, `pg_ctl`, `psql`).
- Git.

`package-lock.json` is not committed (repository policy), so install with `npm install`, not `npm ci`.

From the repository root:

```bash
npm install
npm run db:local -- init     # private PostgreSQL cluster in .local/pgdata on 127.0.0.1:54329, writes apps/api/.env
npm run db:deploy            # apply Prisma migrations to DATABASE_URL
npm run owner:init -w @asaa/api
npm run dev                  # API http://127.0.0.1:4000, web http://127.0.0.1:5000 (proxies /api to the API)
```

`npm run db:local -- start|stop|status` manages the cluster afterwards; `TEMPLATES_PG_PORT` changes the port. The helper creates `templates_dev` and `templates_test`. `.local/` and `apps/api/.env` are Git-ignored; keep them private.

If you run PostgreSQL yourself, copy `apps/api/.env.example` to `apps/api/.env` and set `DATABASE_URL` and `TEST_DATABASE_URL`. `apps/api/.env.example` lists every setting the API reads; `apps/api/src/config/env.ts` validates them and refuses to start on invalid values.

For a development-only demo login, set `DEMO_USER_EMAIL` and `DEMO_USER_PASSWORD` in `apps/api/.env` and run `npm run demo:seed -w @asaa/api` (refuses outside development/test).

## Common commands

| Command | Purpose |
|---|---|
| `npm run dev` | Build contracts, then run API and web in watch mode. |
| `npm run validate` | `format:check`, `lint`, `typecheck`, `test`, `build`. |
| `npm run test` | Unit and integration tests in all workspaces (API tests need a migrated test database). |
| `npm run test:e2e` | Playwright E2E and accessibility tests. |
| `npm run smoke` | Start the built API serving the built web app and check health, SPA fallback, anonymous denial and headers. |
| `npm run certify:templates -w @asaa/api` | Certify every template package; report in `.local/certification/report.json`. |
| `npm run validate:generated` | Generate each starter, install, build and test it. |
| `npm run package:release` / `npm run verify:release` | Build and verify the SHA-256 release archive in `.local/release`. |
| `npm run backup:db` / `backup:verify` / `backup:restore-check` | Database and file backup, verification and restore drill. |
| `npm run perf:baseline` / `npm run perf:budget` | Local load baseline / web bundle budget. |
| `npm run audit:deps` | `npm audit` at high severity. |
| `npm run check:container` | Static Dockerfile and `.dockerignore` checks. |
| `npm run db:status -w @asaa/api` | Prisma migration status. |

See [docs/TESTING.md](docs/TESTING.md) for test setup and [docs/OPERATIONS.md](docs/OPERATIONS.md) for health checks, deployment configs, backup and integrations.

## Branches and CI

Standard branches are `main`, `dev`, `new`, `fix` and `test`. Work goes on `fix-<topic>` branches cut from `new`, with a pull request into `new`. Promotion `new` → `dev` → `main` is owner-controlled.

- `CI` runs on pushes to `new`, `dev`, `fix`, `test` and on pull requests into `new`, `dev`, `main`. Jobs: validation (dependency audit, migrations, `validate`, bundle budget, smoke, template certification, Playwright), generated projects (release archive and `validate:generated`), and container (static checks and image build, no push).
- `Organization gates` runs on pull requests into `new`, `dev`, `main` and calls the shared change-control and organization-policy workflows.

## Documentation

- [Project status](docs/PROJECT_STATUS.md), [Epic status](docs/EPIC_STATUS.md), [Epic register](docs/EPIC_REGISTER.md), [Pending work](docs/PENDING_WORK_REGISTER.md), [Release readiness](docs/RELEASE_READINESS.md): dated evidence records.
- [Capability register](docs/CAPABILITY-REGISTER.md): every template-platform capability with evidence, status, gap and priority.
- [Testing](docs/TESTING.md): test layers, database setup and CI/Jenkins.
- [Operations](docs/OPERATIONS.md): runtime, deployment configs, backup, connectors, SSO and events.
