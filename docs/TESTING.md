# Testing

**Synced with code:** 2026-12-19 (`new` at `783f81d`)

A test result counts as evidence only with its command, environment, commit SHA and outcome recorded. A configured script or a green build alone does not accept a requirement. Dated results live in [PROJECT_STATUS.md](PROJECT_STATUS.md).

## Test layers

| Layer | Where | Runner |
|---|---|---|
| Contracts unit tests | `packages/contracts/src/*.test.ts` | Vitest |
| API unit and integration tests | `apps/api/src/**/*.test.ts`, `apps/api/test/*.test.ts` | Vitest + Supertest against PostgreSQL |
| Web component tests | `apps/web/src/test/*.test.tsx` | Vitest + Testing Library (jsdom) |
| Browser E2E and accessibility | `apps/web/e2e/*.spec.ts` (journeys, generation, workspace, tools, 25-demo batch, responsive, reflow, axe accessibility, release lifecycle) | Playwright |
| Smoke | `scripts/smoke.mjs` | Node |
| Template certification | `apps/api/src/cli/certify-templates.ts` | Node |
| Generated projects | `scripts/validate-generated.mjs` (pure checks in `scripts/generated-checks.mjs`) | Node: every version of every library template. Starters with a `package.json` get a real `npm install`, build, type check and test for the default inputs, each boolean both ways and each other select option. Static templates are generated with default and customized (HTML-hostile) inputs and checked for title, `lang`, unresolved placeholders, escaping and broken local links |
| Packaged tools | `tools/env-snapshot/tests/` | Python `unittest` |

## Test database

The API suites need a PostgreSQL database named by `TEST_DATABASE_URL` (from the environment, or from `apps/api/.env`). The suites share it and run one file at a time (`fileParallelism: false` in `apps/api/vitest.config.ts`).

```bash
npm run db:local -- init      # first time: creates templates_dev and templates_test on 127.0.0.1:54329
npm run db:local -- start     # later sessions
```

Apply migrations to both databases. `npm run db:deploy` targets `DATABASE_URL`; for the test database run the same command with `DATABASE_URL` set to the `TEST_DATABASE_URL` value:

```powershell
$env:DATABASE_URL = "<TEST_DATABASE_URL value from apps/api/.env>"
npm run db:deploy -w @asaa/api
```

`apps/api/test/global-setup.ts` is a read-only preflight: when committed migrations are missing from the test database it fails fast with one message instead of dozens of failing tests. It never applies migrations itself.

## Commands

```bash
npm run validate         # format:check, lint, typecheck, test, build
npm run test             # all workspaces (builds contracts first)
npm run smoke            # needs a build
npm run test:e2e         # see below
npm run certify:templates -w @asaa/api
npm run validate:generated
npm run audit:deps
```

E2E: locally Playwright uses the installed Microsoft Edge (`PLAYWRIGHT_CHANNEL`, default `msedge`); CI uses bundled Chromium (`npx playwright install --with-deps chromium` in `apps/web`). Playwright starts its own API on port 4100 and Vite on 5180 (override with `E2E_API_PORT` / `E2E_WEB_PORT`) against `TEST_DATABASE_URL`. Do not run E2E while the API Vitest suites use the same database.

## Windows notes

- Run Vitest from PowerShell with an uppercase drive letter (`Set-Location C:\...`). With a lowercase `c:\` every suite fails with "failed to find the current suite".
- Do not run `prisma generate` (part of the API `build`, `typecheck` and `test` scripts) while an API server is running: Windows locks the Prisma query-engine DLL and the rename fails with `EPERM`.

## CI

GitHub Actions `CI` (`.github/workflows/ci.yml`) uses an ephemeral `postgres:18.7` service and runs on pushes to `new`, `dev`, `main`, `fix` and `test` and on pull requests into `new`, `dev` and `main`, in order: `npm install`, `audit:deps`, `db:deploy`, a migration drift check (`prisma migrate diff --from-url --to-schema-datamodel --exit-code`, fails when the migrated database does not match `schema.prisma`), `validate`, `perf:budget`, `smoke`, `certify:templates`, Playwright. A second job packages and verifies the release archive and runs `validate:generated`; a third runs `check:container` and builds the production image without pushing. Reports are uploaded as artifacts for 14 days.

## Jenkins

The root `Jenkinsfile` targets a Windows agent with Node.js 24, npm 11+, Git and PostgreSQL tools on `PATH`. Stages: prerequisite check, `npm install` and `check:pm`, dependency audit plus a lockfile-derived SBOM, disposable databases (`db:local -- init`, migrations for both databases via `ci/jenkins/test-db.ps1`), `validate`, smoke, template certification, `validate:generated`, required browser E2E, and deploy options that are off by default: `DEPLOY_LOCAL_PROD` runs `deploy/local-prod/deploy.ps1` on `main` (or `new` with `ALLOW_DEPLOY_FROM_NEW`), and `TRIGGER_LOCAL_STACK_DEPLOY` triggers the `ASAA-Local-Stack` job after a green `new` build. The cleanup step stops the local cluster and removes `.local` and `apps/api/.env`. A checked-in Jenkinsfile is configuration, not evidence of a successful Jenkins run.
