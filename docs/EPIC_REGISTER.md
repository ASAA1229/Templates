# Templates Epic Register — 2026-11-14

| ID | Epic | Development | Testing | Integration | Acceptance/release |
|---|---|---|---|---|---|
| TMP-E01 | Platform foundation/modular architecture | **PARTIAL** — implementation present; current container build fails | Run 48701525611 job 149702049772: seven TS2339 `projectId` errors in requirements.ts; validation audit failed | Local only; container build failed | Not accepted | Correct typing and rerun full CI |
| TMP-E02 | Internal access/roles/governance | Implemented locally (roles, MFA, isolation) | Authorization matrix and MFA suites pass locally (agent-reported) | Local only | Not accepted |
| TMP-E03 | Taxonomy/sectors/divisions | Docs present; 25 demo packages across sectors | Certification 29/29 (agent-reported) | Not assessed | Not accepted |
| TMP-E04 | Catalog/demo templates/lifecycle | Implemented locally | Lifecycle/certification tests pass locally (agent-reported) | Local only | Not accepted |
| TMP-E05 | Visual builder/source configuration | Partial (workspace file editor, diff, history) | workspace-files tests pass locally | Local only | Not accepted |
| TMP-E06 | Workspaces/versioning/collaboration | Implemented locally (files, history, release pinning) | Local tests; two-person release lifecycle E2E | Local only | Not accepted |
| TMP-E07 | AI-assisted creation | Target scope | Not assessed | Not assessed | Not accepted |
| TMP-E08 | ZIP/GitHub/deployment pathways | ZIP export implemented locally; Git hand-off/deploy not authorized | export tests pass locally | No deployment | Not authorized |
| TMP-E09 | QA/security/documentation | Implemented locally | axe sweep, reflow, certification pass locally; manual screen-reader review not done | Local only | Not accepted |
| TMP-E10 | Offline Linux/AIX environment snapshot | IN DEVELOPMENT (Environment Snapshot, uncommitted; not done) | Not assessed | Not assessed | Not accepted |
| TMP-E11 | Operations/monitoring/assets/connectors | Partial (backup, readiness, resolver, connector contracts) | Fake-server connector tests pass locally | Live Jenkins/Nexus pending | Not accepted |

User-reported basic platform completion is retained as a report, not upgraded to verified completion without branch/runtime evidence.

**Reconciled 2026-11-14 (documentation owner):** development, testing, integration and acceptance columns updated to the verified evidence in PROJECT_STATUS.md. Local evidence is not CI evidence (no GitHub Actions run observed; `gh` unauthenticated) and nothing here is CI VERIFIED.

**Reconciled 2026-11-15 (documentation owner):** development, testing, integration and acceptance columns updated to the verified evidence in PROJECT_STATUS.md. Local evidence is not CI evidence (no GitHub Actions run observed; `gh` unauthenticated) and nothing here is CI VERIFIED.

---

## Discovery expansion — Sets 1–12 (2026-11-19)

All questions in Sets 1–12 were answered “all of the above”. Treat these as candidate requirements for reconciliation, not implementation evidence or a delivery commitment. Preserve TMP-E01–TMP-E11 and their existing evidence/status values. Map applicable additions as sub-epics/features: expanded template categories and industry taxonomy; scratch/import/GitHub/AI/visual authoring; customization and generated outputs; lifecycle/versioning/compatibility; collaboration; AI/JARVIS mini-features; validation and quality; deployment; assets/connectors; and offline Linux/AIX Environment Snapshot. Also map cross-cutting shared architecture, APIs/events, data governance, security/privacy, CI/CD/infrastructure, and quality engineering/testing. No status promotion from questionnaire answers.

## Owner decision alignment — 2026-11-27

