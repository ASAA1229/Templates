# Pending Work Register — Templates — Reusable Website and Application Template Platform

**Review date:** 2026-12-14  
**Reporting window:** 2026-12-13 Asia/Kolkata  
**Evidence head:** new / 53c9e8cdd748379a4578ef962035431f3644ced2

**Rows updated 2026-12-29:** TPL-PW-06, TPL-PW-08, TPL-PW-09. **Row updated 2026-12-30:** TPL-PW-02. Other rows keep their 2026-12-14 to 2026-12-20 evidence.

| ID | Priority | Area | Pending work | State | Evidence / acceptance required |
|---|---|---|---|---|---|
| TPL-PW-01 | High | Catalogue | Reconcile every industry/type package with catalogue metadata and UI discovery. | PARTIALLY COMPLETE | PR #50 registry integration merged; complete category coverage and discovery UAT open. |
| TPL-PW-02 | High | Preview / selection | Verify preview, filtering, selection, empty/error and version-selection journeys. | PARTIALLY COMPLETE | Generated project tests pass; complete user journey coverage not evidenced. Branch `fix-ui-polish` (not released) adds template search and category filter in the new-project wizard, a start page preview, clear-filter and empty-result guidance, with unit and E2E tests; owner acceptance remains open. |
| TPL-PW-03 | High | Customization | Verify branding, content customization, extension points and compatibility across variants. | PARTIALLY COMPLETE | Generated starters build/test; manual cross-variant acceptance remains. |
| TPL-PW-04 | Medium | Package quality | Preserve archive, certification, dependency and generated-project evidence on subsequent package changes. | VERIFIED COMPLETE for current head | Run 49104301854 passed all package-quality jobs. |
| TPL-PW-05 | High | Publishing | Define and test approved publication, artifact retention, version promotion and rollback. | IMPLEMENTED BUT NOT VERIFIED | CI artifact uploaded; no external publication or release tag. |
| TPL-PW-06 | Medium | Security | Verify Dependabot/code-scanning alert dashboard independently of CI audit. | NOT VERIFIED | CI dependency audit passes and Dependabot shows no open alert. Code scanning is not set up for this repository. |
| TPL-PW-07 | High | Operations | Document support ownership, compatibility matrix and recovery of published packages. | NOT STARTED | No operational acceptance evidence. |
| TPL-PW-08 | High | Vercel/Render API integration | Verify the deployed web app's Render API target and health endpoint. | VERIFIED COMPLETE | Live web and API run `8b6db16b`; API and database health are ok and the sign-in page loads through the API (2026-12-29). The free service sleeps when idle and takes up to 85 seconds to wake. |
| TPL-PW-09 | High | CI / Render blueprint test | Reconcile the Render start-command test with `render-start.sh` and rerun CI. | VERIFIED COMPLETE | CI 52539253176 passes every job on `main` `8b6db16b`. |

## Change-control note

PR #46's Organization gates run 49018612648 failed because the new-to-dev promotion lacked owner-authorized-promotion and required PR-body sections. No branch promotion was performed by this monitor. Owner timing remains owner-controlled; Nexus remains paused and is not a blocker.


## Monitoring addendum — 2026-12-15

- **High — PR #51 formatting:** Format `apps/web/vercel.json` with the repository formatter and rerun CI. Run 49339128592 failed at Prettier; dependency audit, migration, container/static checks and generated-project install/build/test passed, while later validation/performance/smoke/certification/E2E steps were skipped.
- **High — current PR #52:** Render blueprint PR #52 remains open on `fix-render-blueprint` at `d1648562cf8f1f10b6dd49751976c2518a86c271`; CI 49382099492 and gates 49382100490 passed. Review configuration and verify the free-tier constraints; no resource has been provisioned by this monitor.
- Catalogue completeness, preview/filter/selection, cross-template customization, manual accessibility, external publication and rollback/support acceptance remain open.

## Monitoring addendum — 2026-12-16

- **PR #52 blueprint review:** `fix-render-blueprint` → `new`, commit `d1648562cf8f1f10b6dd49751976c2518a86c271`, created 2026-12-15 01:43 IST. CI 49382099492 and Organization gates 49382100490 passed. Review the free-tier branch/region configuration; no resource was provisioned.
- **PR #51 formatting:** remains open with its earlier Prettier failure on `apps/web/vercel.json` (run 49339128592, outside this reporting window); correct formatting and rerun its PR checks.
- Catalogue completeness, preview/filter/selection, cross-template customization, manual accessibility, external publication, artifact recovery and rollback/support acceptance remain open. The 2026-12-15 documentation-head CI 49450092910 passed dependency audit, certification, generated-project and E2E/accessibility checks but does not close those product acceptance items.

## Documentation sync — 2026-12-19

- **Closed:** PR #51 formatting (fixed by PR #55) and PR #52 review; both merged into `new` on 2026-12-16.
- **High — red CI on `new`:** run 50399021056 on `783f81d` fails `apps/api/test/deploy-render.test.ts` ("runs migrations before start"). The test still looks for `prisma migrate deploy` in `render.yaml`'s `dockerCommand`; PR #58 moved it into `deploy/free-tier/render-start.sh`. Align the test with the start script and rerun CI.
- **High — hosted API:** `https://asaa-templates-api.onrender.com/api/health` returned HTTP 502 on 2026-12-19. Check the Render service, `DATABASE_URL` and `WEB_ORIGIN`, then record a passing `/api/health/ready`.
- Catalogue completeness, preview/filter/selection, cross-template customization, manual accessibility, external publication, artifact recovery and rollback/support acceptance remain open.


## Monitoring addendum — 2026-12-19 (reporting window 2026-12-18)

- **TPL-PW-08 — Vercel/Render API integration (High, NOT VERIFIED):** production static deployment is READY, but `apps/web/vercel.json` rewrites `/api` to `asaa-templates-api.onrender.com`; `deploy/free-tier/render.yaml` states no service is created until the owner connects the repository. Verify the API health endpoint and deployment before treating the web app as end-to-end ready; do not provision it from this monitor.
- **TPL-PW-09 — Render blueprint test contract (High, FIX IN REVIEW on `fix-render-start-and-sso-admin`):** current new-head CI #1049 / run 50399021056 fails `apps/api/test/deploy-render.test.ts` because it expects inline migration command text while `render.yaml` invokes `render-start.sh`. Inspect the script, update the assertion or command consistently, then rerun CI. PR #55 resolved the separate `apps/web/vercel.json` Prettier failure (CI #1033 / run 50361301209 passed).

## Capability assessment — 2026-12-20

- Capability-level status now lives in [CAPABILITY-REGISTER.md](CAPABILITY-REGISTER.md) (48 capabilities, verified percentages, gaps and priorities).
- **TPL-PW-09 closed:** CI run 50503810639 on `new` head `ea281e9` passed every job after PR #69 aligned the Render start test.
- **TPL-PW-08 update:** `https://asaa-templates-api.onrender.com/api/health` and `/api/health/ready` returned HTTP 200 on 2026-12-20. An end-to-end journey against the hosted stack is still not recorded (TPL-PUB-09).
- **TPL-PW-05 progress (branch `fix-template-platform`):** release rollback (TPL-PUB-05), generated-project update rollback (TPL-PUB-06) and semantic-version compatibility rules for new releases (TPL-VER-04) are implemented with tests. External publication remains an owner decision (TPL-PUB-04).
