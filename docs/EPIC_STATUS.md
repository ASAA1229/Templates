# Templates Epic Status Register

**As of:** 2026-11-14 | **Evidence basis:** current main tree and user-reported platform status; implementation maturity remains to be reconciled

| Epic | Workstream | Development | Testing | Integration | Acceptance / release | Current note |
|---|---|---|---|---|---|---|
| TMP-E01 | Platform foundation and modular architecture | Implemented locally (RG-01 to RG-15) | Agent-reported validate/smoke/E2E 27/27 green; coordinator rerun of validate failed at api typecheck with Windows EPERM on Prisma engine DLL (inconclusive) | Local only | Not accepted | Not CI VERIFIED |
| TMP-E02 | Internal access, roles and governance | Implemented locally (roles, MFA, isolation) | Authorization matrix and MFA suites pass locally (agent-reported) | Local only | Not accepted | RG-01/02 |
| TMP-E03 | Taxonomy, sectors and divisions | Docs present; 25 demo packages across sectors | Certification 29/29 (agent-reported) | Not assessed | Not accepted | Docs foundation |
| TMP-E04 | Template catalog, demos and lifecycle | Implemented locally | Lifecycle/certification tests pass locally (agent-reported) | Local only | Not accepted | RG-04/05/06 |
| TMP-E05 | Visual builder and source configuration | Partial (workspace file editor, diff, history) | workspace-files tests pass locally | Local only | Not accepted | Visual builder not evidenced separately |
| TMP-E06 | Workspaces, versioning and collaboration | Implemented locally (files, history, release pinning) | Local tests; two-person release lifecycle E2E | Local only | Not accepted | RG-06/11 |
| TMP-E07 | AI-assisted creation and JARVIS mini-features | Target scope | Not assessed | Not assessed | Not accepted | JARVIS mini-features |
| TMP-E08 | ZIP, GitHub and deployment pathways | ZIP export implemented locally; Git hand-off/deploy not authorized | export tests pass locally | No deployment | Not authorized | RG-08 |
| TMP-E09 | QA, security, testing and documentation | Implemented locally | axe sweep, reflow, certification pass locally; manual screen-reader review not done | Local only | Not accepted | RG-09 |
| TMP-E10 | Offline Linux/AIX environment snapshot | IN DEVELOPMENT (Environment Snapshot, uncommitted; not done) | Not assessed | Not assessed | Not accepted | Python; TXT/JSON; CMM ICG/ACQ/ISS |
| TMP-E11 | Operations, monitoring, assets and connectors | Partial (backup, readiness, resolver, connector contracts) | Fake-server connector tests pass locally | Live Jenkins/Nexus pending | Not accepted | RG-10/12/13/14 |

**Reconciled 2026-11-14 (documentation owner):** development, testing, integration and acceptance columns updated to the verified evidence in PROJECT_STATUS.md. Local evidence is not CI evidence (no GitHub Actions run observed; `gh` unauthenticated) and nothing here is CI VERIFIED.

**Reconciled 2026-11-15 (documentation owner):** development, testing, integration and acceptance columns updated to the verified evidence in PROJECT_STATUS.md. Local evidence is not CI evidence (no GitHub Actions run observed; `gh` unauthenticated) and nothing here is CI VERIFIED.


---

## 2026-11-19 discovery reconciliation

Sets 1–12 are closed. New selections are candidate requirements only; existing development, testing, integration and acceptance statuses remain unchanged until verified evidence is recorded. Pending mapping includes template taxonomy/catalogue, authoring/generation, customization/export, lifecycle/versioning, collaboration, AI/JARVIS mini-features, security/isolation, deployment/connectors, offline Linux/AIX snapshot, and cross-project data/security/DevOps/quality requirements. See [PENDING_WORK_REGISTER.md](PENDING_WORK_REGISTER.md). Current release remains NO-GO.


## Evidence reconciliation — 2026-11-20

| Area | Current verified state | Remaining evidence |
|---|---|---|
| CI on `new` | Passed, run 44729067877 | Verify exact current head and rerun before promotion |
| CI on `dev` | Earlier observed failures, runs 44589355785 and 44589341247 | Rerun current head; resolve failures |
| Template platform and demo catalogue | Implementation and CI evidence exist | Owner acceptance, full category/quality coverage and generated-project compatibility |
| Environment Snapshot | Automated tests/feature evidence exist | Native Linux/AIX execution, TXT/JSON and CMM ICG/ACQ/ISS acceptance |
| Accessibility | Automated axe/reflow evidence exists in prior local records | Manual screen-reader and assistive-technology review |
| Execution isolation | Test/fake-daemon evidence exists | Live container boundary and resource/network/filesystem enforcement |
| Jenkins/Nexus and deployment | Contracts/fake-server tests only | Approved live integration and operational recovery evidence |
| Release acceptance | Not accepted; NO-GO | Close external, device/host, operations and owner gates |