Apply these constraints to existing epics without duplicating them or changing implementation status:
- Internal employee/management access only.
- Zero-cost/local-first development and dummy data until investment.
- Jenkins remains in use; Nexus is intentionally paused because it is paid.
- Offline Environment Snapshot for Linux/AIX, with TXT/JSON output and CMM ICG/ACQ/ISS reporting; no network dependency.
- Preserve template lifecycle, authoring, builder/generation, export, collaboration, security isolation, quality gates and documentation requirements.

The platform's existing epic IDs and evidence remain authoritative; update statuses only after exact-commit tests and review.

Current monitoring reference — 2026-12-02: workstream progress estimate 73.3%; CI passed on new. Live isolation, manual accessibility, native Linux/AIX Environment Snapshot, operations and owner acceptance remain open. See [EPIC_STATUS](EPIC_STATUS.md), [PROJECT_STATUS](PROJECT_STATUS.md), and the [organization monitoring report](https://github.com/ASAA1229/organization/blob/new/reports/ORGANIZATION_MONITORING_2026-12-02.md).

## Monitoring reference — 2026-12-07

Weighted workstream progress remains **73.3%** (eight complete locally × 1.00, six partial × 0.50 and one externally blocked × 0.00, divided by 15). Final documentation-only `new` head before this register refresh: `27d7ace144c41f50bc156b74866fb29841172891`; CI run [47742915086](https://github.com/ASAA1229/Templates/actions/runs/47742915086) failed at the high-severity `minimatch` audit. Container/static-security and generated-project jobs passed; core validation, certification and E2E/accessibility were skipped. No workstream classification changed. Jenkins remains in use; paid Nexus is intentionally paused and is not a blocker. See [EPIC_STATUS](EPIC_STATUS.md), [PROJECT_STATUS](PROJECT_STATUS.md), [PENDING_WORK_REGISTER](PENDING_WORK_REGISTER.md) and [RELEASE_READINESS](RELEASE_READINESS.md). Release remains NO-GO.

## Monitoring reconciliation — 2026-12-11 08:16 IST

**Current branch:** `new`  
**Exact current head:** `8ff32e2d84ad8daa381e90073b2fa18d11e890b2` (2026-12-07 03:34:51 UTC; `docs(epics): refresh monitoring reference 2026-12-07`).

**Exact-head CI:** [Templates CI run 47743355588](https://github.com/ASAA1229/Templates/actions/runs/47743355588) completed **FAILURE** on this exact SHA (2026-12-07 03:34:54–03:36:34 UTC).
- Core format/lint/typecheck/test/build job 146379459452 failed at `npm audit --audit-level=high`.
- One high-severity `minimatch` vulnerability affects versions 7.4.0–11.0.7; advisories: [GHSA-cf2h-pxjq-68xw](https://github.com/advisories/GHSA-cf2h-pxjq-68xw), [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4), and [GHSA-hqmv-qgp3-jx75](https://github.com/advisories/GHSA-hqmv-qgp3-jx75). The log reports a non-forced `npm audit fix` path; any dependency change still requires normal review and policy gates.
- Generated-project install/build job 146379459001: **PASS**.
- Container build/static-security job 146379459195: **PASS**.
- Migration, core validation, performance budget, smoke test, template certification dry-run and E2E/accessibility steps were **SKIPPED** after the audit failure; these remain **NOT TESTED** on this SHA.

**Weighted workstream progress remains 73.3%**: eight complete locally × 1.00, six partial × 0.50 and one externally blocked × 0.00, divided by 15. Local completion is not release acceptance. **Release remains NO-GO.**

Branch comparison `main` → `new`: `new` is 75 commits ahead and 3 behind; `main` head `07ec33bf69739abbbd24db906b4b7c65b3e6c75e`; `new` head `8ff32e2d84ad8daa381e90073b2fa18d11e890b2`. No merge or promotion was performed.

Remaining work: review compatible `minimatch` remediation and preserve the high-severity audit gate; rerun migration, format/lint/typecheck/tests/build, performance, smoke, template certification and E2E/accessibility on an exact candidate; verify live container isolation/resource limits; complete manual accessibility, native Linux/AIX Environment Snapshot acceptance, backup/restore, monitoring, rollback, incident ownership and owner approval. Jenkins remains in use; paid Nexus is intentionally paused and is not a blocker.

This monitoring reconciliation is documentation-only. No source, configuration, script, workflow, test, dependency, secret or other implementation file was modified by this update.

## Epic scoring correction — 2026-12-11 08:16 IST

TMP-E01 Platform foundation/modular architecture is now **PARTIAL** pending correction and verification of the requirements-module build failure. Exact documentation-head CI [48701525611](https://github.com/ASAA1229/Templates/actions/runs/48701525611) failed container build job 149702049772 with seven TypeScript TS2339 errors on `projectId` in `src/modules/requirements/requirements.ts` (lines 121, 136, 184, 212, 268, 299, 326); core validation job 149702050098 separately failed the high-severity `minimatch` audit. Generated-project job 149702050269 passed.

Updated 15-workstream score: **70.0%** = 7 complete × 1.00 + 7 partial × 0.50 + 1 externally blocked × 0.00, divided by 15. This supersedes 73.3%; no other workstream is reclassified. Release remains NO-GO.

## Final post-correction documentation-head CI — 2026-12-11 08:16 IST

The final documentation-only head at this poll is `52216360443834f2290c935b6f558837adf3adda`. Exact-head run [48701924389](https://github.com/ASAA1229/Templates/actions/runs/48701924389) completed **FAILURE**:
- Container build job 149703387512 failed the production image build with the same seven TS2339 `projectId` errors in `src/modules/requirements/requirements.ts` at lines 121, 136, 184, 212, 268, 299 and 326.
- Core validation job 149703387454 failed the high-severity `minimatch` audit (GHSA-cf2h-pxjq-68xw, GHSA-c859-jr93-m5j4, GHSA-hqmv-qgp3-jx75); migrations, validation, performance, smoke, certification and E2E/accessibility were skipped.
- Generated-project install/build job 149703387187 completed **SUCCESS**.

This confirms the TMP-E01 buildability gap on the final documentation head. The updated score remains **70.0%** (7 complete, 7 partial, 1 externally blocked / 15); release remains **NO-GO**. Do not treat generated-project success as a passing production container build.

## Latest post-update CI poll — 2026-12-11 08:16 IST

The latest documentation head `0ed315a969c67d7ae879f411355701de5706e37c` triggered [run 48702275381](https://github.com/ASAA1229/Templates/actions/runs/48702275381), still **IN PROGRESS** at the last poll. Core validation job 149704583077 had already **FAILED** at the high-severity `minimatch` audit; migration, validation, performance, smoke, certification and E2E/accessibility were skipped. Container build job 149704583069 and generated-project job 149704582636 remained **IN PROGRESS**. The previous exact-head run 48701924389 completed FAILURE with the same audit and seven TypeScript TS2339 `projectId` errors in the requirements module. TMP-E01 remains PARTIAL; progress remains **70.0%**; release remains NO-GO. Do not assume the in-progress jobs passed.

## Terminal documentation-head CI result — 2026-12-11 08:16 IST

Templates documentation head `7f4cd4be0e8bd180b989d01e62d9038c976c4061` completed [run 48702527263](https://github.com/ASAA1229/Templates/actions/runs/48702527263) with **FAILURE**. Core validation job 149705424854 failed the high-severity `minimatch` audit (GHSA-cf2h-pxjq-68xw, GHSA-c859-jr93-m5j4, GHSA-hqmv-qgp3-jx75). Container build job 149705424734 failed the production image build with the seven TS2339 `projectId` errors in `src/modules/requirements/requirements.ts`; generated-project install/build job 149705424295 passed. TMP-E01 remains PARTIAL; 15-workstream progress remains **70.0%** (7 complete, 7 partial, 1 blocked). Release remains **NO-GO**.
