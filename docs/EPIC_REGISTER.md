# Templates Requirements / Epic Register

**Assessment:** 2026-12-12 08:36 IST · **Branch:** `new` · **Head:** `776359bfa1ee32943685de837d241450baa3ce3a`

| ID | Workstream | Status | Current evidence / remaining work |
|---|---|---|---|
| RG-01 | Access and authorization | IMPLEMENTED BUT NOT VERIFIED | Prior authorization matrix/route tests; current validation blocked before tests by high-severity dependency audit. |
| RG-02 | Authentication lifecycle and MFA | IMPLEMENTED BUT NOT VERIFIED | Prior auth lifecycle/TOTP/recovery tests; rerun on security-clean exact head and verify live session flows. |
| RG-03 | CI and regression baseline | PARTIALLY COMPLETE | Run 48878751903 fails dependency audit and production container build; downstream validation skipped. |
| RG-04 | Template certification | IMPLEMENTED BUT NOT VERIFIED | Earlier 29/29 local certification evidence; current certification step skipped after audit failure. |
| RG-05 | Blueprint-to-builder contract | PARTIALLY COMPLETE | Production container build reports seven TS2339 `projectId` type errors in `apps/api/src/modules/requirements/requirements.ts`. |
| RG-06 | Template authoring and release lifecycle | IMPLEMENTED BUT NOT VERIFIED | Versioned releases and lifecycle UI/tests previously recorded; current end-to-end validation skipped. |
| RG-07 | Isolated build/test execution | PARTIALLY COMPLETE | Worker limits/cleanup foundations exist; container boundary not verified and production image build fails. |
| RG-08 | Project export and hand-off | IMPLEMENTED BUT NOT VERIFIED | ZIP export/manifest/zip-slip tests previously recorded; rerun current regression suite. |
| RG-09 | Accessibility and usability | PARTIALLY COMPLETE | Automated axe/reflow evidence historical; current E2E/accessibility skipped and manual screen-reader review not done. |
| RG-10 | Release approval | BLOCKED | Owner-approved topology, RPO/RTO, rollback/incident process and explicit release authorization pending. |
| RG-11 | Online workspace (files, diff, history, conflicts) | IMPLEMENTED BUT NOT VERIFIED | Workspace-file tests previously recorded; current validation skipped. |
| RG-12 | Governed connectors | PARTIALLY COMPLETE | Fake-server connector contracts; live Jenkins connection requires approved endpoint/credentials. Paid Nexus remains intentionally paused, not a blocker. |
| RG-13 | Asset dependency, license and version resolution | IMPLEMENTED BUT NOT VERIFIED | Historical resolver tests; current full validation skipped. |
| RG-14 | Delivery operations: backup, readiness, observability | PARTIALLY COMPLETE | Backup/verify/restore-check and readiness/load foundations; alert routing, RPO/RTO and deployment acceptance pending. |
| RG-15 | Sector and technology coverage | PARTIALLY COMPLETE | Catalog packages exist; generated-project install/build/test job passes, but current certification step is skipped. |

## Scoring

VERIFIED COMPLETE 1.00; IMPLEMENTED BUT NOT VERIFIED 0.75; PARTIALLY COMPLETE 0.50; NOT STARTED 0.00; BLOCKED 0.00. Current score: (7 × 0.75 + 7 × 0.50 + 1 × 0) / 15 = **58.3%**.

## Current workflow evidence

- [CI 48878751903](https://github.com/ASAA1229/Templates/actions/runs/48878751903) — FAILURE on current `new` head.
- Core job 150314376254 — high-severity `minimatch` audit failure.
- Container job 150314376669 — static Dockerfile checks pass; production build fails with seven TypeScript errors.
- Generated-project job 150314376698 — PASS, including release archive integrity and generated-project install/build/test.

Advisories: GHSA-cf2h-pxjq-68xw, GHSA-c859-jr93-m5j4 and GHSA-hqmv-qgp3-jx75.
