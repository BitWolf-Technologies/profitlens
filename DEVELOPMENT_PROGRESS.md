# Development progress

## Browser favicon — 4 December 2026

- Added a scalable ProfitLens focus-mark tab icon in the established lime and forest palette, using Next.js App Router icon metadata conventions.

## Public deployment — 3 December 2026

- Application: https://profitlens-web-bw.onrender.com
- API readiness: https://profitlens-api-bw.onrender.com/api/health
- Repository: https://github.com/BitWolf-Technologies/profitlens
- Atlas project: https://cloud.mongodb.com/v2/6b1147785ec89d95ce50146f#/clusters
- Render frontend and API are live on free Singapore services, backed by an Atlas M0 Singapore replica set.
- GitHub Actions passed on deployed application commit 7c2743c. Local release lint/type checks and all 36 unit/API tests passed.
- Four live Playwright desktop/mobile workflows passed. Additional live checks passed for HTTPS Secure/HttpOnly/SameSite cookies, anonymous access denial, CSRF, employee restrictions, visitor isolation and isolated reset.
- Initial API start raced Atlas allowlist provisioning; redeployment after allowlist activation resolved the connection failure. No recent API error-level logs were returned after successful deployment.

## Extension hydration warning — 1 December 2026

- Added documented body-level hydration-warning suppression for attributes injected by browser extensions before React starts. Descendant hydration diagnostics remain active.
- Browser verification injected the reported Grammarly attributes before hydration: no warning and interactive role selection passed. A separate injected child attribute still produced a hydration warning, confirming suppression stays scoped.
- Web type checking and lint passed. Refresh the running preview to clear any previously displayed development warning.

## Role-switch dialog fix — 1 December 2026

- Restored positioning utilities accidentally altered by the palette replacement, and limited that replacement to whole colour-token names.
- Shared dialogs now centre within the viewport, retain screen-edge spacing, and scroll their content independently of the title and close button.
- Browser checks passed at 1280×800, 753×458, 390×650 and 844×390. Short viewports scroll; all dialogs remain centred and fully within the viewport. Sign-out remains reachable, Escape dismisses correctly, and switching to Finance succeeds without browser errors.
- Web type checking and lint passed. The running live preview reflects the fix.

## Colour update — 1 December 2026

- Applied Forest Green `#15803D` primary actions, Deep Forest `#14532D` navigation/cards, Lime Green `#84CC16` accents, Soft Lime White `#F7FEE7` backgrounds and Dark Olive `#1A2E05` text.
- Updated shared controls, tables, charts, login and the matching forest dark theme.
- Web type checking, lint and production build passed. Browser checks confirmed the exact light-mode colours, dark/mobile rendering, no page exceptions and no mobile overflow.
- Screenshots: ignored `.demo/forest-login.png`, `forest-overview.png`, `forest-dark.png` and `forest-mobile.png`. Temporary preview used separate ports and a disposable database.

## Completed

- Requirements reviewed; MongoDB overrides the conflicting PostgreSQL/Prisma request.
- Architecture, permissions, relationships, API surface and milestones recorded in PROJECT_PLAN.md.
- Independent web and API npm workspaces implemented with Next.js, Express, TypeScript and Mongoose.
- All required collections, constraints, scoped references, indexes, migration and seed commands.
- Secure server sessions, bcrypt, role checks, CSRF, validation, isolation and rate limits.
- Stored-data financial dashboard, historical labour costs, approved expenses, certified earned revenue, budgets, forecasts, utilization, analytics and warnings.
- Project/task/milestone/team workflows, employee capacity/rates, clients/balances, invoices/items and transaction-safe simulated payments.
- Responsive light/dark interface, accessible forms/dialogs, loading/error/empty states, search/filter/sort/pagination, confirmations and toasts.
- Isolated expiring visitor workspaces, role switcher and safe owner reset; complete realistic seed dataset.
- CSV exports, README, financial/API/security/backup/deployment guides and automated CI configuration.

## Under development

- None for the implemented portfolio scope.

## Remaining

- No remaining publication work for this release. Ongoing maintenance: monitor free-tier capacity and expiry cleanup.

## Discovered issues

- Empty workspace; no existing application or Git repository.
- Sandbox process helper became unavailable; final commands completed through approved execution.

## Resolved issues

- Technology conflict resolved in favour of mandatory MongoDB/Mongoose stack.
- Type/lint errors, runner port/build ordering and role middleware composition corrected.
- Half-cent rounding, due-today cutoffs, historical capacity and CSV edge cases regression tested.
- Sidebar clipping and incomplete animated chart captures corrected and visually verified.

## Testing results

- 36 unit/formatting/database/API tests passed; real isolated MongoDB replica set.
- Four production-build desktop/mobile Chromium stories passed: expense recognition, exports, invoice collection, time approval, role restrictions, navigation and themes.
- Lint, API/web type checks and both production builds passed.
- Production dependency audit: zero known vulnerabilities.
- Render Blueprint passed the current official JSON schema.
- Evidence and untested surfaces recorded in docs/QA_REPORT.md.

## Known limitations

- All businesses, receipts and payments are fictional. No external messages or payment requests.
- Current completion certificate, not a historical recognition ledger; conservative budget-floor forecast; no tax/FX/refund/leave model.
- Invoice creation form captures one item; API supports multiple.
- Single-process rate limits and best-effort concurrent workspace cap.
- Chromium desktop/mobile, hosted CI and live smoke checks passed; load and penetration tests were not performed.

## Deployment status

- Public frontend/API deployed to Render; database deployed to Atlas; source pushed to GitHub. See public deployment section above.
