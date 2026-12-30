# Templates — Reusable Website and Application Template Platform — Project Status

**Review date:** 2026-12-14  
**Reporting window:** 2026-12-13 00:00–23:59 Asia/Kolkata  
**Working branch:** new  
**Code evidence head before this documentation update:** 53c9e8cdd748379a4578ef962035431f3644ced2

## Testing status — 2026-12-30

This is the current status. Older sections below are kept as history. Results come from the organization-wide test audit of 2026-12-29 and the CI runs named here. Feature counts come from [CAPABILITY-REGISTER.md](CAPABILITY-REGISTER.md); they were not recounted on 2026-12-29.

| Measure | Result |
|---|---|
| Release on `main` | `da6ac6d0` (2026-12-30); later commits change documentation only |
| Live on | API on Render, web on Vercel |
| Automated tests | In CI on the release: 592 passed, 1 skipped; browser and accessibility tests 34 passed; 0 failed |
| Coverage | API 87% of statements and 77% of branches; web 37% from unit tests |
| CI | CI 52719574812: all passed |
| Features | 35 implemented with passing tests, 3 partly built, 2 built but awaiting verification, 7 not built, 1 planned (48 rows) |

### Finalised

On `main`, covered by checks, and confirmed working where it runs.

- Signed-out visitors reach the sign-in page at desktop and phone width, also from a deep link.
- The single sign-on button opens the Auth0 login page, and the owner has signed in on the live site (2026-12-29).
- API and database health on the live service.

### Implemented and tested

On `main` with passing automated tests. Not yet confirmed by use on the live system.

- Released 2026-12-30: the new-project wizard shows the start page of a static site with the chosen text and colours before anything is created; the catalog lists templates first; employees no longer see actions the server refuses. Saving a file in the draft editor wiped unsaved settings; fixed.
- Catalogue taxonomy rules, package certification and archive integrity.
- Release rollback, generated-project update rollback and version compatibility rules.
- Browser and accessibility tests in CI.
- A load run of the API.

### Implemented, testing pending

- Preview, filter, selection and customization journeys while signed in.
- Manual compatibility and accessibility review across template variants.
- External publication and its approval.
- More web unit tests; coverage is low.

### Not implemented or not complete

- 7 missing and 1 planned capability, and the unfinished parts of 3 more.

## Progress

**Current evidence-based progress: 65.0%** across five registered epics.

Scoring: VERIFIED COMPLETE = 1.00; IMPLEMENTED BUT NOT VERIFIED = 0.75; PARTIALLY COMPLETE = 0.50; NOT STARTED = 0; BLOCKED = 0. Each registered epic is equally weighted. Progress does not imply release approval.

Calculation: (3 × 0.50 + 1.00 + 0.75) / 5 = 65.0%. Earlier estimates are historical and not comparable to this evidence-based baseline.

## Component status

| Epic | State | Evidence / remaining acceptance |
|---|---|---|
| TPL-EPIC-01 — Template catalogue and taxonomy | PARTIALLY COMPLETE | Ecosystem registry and request-ID contract change merged; full catalogue/preview acceptance remains open. |
| TPL-EPIC-02 — Template package quality | VERIFIED COMPLETE | Current new-head CI passed dependency audit, typecheck, tests, build, certification, archive integrity and generated-project install/build/test. |
| TPL-EPIC-03 — Template preview and selection | PARTIALLY COMPLETE | No complete current evidence for all preview/filter/select journeys. |
| TPL-EPIC-04 — Customization and extensibility | PARTIALLY COMPLETE | Generated starter builds pass; cross-template customization and compatibility acceptance remain open. |
| TPL-EPIC-05 — Validation and publishing | IMPLEMENTED BUT NOT VERIFIED | CI and artifact upload pass; actual approved publication and rollback are not evidenced. |

## Previous-day activity — 13 December

