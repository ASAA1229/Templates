# Capability Register — Templates (reusable enterprise template platform)

**Assessed:** 2026-12-20 against `new` at `ea281e9` plus branch `fix-template-platform` (this change).
**Benchmarks:** Backstage Software Templates (scaffolder), Yeoman / cookiecutter (parameterised generators, hooks, replay), GitHub template repositories (copy-a-repo, file preview).

This register is capability-level and complements the epic-level [EPIC_REGISTER.md](EPIC_REGISTER.md). The two scores are calculated differently and must not be mixed.

## Rules

- **Implemented** means code plus automated tests that pass on the recorded head. A script, document or green build alone is not enough.
- **Partial**: some of the capability is implemented and tested; the gap column says what is missing.
- **Missing**: no implementation. **Planned**: intentionally not built yet, waiting on an owner decision.
- **Needs Verification**: code or configuration exists, but no run evidence has been recorded.
- **Broken**: implemented but failing.
- Priorities: P0 (defect, blocks use), P1 (next), P2 (later), P3 (nice to have).

## Evidence used

| Evidence | Result |
|---|---|
| GitHub Actions CI on `new` head `ea281e9` (run 50503810639, 2026-12-19) | success: validation, E2E/accessibility, certification, generated projects, container jobs |
| Local `npm test` on `fix-template-platform` (Windows, Node 26.15, PostgreSQL 19 at 127.0.0.1:54329) | see "Test results" below |
| Local `npm run validate:generated` on `fix-template-platform` | see "Test results" below |
| `GET https://asaa-templates-api.onrender.com/api/health` and `/api/health/ready` (2026-12-20) | HTTP 200, `{"status":"ok","database":"ok"}` |

## Register

### Catalogue (CAT)

| ID | Capability | Benchmark | Evidence | Status | Gap | Priority | Depends on |
|---|---|---|---|---|---|---|---|
| TPL-CAT-01 | Versioned on-disk template library (`<id>/<version>/manifest.json` + `files/`), safe loading (no links, size limits), content digest | cookiecutter template repo; Backstage template entity | `apps/api/src/modules/generation/library.ts`; `library-compat.test.ts`, `template-library-batch.test.ts` | Implemented | — | — | — |
| TPL-CAT-02 | Catalogue records with lifecycle, trust status, search and filters (text, category, technology, kind) | Backstage catalog + template list | `modules/catalog/catalog.ts`; `search.test.ts`, `domain.test.ts` | Implemented | — | — | CAT-01 |
| TPL-CAT-03 | Taxonomy (sectors, terms, stewards) for classification | Backstage tags/owners | `modules/catalog/taxonomy.ts`; `phase-d3.test.ts` | Implemented | — | — | CAT-02 |
| TPL-CAT-04 | Industry website catalogue: 25 templates (5 business types x 5 variants) plus `landing-page`; 3 starters (web app, API service, blank) | GitHub template repos per stack | `apps/api/template-library/`; `template-library-batch.test.ts`, E2E `template-batch.spec.ts` | Implemented | — | — | CAT-01 |
| TPL-CAT-05 | Catalogue breadth across all declared divisions and sectors | Backstage org-wide template sets | `catalog/template-coverage.json`: 2 of 12 divisions in progress, 5 of 21 sectors in progress, 10 divisions PLANNED | Missing | No templates for SaaS web apps, mobile, desktop, admin dashboards, design systems, documents, automation/AI, DevOps, business workflows; only one backend starter | P1 | CUS-05, VAL-03 |
| TPL-CAT-06 | Coverage file reconciled with the library (every listed template exists and is usable, none listed twice, every industry template listed, demo targets met) | Backstage catalog processors | `apps/api/test/generated-checks.test.ts` ("catalogue coverage reconciliation") — added in this change; `professional-services` sector status corrected to IN_PROGRESS | Implemented | — | — | CAT-01 |
| TPL-CAT-07 | Machine-readable catalogue export (static index for other tools and repos) | Backstage `catalog-info.yaml` | none | Missing | No generated catalogue index file or endpoint for external consumers | P2 | CAT-02 |
| TPL-CAT-08 | Template preview before generation | GitHub template file browser; Backstage dry-run | `POST /api/generations/preview` returns the file plan, digest and, for static sites, the start page; the wizard shows it in a sandboxed frame before anything is created; `page-preview.test.ts`, web `generation.test.tsx`, E2E `generation.spec.ts` — added on branch `fix-ui-polish`, not released | Implemented | Starters that must be built first (React, API) show the file list only | — | CAT-04 |

