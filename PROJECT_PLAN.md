# ProfitLens implementation roadmap

## Architecture established before implementation

Next.js App Router / React / TypeScript / Tailwind / shadcn-compatible Radix components → same-origin `/api` proxy → Express 5 modular REST API → Mongoose / MongoDB replica set (Atlas in deployment). TanStack Query owns server state; React Hook Form + Zod own forms; Recharts visualizes stored financial aggregates. No mobile app or queue is needed.

## Data model and relationships

Every business record has an indexed `workspaceId` reference; every authenticated operation scopes all reads and writes to this ID. Workspace owns fictional users and an expiring session. User → Employee; Client → Project → ProjectMember, Task, Milestone, Budget, Timesheet, Expense, Invoice → InvoiceItem, Payment. Employee → effective-dated CostRate. Expense → ExpenseCategory. AuditLog captures mutations. Money is integer USD cents; time integer minutes. Unique workspace/email, workspace/project-code, workspace/invoice-number and workspace/employee/effective-date indexes. Approval and payment operations use transactions with audit records. Index migration is versioned.

## Folder structure

`apps/api/src/{models,middleware,validators,services,controllers,routes,db,utils}`; `apps/web/src/{app,components/ui,components,lib}`; `scripts`; `tests`; `.github/workflows`; `docs`.

## Roles and permissions

- Owner: company financial analytics, all operational records, approvals, workspace reset and demo role switch.
- Manager: projects, tasks, milestones, assignments, timesheet approvals, expense submissions and project reports; no finance approvals/payment writes or employee cost administration.
- Employee: assigned project/task metadata; own time/expense submissions and own histories, no financial rates or company aggregates.
- Finance: analytics, clients, invoices, payments, expense approvals, employee costs; project and time read access.
  Public role switching stays inside the visitor's fictional workspace. No production administration or real external services.

## Navigation

Login / Try live demo; Overview; Projects and project detail (costs, tasks, milestones, team, time, expenses); Resources; Timesheets; Expenses; Clients; Invoices; Analytics; Alerts; Audit trail; Settings and financial methodology. Responsive sidebar, theme switch, filters, export and accessible dialogs.

## REST surface

`POST /auth/demo`, `/auth/login`, `/auth/logout`, `/auth/role`, `GET /auth/me`; `GET /dashboard`, `/analytics`, `/alerts`, `/lookups`; paginated `GET/POST /projects`, `GET/PATCH /projects/:id`, project report; `GET/POST/PATCH /tasks`, `/milestones`, `/members`, `/employees`, `/clients`; `POST /employees/:id/rates`; `GET/POST /timesheets`, `PATCH /timesheets/:id/decision`; corresponding expenses endpoints; `GET/POST /invoices`, invoice issue and payment endpoints; `GET /audit`; `GET/PATCH /settings`; `POST /demo/reset`; health/readiness.

## Milestones

1. [x] Resolve mandatory stack, establish architecture, relationships, roles, routes and folders.
2. [x] Database, versioned indexes, deterministic meaningful seed data.
3. [x] Session authentication, authorization, validation, isolation and transaction-safe services.
4. [x] Financial aggregation, recognition, utilization, alerts and report exports.
5. [x] Premium responsive frontend and complete management workflows.
6. [x] Unit, database/API integration and browser workflow verification; lint, types, builds.
7. [x] README, walkthrough, financial assumptions, backup and deployment configuration.

## Financial contract

Earned revenue is contracted cents × explicit certified completion percentage (integer basis points), recognized at `recognitionDate`. Costs recognize only approved time/expenses within the selected date range. Time approval snapshots the effective historical hourly rate for the work date, with per-entry cent rounding. Forecast completion cost = max(budget labour, actual labour) + max(budget expense, actual expense). Cash comes only from simulated payment records. Actual invoice item totals and applied payments drive outstanding balances. See `docs/FINANCIAL_METHOD.md` for exact definitions and period limitations.