- GitHub activity: 7 commits on new; 5 merged PRs (#46–#50).
- PR #50 merged from fix-ecosystem-registry-tracing into new at 17:02:14 IST. Merge commit: 53c9e8cdd748379a4578ef962035431f3644ced2. It adds CONFIGURATION/CLOUD registry entries and aligns the X-Request-ID rule.
- PRs #46–#49 also merged during the reporting window for baseline documentation and branch synchronization. PR #46 change-control run 49018612648 failed because owner-authorized-promotion was absent and the PR body was incomplete.
- No issues or PRs remain open in the current snapshot.

## CI evidence

- Current new-head CI run 49104301854 — PASS on 53c9e8cdd748379a4578ef962035431f3644ced2.
- Container build/static security job passed.
- Generated projects install/build/test job passed, including archive SHA-256 verification.
- Main validation job passed format, lint, typecheck, unit/integration tests, build, dependency audit, database migrations, bundle budget, smoke, template certification and E2E/accessibility.
- Organization gates run 49093302730 on the ecosystem integration branch passed.
- Reporting-window Actions query: 19 runs, 15 success, 3 failure and 1 cancelled. The failures were earlier governance/change-control checks; current new-head CI is green.

## Current-state snapshot

- Repository: public, unarchived; default branch main.
- Standard branches present: fix, test, new, dev, main.
- Branch heads at code-evidence snapshot before this documentation-only update: main 7f52f806c2617194ce219cf64734948dc1327004; dev 6b7e04d986b7b5eb7bc73ac384be60f5764d28f2; new 53c9e8cdd748379a4578ef962035431f3644ced2; fix and test both 26a3d072ffba37907e6e2b55711b6ca2a7edfd06.
- Open issues: 0. Open PRs: 0. GitHub releases: none.
- Current CI dependency audit passed; Dependabot/code-scanning alert dashboard: NOT VERIFIED.
- Jenkins execution: NOT VERIFIED; no connected Jenkins evidence.
- No deployment or external publication recorded.

## Highest-impact remaining work

1. Complete full catalogue, preview, filtering and selection acceptance.
2. Verify customization/branding boundaries and compatibility across all industry variants.
3. Perform manual accessibility, security and operational review beyond CI.
4. Approve and verify actual publication, artifact retention, rollback and support ownership.

Branch promotion remains owner-controlled and is not a blocker. Paid Nexus integration remains intentionally paused and is not a blocker. No promotion, merge, deployment, setting change or implementation change was performed by this monitoring update.


## Monitoring addendum — 2026-12-15

**Previous-day window:** 2026-12-14 00:00–23:59 Asia/Kolkata. PR #51 (`fix-vercel-config` → `new`) added `apps/web/vercel.json` in commit `a2e7a9020b96c9caadb80a4b941965598fc9e754` at 22:16 IST. Organization gates run 49339128767 passed. CI run 49339128592 failed only at the format step: Prettier reported `apps/web/vercel.json` needs formatting; dependency audit, database migration, container/static checks and generated-project install/build/test passed. Later performance, smoke, certification and E2E steps were skipped after validation stopped. New-head CI 49206030134 passed at 09:02 IST.

**Current-state snapshot (2026-12-15 08:17 IST):** PR #51 remains open. Current-day PR #52 (`fix-render-blueprint` → `new`, head `d1648562cf8f1f10b6dd49751976c2518a86c271`) is also open; CI 49382099492 and Organization gates 49382100490 passed. The 65.0% score and five epic states remain unchanged; neither PR is merged or deployed.

## Monitoring addendum — 2026-12-16

**Reporting window:** 2026-12-15 00:00–23:59 Asia/Kolkata. PR #52 was opened at 01:43 IST from `fix-render-blueprint`, commit `d1648562cf8f1f10b6dd49751976c2518a86c271`, adding the `main` branch and Singapore region to the Render blueprint. CI run 49382099492 and Organization gates run 49382100490 passed between 01:43 and 01:52 IST. No service was provisioned.

Four documentation-only commits advanced `new` to `95822dcdb9dfb7ea01e27c3825f6c9752aac71b6`; comparison confirms only the four authoritative Markdown tracking files changed. CI run 49450092910 passed at 08:20–08:27 IST, including dependency audit, migrations, format/lint/typecheck, unit/integration tests, build, performance budget, smoke test, template certification/archive integrity, generated-project install/build/test, container/static security checks and Playwright E2E/accessibility. No issue update or merge occurred. The 65.0% score and five epic states remain unchanged.

**Current-state snapshot (2026-12-16 08:50 IST):** PR #51 and PR #52 remain open; no issues are open. No GitHub release or external publication is recorded. Jenkins and production publication/rollback remain NOT VERIFIED.

## Documentation sync — 2026-12-19

**Code head:** `new` at `783f81d` (merge of PR #62). Times below are UTC.

- **Merged into `new` since the 2026-12-16 addendum:** PR #51 (Vercel config) and PR #52 (Render blueprint, Singapore, branch `main`) on 2026-12-16; PR #55 (Prettier fix for `apps/web/vercel.json`), PR #58 (Render start through `deploy/free-tier/render-start.sh`), PR #59 (`apps/web/vercel.json` proxies `/api` to `https://asaa-templates-api.onrender.com`) and PR #62 (OIDC issuer with a trailing slash accepted) on 2026-12-18. The earlier "PR #51 / PR #52 remain open" notes above are superseded.
- **Promotions (owner-controlled):** `new` → `dev` → `main` PRs #53/#54, #56/#57, #60/#61 and #63/#64 were merged on 2026-12-18.
- **CI on the current `new` head is red.** Run 50399021056 (push, `783f81d`): the validation job failed in `apps/api/test/deploy-render.test.ts` ("runs migrations before start"), which still expects `render.yaml`'s `dockerCommand` to contain `prisma migrate deploy`; PR #58 moved that command into `render-start.sh`. 469 tests passed, 1 failed, 1 skipped. The generated-projects and container jobs passed. Organization gates run 50399130484 (PR #63) failed at change control.
- **Hosted deployment:** deployment configs are merged and promoted, but `https://asaa-templates-api.onrender.com/api/health` and `/api/health/ready` returned HTTP 502 when checked on 2026-12-19. A working hosted deployment is NOT VERIFIED.
- GitHub releases: none.
- Repository documentation restored from code: `README.md`, `docs/TESTING.md` and `docs/OPERATIONS.md` (both referenced from code comments).

The 65.0% score and five epic states are unchanged by this sync. TPL-EPIC-02's VERIFIED COMPLETE rests on run 49104301854 (head `53c9e8c`); the current head does not reproduce a green validation job until the `deploy-render.test.ts` mismatch is fixed.


## Monitoring addendum — 2026-12-19 (reporting window 2026-12-18)

- Previous-day activity: PR #53 (`new → dev`) and PR #54 (`dev → main`) opened at 23:58 IST; no commit, merge, issue change or release occurred within 2026-12-18. CI #1031 / run 50360746702 failed Prettier on `apps/web/vercel.json`; CI #1032 / run 50360751332 passed on dev. Organization gates #52/#53 (runs 50360748200/50360751844) failed for missing owner authorization/body sections; CI/gate results completed around the midnight boundary.
- The formatting fix PR #55 merged to `new` on 2026-12-19 at 00:44:59 IST; CI #1033 / run 50361301209 and Organization gates #54 / run 50361302144 passed, resolving the prior `vercel.json` formatting finding.
- Current snapshot: `new` head `783f81d8`, `dev` head `4f116155`, `main` head `39be7a0d`. Current new-head CI #1049 / run 50399021056 and PR CI #1050 / run 50399129946 fail `apps/api/test/deploy-render.test.ts`: the test expects inline `prisma migrate deploy` in `render.yaml`, while the configured command invokes `render-start.sh` (which performs the migration). This is a confirmed test/implementation contract mismatch; review the script and update the test or command, then rerun. Organization gates #64/#65 (runs 50399130484/50399217876) failed for missing authorization/body sections; PRs #63/#64 merged at 03:41 IST with empty labels.
- Vercel production deployment `dpl_4VsWAuXtFWCvAZS4HVFA2RpfEkok` was CANCELED at 03:42 IST because the monorepo changes were classified as not affecting this project; the prior production deployment `dpl_8bN5hRnVrztSQNY73nY1U5RXJ1KL` remained READY on main SHA `0253c5a` at 03:40 IST. Latest preview `dpl_Dz9dzFQHCSP72JaFSvAN75V18q8W` was similarly canceled; prior dev preview `dpl_ARpgnV` was READY at 03:17 IST. No outage is confirmed.
- The Vercel web app rewrites `/api` to `asaa-templates-api.onrender.com`; the Render blueprint states it is not created until the owner connects it. API/runtime health remains NOT VERIFIED. Overall remains 65.0%; external publication remains NO-GO.
