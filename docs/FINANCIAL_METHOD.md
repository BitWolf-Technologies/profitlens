# ProfitLens financial model

This is project intelligence for a fictional USD service business, not a general ledger or an accounting compliance product. Values come from scoped MongoDB collections, never hardcoded dashboard totals.

## Stored units and rounding

Money is non-negative integer USD cents on operational records. Derived profit and variances may be negative. Work is recorded in integer minutes; completion is integer basis points (0–10,000). Per-entry labour cost and per-project earned revenue round half-up to the nearest cent. Financial series and summary totals use the same rounding. Percentages are unrounded until display.

## Revenue, recognition and profitability

| Measure              | Definition                                                  | Date filter                                  |
| -------------------- | ----------------------------------------------------------- | -------------------------------------------- |
| Contracted value     | Full signed project amount                                  | Lifetime                                     |
| Earned revenue       | round(contracted cents × certified completion bps / 10,000) | Current certificate recognition date         |
| Invoiced             | Totals of issued and paid invoices; drafts excluded         | Invoice issue date                           |
| Cash collected       | Sum of simulated Payment amounts                            | Payment date                                 |
| Direct labour        | Sum of approved Timesheet cost snapshots                    | Work date                                    |
| Direct expense       | Sum of approved Expense amounts                             | Expense date                                 |
| Gross project profit | Earned revenue − direct labour − direct expense             | Recognition/work/expense dates independently |
| Earned margin        | Gross project profit / earned revenue × 100                 | Undefined when earned revenue is zero        |

Certified completion is an explicit manager/owner input, independent of task status, billable time, invoices and payments. Updating it replaces the **current** certificate; this demonstration does not retain a historical revenue-recognition journal. Audit logs record that an update occurred. A period before the certificate may therefore show costs and zero revenue. No time-based percentage-of-completion accounting is implied.

Approved time uses the latest CostRate with effectiveFrom ≤ work date, including billable and non-billable direct project time. Approval snapshots hourlyCostCents and costCents, atomically with its audit event. Later cost rate changes do not rewrite approved records. Missing rate coverage rejects approval without partial writes. Decisions are final; rejected entries can be re-entered. Daily non-rejected time cannot exceed 1,440 minutes per employee. An employee document write serializes concurrent daily submissions.

## Budget, forecast and capacity

Budget use = lifetime approved cost / (labour budget + expense budget). Zero budget is displayed as 0% rather than infinity; actual dollar costs remain visible. Managers should provide a budget before using this percentage.

Forecast completion cost = max(lifetime actual labour, labour budget) + max(lifetime actual expense, expense budget). Forecast gross profit = contracted value − forecast completion cost. Forecast margin = forecast gross profit / contracted value. This conservative budget floor cannot predict remaining hours, scope changes or future expenses. Pending items are not recognized or forecast commitments.

Utilization = approved work minutes / (weekly capacity / 5 × weekdays in period). Billable minutes display separately. The unfiltered utilization view defaults to the last 30 UTC calendar days; an explicit start date runs through selected end or today. With only an end date, capacity starts on the earliest qualifying approved work date. Weekends carry no capacity; holidays, leave and historical capacity changes are not modelled. Allocation sums memberships for active projects, and may exceed 100% to expose overload.

## Date scope and warnings

Ranges are inclusive UTC calendar days. Contracted value, active/overdue counts, budget use and forecast always remain lifetime; project detail is explicitly lifetime. Overview/analytics recognized flows respect selected dates. Project CSV reports accept optional `from` and `to`; the project detail export applies no restriction. Cash/invoiced ratio in a period can exceed 100% because collections may concern earlier invoices. This is a flow ratio, not an aging metric.

Tasks, invoices and projects are overdue when their deadline is **before today's UTC calendar date**. Budget and margin warnings use owner-configured thresholds. Overallocated people exceed 100% of active memberships. Pending expense warnings explain unrecognized totals. A delayed timesheet means an active allocated employee has no entry on the previous weekday (regardless of approval); holidays are not considered. Every alert exposes its cause and links to the relevant module.

## Invoice consistency

Invoice total is computed from integer quantities × integer unit prices and separate InvoiceItem records in one transaction. Only drafts can be issued. Payments require an issued invoice, a positive amount not greater than balance, a non-future date no earlier than issue, and a unique reference within that invoice. An atomic balance predicate prevents concurrent overpayment; duplicate references roll back the balance update. Fully collected invoices become paid. No taxes, FX, refunds, credit notes or external settlement are modelled.
