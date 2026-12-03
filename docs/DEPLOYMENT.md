# ProfitLens deployment: Render + MongoDB Atlas

## Public deployment — 3 December 2026

- Application: https://profitlens-web-bw.onrender.com
- API readiness: https://profitlens-api-bw.onrender.com/api/health
- Repository: https://github.com/BitWolf-Technologies/profitlens
- Atlas project: https://cloud.mongodb.com/v2/6b1147785ec89d95ce50146f#/clusters
- Render frontend and API are live on free Singapore services, backed by an Atlas M0 Singapore replica set.
- GitHub Actions passed on deployed application commit 7c2743c. Local release lint/type checks and all 36 unit/API tests passed.
- Four live Playwright desktop/mobile workflows passed. Additional live checks passed for HTTPS Secure/HttpOnly/SameSite cookies, anonymous access denial, CSRF, employee restrictions, visitor isolation and isolated reset.
- Initial API start raced Atlas allowlist provisioning; redeployment after allowlist activation resolved the connection failure. No recent API error-level logs were returned after successful deployment.

## Reproducible configuration

The user requested both application services on Render, overriding the original Vercel frontend target. Root render.yaml records the two-service topology. Services were created directly through the Render connector; this file is a reproducible template, not a connected Blueprint managing existing resources. Do not apply it blindly to an existing workspace.

Both services build from the repository root and main branch using Node 22.22.0.

| Service           | Build                                                    | Start                                        |
| ----------------- | -------------------------------------------------------- | -------------------------------------------- |
| profitlens-api-bw | npm ci --include=dev && npm run build -w @profitlens/api | npm start -w @profitlens/api                 |
| profitlens-web-bw | npm ci --include=dev && npm run build -w @profitlens/web | npm start -w @profitlens/web -- --port $PORT |

API environment: NODE_ENV=production, private MONGODB_URI, private SESSION_SECRET, WEB_ORIGIN=https://profitlens-web-bw.onrender.com, DEMO_ENABLED=true. Frontend environment: NODE_ENV=production and API_INTERNAL_URL=https://profitlens-api-bw.onrender.com. No database secret belongs on the frontend. The API URI uses a database-scoped readWrite user restricted to the ProfitLens cluster. Atlas allows Render Singapore outbound ranges 74.220.60.0/24 and 74.220.52.0/24. Verify current provider ranges before future migrations.

Next proxies same-origin /api requests to Express; HTTPS cookies remain first-party. Configure exact canonical WEB_ORIGIN before deploying a different frontend hostname. API startup requires a transaction-capable replica set and runs migration 001 plus expired workspace cleanup before opening its port. Each visitor receives a full isolated seed with eight-hour expiry.

The created services use automatic deployment on commits and default TCP platform readiness checks; /api/health additionally verifies MongoDB readiness and is tested publicly. Protect main with the included GitHub CI workflow. The manifest uses these same deployment settings. To require CI completion at the hosting layer, change auto-deploy to checksPass after confirming Git integration.

## Verification

See LIVE_VERIFICATION.json for additional public security/isolation checks and QA_REPORT.md for initial local test coverage. Live Playwright tests run with PLAYWRIGHT_BASE_URL=https://profitlens-web-bw.onrender.com; npm run test:e2e -- --timeout=180000. The deployed source commit is 7c2743c; later documentation-only commits use [skip render].

## Operational limits and recovery

Free Render services can sleep and require a cold start. Atlas M0 and free services have limited shared capacity. No paid resources, dedicated egress IPs, load test or penetration test were introduced. Rate limits remain process-local; run a single API instance. Demo workspace capacity is best-effort under concurrent provisioning.

All stored businesses, receipts and payments are fictional; no external notifications or payment providers are called. Owner reset and hourly expiration cleanup intentionally remove disposable demo data. Public seed reconstruction is the recovery method for these workspaces.

Atlas M0 does not provide this project with a configured managed backup/PITR policy. For retained business data, select an appropriate backed-up tier and test restoration to a separate staging cluster. Manual mongodump/mongorestore requires a privately configured database credential and a permitted maintenance IP. Keep backup archives outside Git; never expose credentials in command output or CI artifacts. Apply migrations, reconcile invoice/payment and approved-cost totals, and rerun acceptance tests after restore before changing the live connection. No live backup restoration was performed.
