# ProfitLens REST API

Base path `/api`; browser calls the same-origin Next rewrite. JSON bodies, integer cents/minutes and ISO `YYYY-MM-DD` dates. IDs are MongoDB ObjectIds. All authenticated operations scope to the session's workspace; clients cannot supply workspaceId for business writes.

## Authentication and errors

`POST /auth/demo {role}` provisions an isolated seed and sets an HttpOnly `pl_session` cookie. Returns `{user, workspaceId, csrf, demo}`. Roles: owner, manager, employee, finance. `POST /auth/login {workspaceId,email,password}` signs into an existing unexpired fictional workspace. Both endpoints are rate limited; creation is also gated by DEMO_ENABLED.

`GET /auth/me` returns user/session context. Include returned `csrf` in `x-csrf-token` on **all authenticated mutations**. `POST /auth/logout {}` removes the server session. `POST /auth/role {role}` switches only to another fictional user in the same demo workspace. `POST /demo/reset {confirm:"RESET"}` is owner-only and returns a fresh owner session/workspace.

Errors are `{error:string, details?:[{field,message}]}`: 400 validation, 401 no/expired session, 403 role/CSRF/origin, 404 scoped record absent, 409 duplicate/immutable decision/balance conflict, 422 missing historical cost rate, 429 rate limit, 503 demo capacity/unready database. Unknown exceptions return no stack trace. Bodies are limited to 64 KiB.

## Reads

| Method/path                       | Roles                   | Result                                                                                        |
| --------------------------------- | ----------------------- | --------------------------------------------------------------------------------------------- |
| GET /health                       | Public                  | readiness, no sensitive database details                                                      |
| GET /lookups                      | All                     | Scoped project/task/employee/category choices, role-restricted metadata                       |
| GET /dashboard, /analytics        | Owner, Manager, Finance | Aggregated totals, projects, resources, client/type grouping, monthly trends                  |
| GET /alerts                       | Owner, Manager, Finance | Transparent rule causes and navigation                                                        |
| GET /projects                     | All                     | Financial rows for financial roles; assigned metadata for Employee                            |
| GET /projects/:id                 | All                     | Scoped detail, approved actual task time, milestones, memberships; no financials for Employee |
| GET /projects/:id/report          | Owner, Manager, Finance | CSV in USD cents, optional date filters                                                       |
| GET /employees                    | Owner, Manager, Finance | Capacity, allocation, time/utilization                                                        |
| GET /employees/:id/rates          | Owner, Finance          | Effective-dated costs                                                                         |
| GET /timesheets, /expenses        | All                     | Employee gets own entries; time costs/rates redacted                                          |
| GET /clients                      | Owner, Manager, Finance | Contact profiles                                                                              |
| GET /clients/:id/summary          | Owner, Manager, Finance | Lifetime projects, invoiced/paid/outstanding balances                                         |
| GET /invoices/:id                 | Owner, Finance          | Items and simulated payment history                                                           |
| GET /invoices                     | Owner, Manager, Finance | Invoice register; frontend finance navigation is Owner/Finance                                |
| GET /tasks, /milestones, /members | Owner, Manager, Finance | Scoped operational records                                                                    |
| GET /audit                        | Owner, Finance          | Append-only mutation history                                                                  |
| GET /settings                     | All                     | Workspace expiry, thresholds, fictional account emails                                        |

List parameters: `page` (1+), `limit` (1–100, default 10), `q` (≤150), `order` (`asc`/`desc`), whitelisted `sort`, optional `status`, optional `projectId` on record lists. Result `{items,total,page,pages}`. Project sorts: name, contractedCents, margin, budgetUsage, deadline. Resource sorts: name, utilization, allocation. Other lists: date, createdAt, amountCents, name, dueDate, number, minutes. Search is case-insensitive and regex-escaped. Time search targets note; expense search targets description/vendor; invoice search targets number.

`from` and `to` inclusive UTC dates filter supported financial flows/time/expense/invoice lists. Contracted values/forecast/operational counts remain lifetime. See financial method for resource capacity and current-certificate semantics. Dates used for filter parameters must be between 2000 and 2100.

## Writes

| Method/path                         | Roles                              | Payload / behavior                                                                                                                                          |
| ----------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST /projects; PATCH /projects/:id | Owner, Manager                     | name, code, clientId, managerId, type, status, startDate, deadline, contractedCents, completionBps, recognitionDate, labourCents, expenseCents, description |
| POST /clients; PATCH /clients/:id   | Owner, Finance                     | name, contact, email, industry                                                                                                                              |
| POST /employees                     | Owner, Finance                     | name, email, title, department, capacityMinutes, hourlyCents, effectiveFrom                                                                                 |
| PATCH /employees/:id                | Owner, Finance                     | capacityMinutes (weekly)                                                                                                                                    |
| POST /employees/:id/rates           | Owner, Finance                     | hourlyCents, effectiveFrom; unique date per employee                                                                                                        |
| POST /members                       | Owner, Manager                     | projectId, employeeId, allocationPercent (1–100); upserts allocation                                                                                        |
| POST /tasks                         | Owner, Manager                     | projectId, employeeId, title, estimatedMinutes, dueDate, optional status; requires membership                                                               |
| PATCH /tasks/:id                    | Owner, Manager, assigned Employee  | status: todo/in-progress/done                                                                                                                               |
| POST /milestones                    | Owner, Manager                     | projectId, title, dueDate, optional completed                                                                                                               |
| PATCH /milestones/:id               | Owner, Manager                     | completed boolean                                                                                                                                           |
| POST /timesheets                    | All, own assigned task             | projectId, taskId, date, minutes, billable, note                                                                                                            |
| PATCH /timesheets/:id/decision      | Owner, Manager                     | status approved/rejected, reason required for rejection                                                                                                     |
| POST /expenses                      | All; assigned project for Employee | projectId, categoryId, description, vendor, amountCents, date, receipt: fictional-receipt/none                                                              |
| PATCH /expenses/:id/decision        | Owner, Finance                     | status approved/rejected, reason required for rejection                                                                                                     |
| POST /invoices                      | Owner, Finance                     | projectId, number, issueDate, dueDate, items: [{description,quantity,unitCents}]                                                                            |
| POST /invoices/:id/issue            | Owner, Finance                     | {}; simulated issuance                                                                                                                                      |
| POST /invoices/:id/payments         | Owner, Finance                     | amountCents, date, reference; simulated only                                                                                                                |
| PATCH /settings                     | Owner                              | budgetThreshold 1–100, marginThreshold 0–100                                                                                                                |

Project types: Engineering, Design, Strategy, Retainer. Project states: active, on-hold, completed. Approved/rejected cost decisions cannot be edited. Invoice totals are computed from items, not client-supplied totals. Task status does not silently change revenue recognition. No destructive business delete endpoints or production administration are exposed.