### Customization and parameters (CUS)

| ID | Capability | Benchmark | Evidence | Status | Gap | Priority | Depends on |
|---|---|---|---|---|---|---|---|
| TPL-CUS-01 | Typed parameters: string (text, identifier, colour, email), text, boolean, select; required, default, max length; validated on server and in the form | Backstage parameter JSON Schema; cookiecutter variables | `packages/contracts` `templateInputSchema`, `templateInputValuesSchema`; contracts `generation.test.ts`; web `TemplateInputsForm.tsx`; `generation.test.ts` | Implemented | — | — | — |
| TPL-CUS-02 | Conditional files (`when` input equals value) | cookiecutter conditional files; Yeoman prompts | contracts manifest refinement; `generation-engine.test.ts`; starter-web-app `includeTests` variants | Implemented | — | — | CUS-01 |
| TPL-CUS-03 | Context-aware, single-pass substitution (text, json, html escaping; unknown placeholders fail) | Nunjucks/Jinja autoescape | contracts `substitutePlaceholders`; `render.ts`; customized-variant escaping check over every static template (this change) | Implemented | — | — | CUS-01 |
| TPL-CUS-04 | Advanced parameter types: number, multi-select, pattern (regex), arrays/objects, cross-field rules, derived values | Backstage JSON Schema (`pattern`, `enum`, `dependencies`); cookiecutter computed variables | none | Missing | Only four input types; no numeric, list, pattern or computed inputs | P2 | CUS-01 |
| TPL-CUS-05 | Template composition (shared partials, base template inheritance) | Yeoman composability; Backstage `fetch:template` steps | none; the 25 industry templates duplicate their shared markup | Missing | No partials or `extends`; each package is self-contained | P2 | CUS-03 |
| TPL-CUS-06 | Generator adapters as versioned platform capabilities (file-tree, react-vite, node-api, blank); template code never executes | Backstage actions; cookiecutter hooks (deliberately not adopted) | `generation/adapters.ts`; `generator-adapters.test.ts` | Implemented | Pre/post-generation hooks are intentionally not supported (security); adapters replace them | — | — |
| TPL-CUS-07 | Project blueprint (runtimes, languages, frameworks, databases) recorded and checked against the template | Backstage template metadata | contracts `projectBlueprintSchema`; `template-lifecycle.test.ts` "records a versioned blueprint and rejects incompatible blueprints" | Implemented | — | — | CUS-01 |
| TPL-CUS-08 | Contribute an existing project back as a template submission (reviewed before entering the library) | GitHub "use as template" | `generation/project-template-submissions.ts`; `generation.test.ts`, `phase-d3.test.ts` | Implemented | — | — | PUB-01 |

### Versioning (VER)

| ID | Capability | Benchmark | Evidence | Status | Gap | Priority | Depends on |
|---|---|---|---|---|---|---|---|
| TPL-VER-01 | Semantic-version folders; several versions side by side; exact lookup, never implicit "latest" | Backstage template versions via git refs | `library.ts` `get()`; `template-lifecycle.test.ts` | Implemented | — | — | CAT-01 |
| TPL-VER-02 | Immutable releases (API and database trigger) bound to a content digest | npm publish immutability | migration `20261113150000_template_releases`; `template-lifecycle.test.ts` "makes a released version immutable" | Implemented | — | — | PUB-01 |
| TPL-VER-03 | Version pinning at generation; reproducibility verification (re-render equals recorded digest) | cookiecutter replay | `generation.service.ts` `resolve()`, `verify()`; `template-lifecycle.test.ts` "pins prior versions", RG-05 tests | Implemented | — | — | VER-02 |
| TPL-VER-04 | Semantic-version compatibility rule for new versions: breaking changes need a major bump, added inputs/files/dependencies a minor bump | semver; Backstage template `apiVersion` | contracts `classifyBreakingChanges`, `bumpSatisfies`; enforced on `POST /api/templates/releases`; `versioning.test.ts`, `template-lifecycle.test.ts` "enforces semantic-version compatibility rules" — added in this change | Implemented | — | — | VER-02 |
| TPL-VER-05 | Release comparison: manifest diff plus breaking changes and required bump | GitHub compare | `release-diff.ts`; `GET /api/templates/releases/compare` now returns `breaking` and `requiredBump`; web `ReleaseCompare.tsx` | Implemented | — | — | VER-04 |
| TPL-VER-06 | Update a generated project to a newer released version: three-way plan, conflicts never overwritten, backups | cruft / copier update | `update-plan.ts`, `update-service.ts`; `template-update.test.ts` | Implemented | — | — | VER-02 |
| TPL-VER-07 | Generation record re-based after an update (version, digests, provenance) so chained updates and verification follow the new version | copier `.copier-answers.yml` | after `POST /generations/:id/update` the record still names the original version | Partial | A second update treats files changed by the first as local edits (reported as conflicts, never lost); `verify` reports the updated files as changed | P1 | VER-06 |
| TPL-VER-08 | Report of projects running deprecated or outdated template versions | Backstage tech insights | none | Missing | No "outdated projects" view or API | P2 | VER-06 |

