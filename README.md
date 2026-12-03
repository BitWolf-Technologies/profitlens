# ProfitLens

## Public deployment — 3 December 2026

- Application: https://profitlens-web-bw.onrender.com
- API readiness: https://profitlens-api-bw.onrender.com/api/health
- Repository: https://github.com/BitWolf-Technologies/profitlens
- Atlas project: https://cloud.mongodb.com/v2/6b1147785ec89d95ce50146f#/clusters
- Render frontend and API are live on free Singapore services, backed by an Atlas M0 Singapore replica set.
- GitHub Actions passed on deployed application commit 7c2743c. Local release lint/type checks and all 36 unit/API tests passed.
- Four live Playwright desktop/mobile workflows passed. Additional live checks passed for HTTPS Secure/HttpOnly/SameSite cookies, anonymous access denial, CSRF, employee restrictions, visitor isolation and isolated reset.
- Initial API start raced Atlas allowlist provisioning; redeployment after allowlist activation resolved the connection failure. No recent API error-level logs were returned after successful deployment.

**Project profitability & operations intelligence.** A complete fictional service-business demonstration developed by **BIT-WOLF**, branded as ProfitLens for Northstar Studio.

Next.js App Router · React · TypeScript · Tailwind · shadcn-style Radix UI primitives · TanStack Query/Table · React Hook Form/Zod · Recharts · Express · Mongoose · MongoDB replica set. The mandatory MongoDB stack takes precedence over the conflicting PostgreSQL/Prisma line in the project brief. No mobile application, payment integration or queue infrastructure is introduced.

## Try locally in two commands

Use Node **22.13+** (Node 22 LTS recommended), npm, and an internet connection for the first dependency/MongoDB download. Works on Windows PowerShell, Linux and macOS.

```sh
npm ci --include=dev
npm run demo
```

