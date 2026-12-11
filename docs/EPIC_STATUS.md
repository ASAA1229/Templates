# Templates Epic Status Register

**As of:** 2026-11-14 | **Evidence basis:** current main tree and user-reported platform status; implementation maturity remains to be reconciled

| Epic | Workstream | Development | Testing | Integration | Acceptance / release | Current note |
|---|---|---|---|---|---|---|
| TMP-E01 | Platform foundation and modular architecture | **PARTIAL** — local implementation exists; exact-head container build failed | Run 48701525611 job 149702049772: seven TS2339 `projectId` errors in requirements.ts; main validation also audit-failed | Local only; container build failed | Not accepted | Correct typing and rerun full CI |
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

TMP-E01 is reclassified from complete locally to **PARTIAL** because the exact documentation-head CI [48701525611](https://github.com/ASAA1229/Templates/actions/runs/48701525611) independently failed the production container build (job 149702049772) with seven TS2339 errors in `src/modules/requirements/requirements.ts` at lines 121, 136, 184, 212, 268, 299 and 326: inferred types do not expose `projectId`. The core validation job 149702050098 also failed the high-severity `minimatch` audit. Generated-project job 149702050269 passed. This is a confirmed buildability gap, not only a skipped validation job.

The 15-workstream weighted score is now **70.0%**: seven complete × 1.00, seven partial × 0.50 and one externally blocked × 0.00, divided by 15. This supersedes 73.3% (one complete workstream downgraded to partial, −3.3 pp). All other epic/workstream classifications remain unchanged. Release remains **NO-GO**.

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