Do not promote local, agent-reported or fake-server evidence to CI VERIFIED or live-integration status. See [Project Status](PROJECT_STATUS.md) and [Pending Work](PENDING_WORK_REGISTER.md).


## Owner decision update — 2026-11-27

Requirements/constraints clarified:
- Employee and management access only.
- ₹0/local-first; dummy data until investment.
- Jenkins is in use; Nexus is paid and intentionally paused, not a blocker.
- Environment Snapshot remains an offline Linux/AIX capability with TXT/JSON reports and CMM ICG/ACQ/ISS context.

These decisions do not upgrade or downgrade any epic's development, test, integration or acceptance state. Existing evidence is preserved; verify the current exact branch commit before changing status.

## Monitoring recalculation — 2026-12-02

**Weighted workstream progress: 73.3%** = 8 complete locally × 1.00 + 6 partial × 0.50 + 1 externally blocked × 0.00, divided by 15 RG workstreams. Local completion is not operational acceptance.

CI passed on new `1e3fafa7` (run 46723386539). Live execution isolation, manual accessibility, native Linux/AIX Environment Snapshot acceptance, operational recovery and owner acceptance remain open. Release remains **NO-GO**.

## Monitoring evidence — 2026-12-02 08:18 IST

Weighted workstream progress remains **73.3%** (8 complete locally × 1.00 + 6 partial × 0.50 + 1 externally blocked × 0.00, divided by 15 RG workstreams). Local completion is not operational acceptance.

- Current `new` head `32177eb19287fe74abfd2a80c59288639325eeb0`: CI failed in run 46732088764 at the high/critical dependency audit step.
- The container build/static security checks and generated-project install/build jobs passed in that run.
- Earlier CI pass 46723386539 was on older SHA `1e3fafa763ea501908a942c193ec037d156266fc`; it does not establish current-head success.
- Advisory IDs and affected dependency paths are NOT VERIFIED from the available job summary.

Epic development states remain unchanged. Live isolation, manual accessibility, native Linux/AIX Environment Snapshot, operational recovery and owner acceptance remain open. Release remains **NO-GO**.

## Epic scoring reconciliation — 2026-12-03

The 15-workstream weighted score remains **73.3%**: eight complete locally × 1.00, six partial × 0.50 and one externally blocked × 0.00. The current CI audit failure does not erase local implementation evidence, but the skipped validation stages are not counted as current CI verification. No epic/workstream classification was upgraded.



## Epic scoring reconciliation — 2026-12-04 08:38 IST

The 15-workstream weighted score remains **73.3%**: eight complete locally × 1.00, six partial × 0.50 and one blocked × 0.00, divided by 15. No workstream classification changed. Exact `new` head `8c267ab28a207261f1a945d9908dadcb15cd14b2` failed CI run 47025719454 at the high/critical dependency audit; container/static-security and generated-project build jobs passed, while core validation and E2E/accessibility were skipped. Local completion is not release acceptance.


## Epic scoring reconciliation — 2026-12-06 08:36 IST

The 15-workstream weighted score remains **73.3%**: eight complete locally × 1.00, six partial × 0.50 and one externally blocked × 0.00, divided by 15. Exact `new` head `7be2d213d9cdd83c8b06931c8238dcc0a5b00549` failed CI run 47257441267 at the high-severity `minimatch` audit. Container/static-security and generated-project build jobs passed; core validation and E2E/accessibility were skipped. No workstream classification is upgraded by this run; release remains **NO-GO**.

## Epic scoring reconciliation — 2026-12-07 08:53 IST

The 15-workstream weighted score remains **73.3%**: eight complete locally × 1.00, six partial × 0.50 and one externally blocked × 0.00, divided by 15. Exact `new` head `1217d7e6740ae7d76d951634253eac1fee844477` failed CI run 47601809076 at the high-severity `minimatch` audit (GHSA-cf2h-pxjq-68xw, GHSA-c859-jr93-m5j4, GHSA-hqmv-qgp3-jx75). Container/static-security and generated-project install/build passed; core validation and E2E/accessibility were skipped. No workstream classification is upgraded by this run; release remains **NO-GO**.

## Final documentation-head evidence — 2026-12-07 08:53 IST

Final documentation-only `new` head `864b0f7097160315889be367230ee79e3e7ad15c` failed CI run 47742472959 at the high-severity `minimatch` audit (GHSA-cf2h-pxjq-68xw, GHSA-c859-jr93-m5j4, GHSA-hqmv-qgp3-jx75). Container/static-security and generated-project install/build passed; core validation, migration, certification and E2E/accessibility were skipped. No workstream classification changed; weighted score remains 73.3%. Release remains NO-GO.