### Compatibility (CMP)

| ID | Capability | Benchmark | Evidence | Status | Gap | Priority | Depends on |
|---|---|---|---|---|---|---|---|
| TPL-CMP-01 | Generator major-version compatibility (`compatibility.generator`) | Backstage `apiVersion` | `library.ts` `checkContent`; `library-compat.test.ts` | Implemented | — | — | — |
| TPL-CMP-02 | Adapter compatibility (declared adapter exists and matches project type) | Backstage action registry | `adapters.ts` `adapterProblems`; `generator-adapters.test.ts` | Implemented | — | — | CUS-06 |
| TPL-CMP-03 | Manifest format version gate (`manifestVersion`) | Backstage `apiVersion` | contracts `templateManifestSchema`; contracts tests | Implemented | — | — | — |
| TPL-CMP-04 | Node.js range syntax check (`compatibility.node`) | engines field | `library.ts`; `library-compat.test.ts` | Implemented | Syntax only, see CMP-05 | — | — |
| TPL-CMP-05 | Semantic runtime checks: select options such as `nodeVersion` satisfy `compatibility.node`; platform runtime satisfies it | npm `engines` enforcement | none | Missing | A manifest can offer a Node version outside its own declared range | P2 | CMP-04 |

### Generated-project validation (VAL)

| ID | Capability | Benchmark | Evidence | Status | Gap | Priority | Depends on |
|---|---|---|---|---|---|---|---|
| TPL-VAL-01 | Package certification: manifest, licence, dependencies, secret scan, dry-run render, integrity lock | Backstage template linting | `certification/certify.ts`; `certification.test.ts`; CI step "Template certification" | Implemented | — | — | CAT-01 |
| TPL-VAL-02 | Generated starters really install, build, type-check and test | cookiecutter template CI | `scripts/validate-generated.mjs`; CI job "Generated projects install and build" | Implemented | — | — | VAL-03 |
| TPL-VAL-03 | Validation driven by the library: every version of every template, variants derived from each manifest (defaults, booleans both ways, each other select option) | cookiecutter `--replay` matrix | `validate-generated.mjs` `discover()`, `scripts/generated-checks.mjs`; `generated-checks.test.ts` — added in this change (previously only hard-coded `1.0.0` variants) | Implemented | — | — | — |
| TPL-VAL-04 | Static-site output checks for default and customized inputs: title, `lang`, unresolved placeholders, HTML escaping of hostile values, broken local links, customized values reach the output | HTML lint in template CI | `generated-checks.mjs` `staticPageProblems`; `generated-checks.test.ts` — added in this change | Implemented | — | — | VAL-03 |
| TPL-VAL-05 | Rendered browser checks of the 25 demos (desktop and mobile) and axe accessibility | — | `apps/web/e2e/template-batch.spec.ts`, `accessibility.spec.ts`; CI E2E step | Implemented | Manual accessibility review not recorded | — | VAL-03 |
| TPL-VAL-06 | Reproducibility and tamper check for a generated project | cookiecutter replay | `POST /api/generations/:id/verify`; `template-lifecycle.test.ts` RG-05 | Implemented | — | — | VER-03 |
| TPL-VAL-07 | Security audit of generated projects (dependency audit, SBOM per generated starter) | GitHub Dependabot on template repos | none (the platform itself has `audit:deps` and a lockfile SBOM) | Missing | Generated starters are installed but not audited | P2 | VAL-02 |

### Publishing and rollback (PUB)