Open **[http://127.0.0.1:3000](http://127.0.0.1:3000)** and choose **Try live demo**. The runner starts a real local MongoDB 7 replica set on port 27019, Express on 4000, and Next.js on 3000. Allow the MongoDB binary download on first launch. `.demo/` holds local database files and is ignored by Git. Stop the runner with Ctrl+C; it terminates its own child processes. Every launch generates a fresh local session secret, invalidating previous browser sessions; expired fictional workspaces are cleaned up.

To run the production frontend build against the same local replica set:

```sh
npm run build
npm run demo -- --production
```

This runner intentionally uses development cookie settings for **local HTTP**. The deployed API uses `NODE_ENV=production` and Secure cookies. The local runner is a development convenience, not a cloud database deployment.

## Existing MongoDB or Atlas development

1. `npm ci --include=dev`.
2. Copy `.env.example` to `.env`. Set a private `MONGODB_URI` and a random `SESSION_SECRET` of at least 32 characters. Never commit this file. The placeholder secret is rejected at startup.
3. The database must be a replica set (including a single-node local replica set) or Atlas. Standalone MongoDB is rejected because approvals/payments require transactions.
4. `npm run db:migrate` creates versioned indexes. `npm run db:seed` creates a fictional workspace and prints its ID, allowing credential sign-in. The public Try Live Demo route provisions its own private seed, so a manual seed is optional.
5. `npm run dev`, then open `http://127.0.0.1:3000`. The API loads root `.env`. Next's default API target is `http://127.0.0.1:4000`; to change it locally add `API_INTERNAL_URL` to `apps/web/.env.local` and restart Next.

Startup also runs idempotent migrations and expired-workspace cleanup. Cleanup can be run manually with `npm exec -w @profitlens/api -- tsx --env-file=../../.env src/db/commands.ts cleanup` from the appropriate workspace; using `npm run db:cleanup` from the root is the convenient equivalent.

## Demo roles and credentials

Each visitor receives a distinct eight-hour workspace. Select a role at entry or use the top-right user switcher to explore permissions within that same fictional workspace. No registration is required.

| Role            | Account                 | Capabilities                                                                                       |
| --------------- | ----------------------- | -------------------------------------------------------------------------------------------------- |
| Business owner  | `alex@northstar.demo`   | Company intelligence, operational writes, all approvals, demo reset, thresholds                    |
| Project manager | `maya@northstar.demo`   | Projects, tasks, milestones, resource allocation, time approval, financial investigation           |
| Employee        | `jordan@northstar.demo` | Assigned project/task metadata, own timesheets and expenses, own task updates                      |
| Finance manager | `sam@northstar.demo`    | Expense approvals, clients, invoices, simulated payments, financial/resource reporting, cost rates |

Public password: **`ProfitLens-Demo-2026!`**, overridable with `DEMO_PASSWORD`. These are intentionally public fictional credentials, never real business accounts. Credential sign-in also requires the workspace ID shown in Settings (or printed by the seed command). API role checks enforce permissions independently of navigation. Public role switching is intentional and is disabled outside demo mode.

## Guided business workflow

1. Start as Business owner and open **Overview**. Compare contracted, earned, invoiced and collected revenue.
2. Select **Investigate project** in the Atlas callout. Atlas Commerce Replatform has a $480,000 contract but high senior labour costs and low earned/forecast margin.
3. Inspect **Timesheets**: approved entries carry historical hourly-rate and cost snapshots. Compare **Overview** estimated and actual costs; inspect **Tasks & milestones** estimated versus approved hours.
4. Open **Expenses → Add expense**. Enter a fictional supplier and $123.45; generate a fictional receipt. The pending expense does not change recognized profit.
5. Find your expense using search and choose **Approve** (Owner or Finance role). Confirmation recognizes $123.45 in costs; the project gross profit falls by exactly $123.45. Revisit Overview to see the live margin.
6. Choose **Export report** to download a project CSV derived from the current stored values.
7. Switch to Employee, log time against an assigned task, then switch to Project manager to approve it.
8. Switch to Finance, create a sample invoice, issue it, record a simulated payment, and observe balance/cash updates. No email or payment request is sent.
9. Explore analytics by client/project type, resource utilization, transparent alerts and audit history. Set date filters and warning thresholds. Owner **Settings → Reset my demo data** restores only your workspace.

## Implemented modules

- **Executive overview:** twelve financial/operational measures, monthly recognition/cost/cash chart, low-margin project table and actionable warnings. All figures are calculated from stored data.
- **Projects:** searchable/sortable/paginated portfolio, create/edit project and cost budget, certified revenue completion and recognition date, deadlines, tasks/status, milestones and employee allocations.
- **Resources:** working capacity, billable/non-billable hours, active allocation, utilization, effective-dated internal rates; approved costs remain immutable.
- **Timesheets:** own-task daily submission, validation, approve/reject with reason, historical rate recognition, estimated versus actual task effort.
- **Expenses:** category/vendor, generated fictional receipt, approval/rejection, pending-cost exclusion and immediate profitability recalculation.
- **Clients and invoices:** profiles/editing, client balances, invoice items, draft/issued/paid lifecycle, simulated payment history and transaction-safe outstanding balances. API accepts multiple invoice items; the streamlined creation form captures one line item per invoice.
- **Analytics:** client/type profitability, labour distribution, budget consumption, expense and cash trends, portfolio CSV and project performance CSV.
- **Warnings:** configurable budget/margin, overdue tasks/projects/invoices, allocation overload, missing prior-weekday time, pending expenses, with explanatory data.
- **Experience:** light/dark themes, responsive layouts, keyboard-accessible Radix dialogs, validated forms, skeleton/loading/empty/error states, confirmation dialogs and toast notifications.
- **Security:** opaque server-side sessions, HMAC-hashed session tokens, bcrypt passwords, CSRF/origin validation, Helmet, CORS, rate limits, scoped references, unique/compound indexes, atomic updates, multi-document transactions and audit logging.

## Commands and verification

| Command                | Purpose                                                                                |
| ---------------------- | -------------------------------------------------------------------------------------- |
| `npm run dev`          | Next and API using configured persistent database                                      |
| `npm run demo`         | One-command local replica-set demonstration                                            |
| `npm run db:migrate`   | Versioned MongoDB indexes                                                              |
| `npm run db:seed`      | Realistic isolated fictional workspace                                                 |
| `npm run db:cleanup`   | Delete expired fictional workspaces and their records                                  |
| `npm test`             | Financial unit tests + Supertest integration tests against a real isolated replica set |
| `npm run lint`         | ESLint, warnings treated as errors                                                     |
| `npm run typecheck`    | Both application TypeScript checks                                                     |
| `npm run build`        | Independent API and production Next builds                                             |
| `npm run test:e2e`     | Desktop and mobile Chromium business workflows; requires running demo                  |
| `npm run format`       | Format maintained source/documentation                                                 |
| `npm audit --omit=dev` | Production dependency vulnerability audit                                              |

For browser tests, run `npx playwright install chromium` once, start `npm run demo -- --production` after building, then run `npm run test:e2e` in a second terminal. Test screenshots are written to ignored `.demo/`; failures retain traces in ignored `test-results/`. No production credentials are used by tests. The included GitHub Actions workflow installs Chromium and runs the quality gates against disposable local data.

See [docs/QA_REPORT.md](docs/QA_REPORT.md) for recorded verification and its limits. Local passing checks do not establish that a remote deployment works.

## Data and architecture

Each workspace seeds **15 clients, 25 employees, 30 projects, 300 tasks, 2,000 timesheets, 300 expenses and 100 invoices**, plus milestones, budgets, memberships, invoice items, simulated payments, historical cost rates and audit records. Dates are relative to the current UTC date so the scenario remains useful. Includes profitable, delayed, loss-making and high-value/low-margin engagements.

```text
apps/api/src/
  models/        Mongoose schemas and indexes
  validators/    Strict request schemas
  middleware/    Session authentication, CSRF and roles
  services/      Transactional operations, finance and aggregation
  controllers/   Request/response orchestration
  routes/        Explicit REST method/role policy
  db/            Connection, versioned migration, seed and cleanup
  utils/         Domain error handling
apps/web/src/
  app/           Next App Router shell and global styles
  components/    Workspace, insights, record workflows
  components/ui/ Reusable shadcn-style Button and Radix Dialog
  lib/           Same-origin API client and formatting
scripts/         Local replica-set runner
tests/           Financial, API/database and Playwright tests
docs/            Financial, API, security, deployment and QA guides
```

TanStack Query owns remote state. Role switches clear cached data before loading the new role. No Zustand store is needed. Express is the only database boundary; frontend clients never connect to MongoDB. Financial logic, request validation and database persistence are separated. See [PROJECT_PLAN.md](PROJECT_PLAN.md), [docs/API.md](docs/API.md) and [docs/FINANCIAL_METHOD.md](docs/FINANCIAL_METHOD.md).

## Deployment and operational scope

The published deployment uses **Render** for both `apps/web` and the Express API, and **MongoDB Atlas** for the database. Vercel remains an optional frontend alternative. [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) covers environment wiring, CI, network access, release checks, backup and recovery. The public deployment was verified on 3 December 2026.

Known limits: current completion certificate rather than an historical revenue ledger; no tax/FX/leave/refunds; conservative budget-floor forecasting; one API instance for in-process rate limits; best-effort concurrent workspace capacity; generated receipts and simulated payments; no file uploads or external email/SMS/payment connections. CSV reporting is implemented, PDF reports are not part of this build. Public fictional records expire; this is an isolated portfolio demonstration, not an ERP with a real-company onboarding/admin flow.
