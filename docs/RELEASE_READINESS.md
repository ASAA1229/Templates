# ASAA Templates Release Readiness

**Decision:** **NO-GO**  
**Assessment:** 2026-12-12 08:36 IST  
**Branch:** `new` · **Assessed head:** `776359bfa1ee32943685de837d241450baa3ce3a`

## Current exact-head workflow

[CI run 48878751903](https://github.com/ASAA1229/Templates/actions/runs/48878751903) completed FAILURE.

| Gate | Job ID | Result |
|---|---:|---|
| Dependency audit / core validation | 150314376254 | FAIL — high-severity minimatch finding |
| Static Dockerfile checks | 150314376669 | PASS |
| Production container image build | 150314376669 | FAIL — seven TS2339 `projectId` errors |
| Generated-project packaging/install/build/tests | 150314376698 | PASS |
| Migrations, format/lint/typecheck/tests/build, performance, smoke and certification | 150314376254 | SKIPPED after audit failure |
| E2E/accessibility | 150314376254 | SKIPPED |

## Security finding

One high-severity `minimatch` vulnerability was reported in the affected range 7.4.0–11.0.7:
- GHSA-cf2h-pxjq-68xw
- GHSA-c859-jr93-m5j4
- GHSA-hqmv-qgp3-jx75

The dependency remediation must be compatibility-reviewed and approved. Do not bypass the high/critical audit gate.

## Build failure

The production image build fails in `apps/api/src/modules/requirements/requirements.ts` with seven TS2339 errors: property `projectId` is not present on the inferred object types. The affected lines are 121, 136, 184, 212, 268, 299 and 326.

## Mandatory GO conditions

1. High-severity dependency audit clean on exact candidate.
2. Requirements-module TypeScript errors resolved and production container build passes.
3. Full migrations, lint, typecheck, unit/integration, performance and smoke validation passes.
4. Template certification and generated-project install/build tests pass on exact candidate.
5. E2E/accessibility, manual screen-reader and isolated execution evidence complete.
6. Release approval, recovery objectives, rollback and operational ownership accepted.
7. Jenkins/connector boundaries verified where used; paid Nexus remains intentionally paused and is not a blocker.

The passing generated-project job is limited evidence; it does not establish full platform release readiness. No deployment or branch promotion is authorized by this document.