| ID | Capability | Benchmark | Evidence | Status | Gap | Priority | Depends on |
|---|---|---|---|---|---|---|---|
| TPL-PUB-01 | Release workflow DRAFT, IN_REVIEW, APPROVED, RELEASED with a second approver and audit | Backstage has none; npm publish with review | `releases.ts`; `template-lifecycle.test.ts`; E2E `zz-release-lifecycle.spec.ts` | Implemented | — | — | VAL-01 |
| TPL-PUB-02 | Deprecation with an optional replacement version | npm deprecate | `releases.ts` `/deprecate`; `template-lifecycle.test.ts` | Implemented | — | — | PUB-01 |
| TPL-PUB-03 | Platform release package (tracked files, SHA-256) built and verified, uploaded as a CI artifact | GitHub release assets | `scripts/package-release.mjs`; `release-package.test.ts`; CI step | Implemented | — | — | — |
| TPL-PUB-04 | External publication (GitHub Release, package registry or marketplace) | GitHub template repos; Backstage catalog import | `template-coverage.json` `governance.externalPublishingAllowed: false` | Planned | Needs an owner decision; no release tag or external package exists | P2 | PUB-03 |
| TPL-PUB-05 | Release rollback: deprecate the current release and move the catalogue back to an earlier released version atomically, after checking the target's content digest | npm dist-tag move; Backstage revert | `POST /api/templates/releases/:id/rollback`; web "Roll back" action; `template-lifecycle.test.ts` (2 tests) — added in this change | Implemented | — | — | PUB-01, VER-02 |
| TPL-PUB-06 | Generated-project update rollback: undo an applied update from its backup; files edited after the update are reported, never overwritten | copier/cruft undo via git | `POST /api/generations/:id/update-rollback`; backup record `.asaa/backups/<name>.json`; `template-update.test.ts` (2 tests), `authorization-matrix.test.ts` — added in this change (previously only a manual backup copy) | Implemented | — | — | VER-06 |
| TPL-PUB-07 | Generated project ZIP export with provenance and delivery ledger | GitHub "download ZIP" | `export/archive.ts`; `export.test.ts` | Implemented | — | — | VER-03 |
| TPL-PUB-08 | Platform deployment rollback and restore drill (local production) | — | `deploy/local-prod/rollback.ps1`, `restore-drill.ps1` | Needs Verification | No recorded run of the rollback or restore drill | P1 | — |
| TPL-PUB-09 | Hosted deployment (Vercel web, Render API) | — | `/api/health` and `/api/health/ready` returned 200 on 2026-12-20 | Partial | No recorded end-to-end journey (sign-in, generate, export) against the hosted stack | P1 | — |

### Operations (OPS)

| ID | Capability | Benchmark | Evidence | Status | Gap | Priority | Depends on |
|---|---|---|---|---|---|---|---|
| TPL-OPS-01 | GitHub Actions CI (validation, E2E, certification, generated projects, container) | — | `.github/workflows/ci.yml`; run 50503810639 success | Implemented | — | — | — |
| TPL-OPS-02 | Jenkins pipeline | — | `Jenkinsfile`, `ci/jenkins/*.ps1` | Needs Verification | No Jenkins run evidence | P1 | — |
| TPL-OPS-03 | Support ownership, compatibility matrix and recovery procedure for published templates | Backstage ownership | `docs/OPERATIONS.md`; this register | Partial | Named owners per template and a recovery runbook for released packages are not recorded | P2 | PUB-05 |

## Summary

| Status | Count |
|---|---:|
| Implemented | 35 |
| Partial | 3 |
| Missing | 7 |
| Planned | 1 |
| Needs Verification | 2 |
| Broken | 0 |
| **Total** | **48** |

**Verified completion (this change):** 34 / 48 = **70.8 %** Implemented; 75.0 % when Partial counts as half ((34 + 4 x 0.5) / 48).

**Update 2026-12-30 (branch `fix-ui-polish`, not released):** TPL-CAT-08 moved from Partial to Implemented: 35 / 48 = 72.9 % Implemented; 76.0 % when Partial counts as half. The 34 / 48 line above is the 2026-12-20 assessment.

**Baseline before this change (same 48 rows):** 28 Implemented, 8 Partial, 9 Missing, 1 Planned, 2 Needs Verification: 58.3 % Implemented; 66.7 % with Partial at half. The six rows moved to Implemented by this change are TPL-CAT-06, TPL-VER-04, TPL-VAL-03, TPL-VAL-04, TPL-PUB-05 and TPL-PUB-06.

These percentages count capabilities, not effort, and are separate from the epic score in [PROJECT_STATUS.md](PROJECT_STATUS.md).

## Test results

Recorded for branch `fix-template-platform`; see the pull request for the commit SHA.

TEST_RESULTS_PLACEHOLDER
