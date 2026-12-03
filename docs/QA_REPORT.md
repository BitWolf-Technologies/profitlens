# Verification report

## Public deployment — 3 December 2026

- Application: https://profitlens-web-bw.onrender.com
- API readiness: https://profitlens-api-bw.onrender.com/api/health
- Repository: https://github.com/BitWolf-Technologies/profitlens
- Atlas project: https://cloud.mongodb.com/v2/6b1147785ec89d95ce50146f#/clusters
- Render frontend and API are live on free Singapore services, backed by an Atlas M0 Singapore replica set.
- GitHub Actions passed on deployed application commit 7c2743c. Local release lint/type checks and all 36 unit/API tests passed.
- Four live Playwright desktop/mobile workflows passed. Additional live checks passed for HTTPS Secure/HttpOnly/SameSite cookies, anonymous access denial, CSRF, employee restrictions, visitor isolation and isolated reset.
- Initial API start raced Atlas allowlist provisioning; redeployment after allowlist activation resolved the connection failure. No recent API error-level logs were returned after successful deployment.

Verified locally on **30 November 2026** with Node 26.13.0, npm 11.20.0, MongoDB 7.0.24 replica sets, Next.js 16.4.6 / React 19.3.1, Mongoose 8.24.11, Vitest 4.1.12 and Playwright Chromium. CI targets Node 22; hosted CI has not been observed in this local session.

## Automated checks

| Check                                     | Observed result                                                                             |
| ----------------------------------------- | ------------------------------------------------------------------------------------------- |
| `npm run lint`                            | Passed, zero errors/warnings                                                                |
| `npm run typecheck`                       | Passed for API and web                                                                      |
| `npm test`                                | **36 passed**, 3 files, real isolated transactional MongoDB replica set                     |
| `npm run build`                           | API TypeScript and production Next build passed                                             |
| `npm run test:e2e`                        | **4 passed**, desktop and mobile Chromium, production Next build with local Express/MongoDB |
| `npm audit --omit=dev --audit-level=high` | **0 known production dependency vulnerabilities**                                           |
| `npm run validate:deployment`             | Render Blueprint passed current official JSON schema; no infrastructure changed             |

## Financial, integrity and access evidence

- Pending expense does not affect recognized profit. Approval subtracts exactly the stored amount; repeated approval returns 409 and audit is written once.
- Historical rates are snapshotted on approval and preserved after rate changes. Missing coverage rejects approval without partial writes.
- Rejections require reasons. Future work, another employee's task, excess daily hours, negative money, malformed dates and invalid IDs are rejected.
- Earned revenue reconciles to stored contract and completion values. Trend rounding agrees with summary rounding for half cents. Zero-revenue periods have undefined earned margin.
- Inclusive date filters, independent flow dates, lifetime forecast, end-only historical capacity, UTC due-today semantics and client balances are tested.
- Invoice items determine totals. Concurrent payments cannot exceed balance; duplicate references roll back balance changes. Draft payments fail; full collection changes status to paid.
- Session, password, role, CSRF, origin, scoped references and cross-workspace reads/writes are tested. Employee responses redact financial cost snapshots.
- Required seed counts, unique indexes, search escaping, sorting, pagination, operational CRUD, warnings, exports and reset isolation are tested.
- CSV tests preserve negative numeric profits and neutralize formulas in user-entered strings.

## Browser stories

Each passed on desktop and an iPhone-sized Chromium viewport:

1. Try live demo → dashboard → Atlas investigation → historical time → add fictional expense → search → approve → **profit falls exactly $123.45** → download CSV → view receipt → inspect tasks → visit every module → dark mode → employee role → financial view denied.
2. Create a $250 invoice → issue → record simulated payment → paid status → employee role → log 37 minutes → manager role → search and approve → cost snapshot visible.

The main story checks uncaught browser exceptions and page overflow. Screenshots in ignored `.demo/` were visually reviewed. Sidebar clipping and incomplete animated chart captures were corrected. Closed mobile navigation is removed from keyboard focus; open navigation supports Escape/focus looping. Dialogs use Radix focus management.

## Limits and deployment status

No cloud deployment, remote HTTPS cookie/proxy check, backup restore, load or penetration test was performed. Chromium was tested; Safari, Firefox, physical devices and a full assistive-technology audit were not. Render validation checks schema structure, not account permissions or availability. GitHub Actions is configured but not remotely executed. Flutter does not apply to this web-only scope.

Financial limits: current completion certificate rather than an historical recognition ledger; conservative forecast; no tax/FX/refund/leave accounting. Creation UI has one invoice line; API supports multiple. Receipts/payments are fictional. Rate limits are single-process; workspace quota is best-effort under concurrency. Exact details are documented in the financial/security/deployment guides.
