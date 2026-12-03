"use client";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import {
  Plus,
  ArrowUpRight,
  ArrowLeft,
  Check,
  Clock3,
  Pencil,
  FileText,
  Receipt,
  Info,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { money, percent, date, today, cn } from "@/lib/utils";
import { useApp } from "./profitlens";
import { Heading, Metric, usePeriod } from "./insights";
import {
  Badge,
  Loading,
  ErrorState,
  DataTable,
  FormDialog,
  Confirm,
  ReviewButtons,
  DownloadButton,
  type Field,
  Empty,
} from "./common";
import { Button } from "./ui/button";
import { Dialog } from "./ui/dialog";
type Kind =
  | "projects"
  | "resources"
  | "timesheets"
  | "expenses"
  | "clients"
  | "invoices"
  | "audit";
const titles: Record<Kind, [string, string]> = {
  projects: [
    "Project portfolio",
    "Keep delivery, budgets and project returns connected.",
  ],
  resources: [
    "People & capacity",
    "Balance allocation, working capacity and the cost of delivery.",
  ],
  timesheets: [
    "Time, accounted for",
    "Submit work and recognize labour at the correct historical rate.",
  ],
  expenses: [
    "Every cost has a context",
    "Record, review and recognize direct project expenses.",
  ],
  clients: [
    "Client relationships",
    "The people and businesses behind your project portfolio.",
  ],
  invoices: [
    "Billing & collection",
    "From draft invoice to simulated cash collection.",
  ],
  audit: [
    "A clear record of change",
    "An immutable application audit trail for workspace mutations.",
  ],
};
const options = (rows: any[] = [], key = "name") =>
  rows.map((x) => ({ value: x._id, label: x[key] }));
const select = (name: string, label: string, opts: any[]): Field => ({
  name,
  label,
  type: "select",
  options: opts,
});
const num = (
  name: string,
  label: string,
  min = 0,
  max = 1000000,
  step = 1,
): Field => ({ name, label, type: "number", min, max, step });
function projectFields(l: any): Field[] {
  return [
    { name: "name", label: "Project name" },
    {
      name: "code",
      label: "Project code",
      hint: "Uppercase letters, numbers and hyphens",
    },
    select("clientId", "Client", options(l.clients)),
    select("managerId", "Project manager", options(l.users)),
    select(
      "type",
      "Project type",
      ["Engineering", "Design", "Strategy", "Retainer"].map((x) => ({
        value: x,
        label: x,
      })),
    ),
    select(
      "status",
      "Status",
      ["active", "on-hold", "completed"].map((x) => ({ value: x, label: x })),
    ),
    { name: "startDate", label: "Start date", type: "date" },
    { name: "deadline", label: "Deadline", type: "date" },
    num("contractDollars", "Contracted value (USD)", 0, 1000000, 0.01),
    num("completionPercent", "Certified completion (%)", 0, 100, 0.01),
    {
      name: "recognitionDate",
      label: "Completion recognition date",
      type: "date",
      hint: "Current certificate replaces previous recognized completion.",
    },
    num("labourDollars", "Labour cost budget (USD)", 0, 1000000, 0.01),
    num("expenseDollars", "Expense cost budget (USD)", 0, 1000000, 0.01),
    {
      name: "description",
      label: "Project brief",
      type: "textarea",
      required: false,
    },
  ];
}
function projectPayload(data: any) {
  const {
    contractDollars,
    completionPercent,
    labourDollars,
    expenseDollars,
    ...rest
  } = data;
  return {
    ...rest,
    contractedCents: Math.round(contractDollars * 100),
    completionBps: Math.round(completionPercent * 100),
    labourCents: Math.round(labourDollars * 100),
    expenseCents: Math.round(expenseDollars * 100),
  };
}
function projectDefaults(p: any = {}) {
  return {
    ...p,
    startDate: p.startDate?.slice(0, 10) || today(),
    deadline: p.deadline?.slice(0, 10) || today(),
    recognitionDate: p.recognitionDate?.slice(0, 10) || today(),
    contractDollars: (p.contractedCents || 0) / 100,
    completionPercent: (p.completionBps || 0) / 100,
    labourDollars: (p.budgetLabourCents || 0) / 100,
    expenseDollars: (p.budgetExpenseCents || 0) / 100,
  };
}
export function RecordsPage({
  kind,
  projectId,
  embedded = false,
}: {
  kind: string;
  projectId?: string;
  embedded?: boolean;
}) {
  const k = kind as Kind;
  const { auth, lookups: l, write } = useApp(),
    period = usePeriod();
  const role = auth.user.role;
  const [page, setPage] = useState(1),
    [q, setQ] = useState(""),
    [sort, setSort] = useState(
      k === "projects" || k === "resources" ? "name" : "createdAt",
    ),
    [order, setOrder] = useState(
      k === "projects" || k === "resources" ? "asc" : "desc",
    ),
    [status, setStatus] = useState("");
  const [form, setForm] = useState(false),
    [selected, setSelected] = useState<any>(null),
    [review, setReview] = useState<any>(null),
    [receipt, setReceipt] = useState<any>(null),
    [edit, setEdit] = useState<any>(null);
  const params = new URLSearchParams(period);
  params.set("page", String(page));
  params.set("q", q);
  params.set("sort", sort);
  params.set("order", order);
  if (status) params.set("status", status);
  if (projectId) params.set("projectId", projectId);
  const endpoint = k === "resources" ? "employees" : k;
  const query = useQuery({
    queryKey: [k, params.toString()],
    queryFn: () => api(`/${endpoint}?${params}`),
  });
  const find = (records: any[], id: string, key = "name") =>
    records?.find((r) => r._id === id)?.[key] || "—";
  const pname = (id: string) => find(l.projects, id),
    ename = (id: string) => find(l.employees, id);
  const canReview =
    k === "timesheets"
      ? ["owner", "manager"].includes(role)
      : ["owner", "finance"].includes(role);
  const canCreate =
    k === "audit"
      ? false
      : k === "projects"
        ? ["owner", "manager"].includes(role)
        : k === "resources" || k === "clients" || k === "invoices"
          ? ["owner", "finance"].includes(role)
          : true;
  const cols: Record<Kind, ColumnDef<any, any>[]> = {
    projects: [
      {
        accessorKey: "name",
        header: "Project / client",
        cell: ({ row: { original: r } }) => (
          <div className="min-w-44">
            <Link
              href={`/projects/${r._id}`}
              className="font-semibold hover:text-brand"
            >
              {r.name}
            </Link>
            <p className="mt-1 text-[10px] text-[var(--subtle)]">
              {r.code} · {r.clientName || r.type}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "deadline",
        header: "Deadline",
        cell: ({ getValue }) => date(getValue()),
      },
      {
        id: "progress",
        header: "Completion",
        cell: ({ row: { original: r } }) => (
          <div className="min-w-20">
            <p className="mb-1.5 text-[10px]">{r.completionBps / 100}%</p>
            <div className="h-1 rounded bg-[var(--muted)]">
              <div
                className="h-1 rounded bg-forest-500"
                style={{ width: `${r.completionBps / 100}%` }}
              />
            </div>
          </div>
        ),
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => <Badge>{row.original.status}</Badge>,
      },
      ...(role !== "employee"
        ? [
            {
              accessorKey: "contractedCents",
              header: "Contracted",
              cell: ({ getValue }: any) => money(getValue(), true),
            },
            {
              accessorKey: "margin",
              header: "Earned margin",
              cell: ({ getValue }: any) => (
                <span
                  className={
                    getValue() < 15
                      ? "font-semibold text-amber-600"
                      : "font-semibold text-brand"
                  }
                >
                  {percent(getValue())}
                </span>
              ),
            },
            {
              accessorKey: "budgetUsage",
              header: "Budget used",
              cell: ({ getValue }: any) => percent(getValue()),
            },
          ]
        : []),
      {
        id: "open",
        header: "",
        cell: ({ row }) => (
          <Button asChild variant="ghost" size="icon">
            <Link
              href={`/projects/${row.original._id}`}
              aria-label={`Open ${row.original.name}`}
            >
              <ArrowUpRight size={15} />
            </Link>
          </Button>
        ),
      },
    ],
    resources: [
      {
        accessorKey: "name",
        header: "Team member",
        cell: ({ row: { original: r } }) => (
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-forest-500/10 text-[10px] font-semibold text-brand">
              {r.name
                .split(" ")
                .map((x: string) => x[0])
                .join("")}
            </div>
            <div>
              <p className="font-medium">{r.name}</p>
              <p className="mt-1 text-[10px] text-[var(--subtle)]">{r.title}</p>
            </div>
          </div>
        ),
      },
      {
        id: "department",
        header: "Department",
        accessorFn: (r) => r.department,
      },
      {
        id: "capacity",
        header: "Weekly capacity",
        cell: ({ row }) => `${row.original.capacityMinutes / 60}h`,
      },
      {
        accessorKey: "allocation",
        header: "Allocation",
        cell: ({ getValue }) => (
          <Badge tone={getValue() > 100 ? "amber" : "green"}>
            {percent(getValue())}
          </Badge>
        ),
      },
      {
        accessorKey: "utilization",
        header: "Utilization",
        cell: ({ getValue }) => percent(getValue()),
      },
      {
        id: "hours",
        header: "Approved / billable",
        cell: ({ row: { original: r } }) =>
          `${(r.minutes / 60).toFixed(1)}h / ${(r.billableMinutes / 60).toFixed(1)}h`,
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) =>
          ["owner", "finance"].includes(role) && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelected(row.original)}
            >
              Rates & capacity
            </Button>
          ),
      },
    ],
    timesheets: [
      {
        accessorKey: "date",
        header: "Work date",
        cell: ({ getValue }) => date(getValue()),
      },
      {
        id: "person",
        header: "Employee / project",
        cell: ({ row: { original: r } }) => (
          <div className="min-w-36">
            <p className="font-medium">{ename(r.employeeId)}</p>
            <Link
              href={`/projects/${r.projectId}`}
              className="mt-1 block text-[10px] text-[var(--subtle)] hover:text-brand"
            >
              {pname(r.projectId)}
            </Link>
            <p className="mt-1 text-[10px] text-[var(--subtle)]">
              {find(l.tasks, r.taskId, "title")}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "minutes",
        header: "Time",
        cell: ({ row: { original: r } }) => (
          <div>
            {(r.minutes / 60).toFixed(2)}h
            <p className="mt-1 text-[10px] text-[var(--subtle)]">
              {r.billable ? "Billable" : "Non-billable"}
            </p>
          </div>
        ),
      },
      ...(role !== "employee"
        ? [
            {
              id: "cost",
              header: "Recognized cost",
              cell: ({ row: { original: r } }: any) => (
                <div>
                  {r.status === "approved" ? money(r.costCents) : "—"}
                  {r.hourlyCostCents !== undefined && (
                    <p className="mt-1 text-[10px] text-[var(--subtle)]">
                      {money(r.hourlyCostCents)}/hr snapshot
                    </p>
                  )}
                </div>
              ),
            },
          ]
        : []),
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => (
          <div>
            <Badge>{row.original.status}</Badge>
            {row.original.reason && (
              <p className="mt-1 max-w-40 text-[10px] text-[var(--subtle)]">
                {row.original.reason}
              </p>
            )}
          </div>
        ),
      },
      {
        id: "actions",
        header: "Review",
        cell: ({ row }) => (
          <ReviewButtons
            row={row.original}
            canReview={canReview}
            onDecision={(row, status) => setReview({ row, status })}
          />
        ),
      },
    ],
    expenses: [
      {
        accessorKey: "date",
        header: "Date",
        cell: ({ getValue }) => date(getValue()),
      },
      {
        id: "description",
        header: "Expense / project",
        cell: ({ row: { original: r } }) => (
          <div className="min-w-44">
            <p className="font-medium">{r.description}</p>
            <Link
              href={`/projects/${r.projectId}`}
              className="mt-1 block text-[10px] text-[var(--subtle)] hover:text-brand"
            >
              {pname(r.projectId)}
            </Link>
            <p className="mt-1 text-[10px] text-[var(--subtle)]">
              {r.vendor} · {find(l.categories, r.categoryId)}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "amountCents",
        header: "Amount",
        cell: ({ getValue }) => (
          <span className="number font-semibold">{money(getValue())}</span>
        ),
      },
      {
        id: "receipt",
        header: "Receipt",
        cell: ({ row }) =>
          row.original.receipt === "fictional-receipt" ? (
            <button
              className="flex items-center gap-1 text-[10px] text-brand"
              onClick={() => setReceipt(row.original)}
            >
              <FileText size={12} />
              View fictional receipt
            </button>
          ) : (
            <span className="text-[var(--subtle)]">—</span>
          ),
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => (
          <div>
            <Badge>{row.original.status}</Badge>
            {row.original.reason && (
              <p className="mt-1 max-w-40 text-[10px] text-[var(--subtle)]">
                {row.original.reason}
              </p>
            )}
          </div>
        ),
      },
      {
        id: "actions",
        header: "Review",
        cell: ({ row }) => (
          <ReviewButtons
            row={row.original}
            canReview={canReview}
            onDecision={(row, status) => setReview({ row, status })}
          />
        ),
      },
    ],
    clients: [
      {
        accessorKey: "name",
        header: "Client",
        cell: ({ row: { original: r } }) => (
          <div>
            <p className="font-semibold">{r.name}</p>
            <p className="mt-1 text-[10px] text-[var(--subtle)]">
              {r.industry}
            </p>
          </div>
        ),
      },
      {
        id: "contact",
        header: "Primary contact",
        accessorFn: (r) => r.contact,
      },
      { id: "email", header: "Email", accessorFn: (r) => r.email },
      {
        id: "projects",
        header: "Projects",
        cell: ({ row }) =>
          l.projects?.filter((p: any) => p.clientId === row.original._id)
            .length || 0,
      },
      {
        id: "actions",
        header: "Profile",
        cell: ({ row }) => (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSelected(row.original)}
          >
            View profile
          </Button>
        ),
      },
    ],
    invoices: [
      {
        accessorKey: "number",
        header: "Invoice",
        cell: ({ row: { original: r } }) => (
          <div>
            <button
              className="font-semibold hover:text-brand"
              onClick={() => setSelected(r)}
            >
              {r.number}
            </button>
            <p className="mt-1 text-[10px] text-[var(--subtle)]">
              {pname(r.projectId)}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "dueDate",
        header: "Due date",
        cell: ({ row: { original: r } }) => (
          <div
            className={
              new Date(r.dueDate) < new Date() && r.status === "issued"
                ? "text-amber-600"
                : ""
            }
          >
            {date(r.dueDate)}
          </div>
        ),
      },
      {
        id: "total",
        header: "Invoice total",
        cell: ({ row }) => money(row.original.totalCents),
      },
      {
        id: "paid",
        header: "Collected",
        cell: ({ row }) => money(row.original.paidCents),
      },
      {
        id: "balance",
        header: "Outstanding",
        cell: ({ row }) => (
          <span className="font-semibold">
            {money(row.original.totalCents - row.original.paidCents)}
          </span>
        ),
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => <Badge>{row.original.status}</Badge>,
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSelected(row.original)}
          >
            Open invoice
          </Button>
        ),
      },
    ],
    audit: [
      {
        accessorKey: "createdAt",
        header: "Timestamp (local)",
        cell: ({ getValue }) => (
          <span className="whitespace-nowrap">
            {new Date(getValue()).toLocaleString()}
          </span>
        ),
      },
      {
        id: "action",
        header: "Action",
        cell: ({ row }) => (
          <code className="text-[11px]">{row.original.action}</code>
        ),
      },
      { id: "entity", header: "Entity", accessorFn: (r) => r.entity },
      {
        id: "detail",
        header: "Details",
        cell: ({ row }) => (
          <p className="max-w-lg text-[11px] leading-5 text-[var(--subtle)]">
            {row.original.detail || "—"}
          </p>
        ),
      },
    ],
  };
  const ownTasks = (l.tasks || []).filter(
    (t: any) =>
      t.employeeId === auth.user.employeeId &&
      (!projectId || t.projectId === projectId),
  );
  const fields: Record<string, Field[]> = {
    projects: projectFields(l),
    resources: [
      { name: "name", label: "Full name" },
      { name: "email", label: "Fictional email", type: "email" },
      { name: "title", label: "Job title" },
      { name: "department", label: "Department" },
      num("capacityHours", "Weekly working capacity (hours)", 1, 80, 0.5),
      num("hourlyDollars", "Internal hourly cost (USD)", 0, 100000, 0.01),
      { name: "effectiveFrom", label: "Rate effective from", type: "date" },
    ],
    timesheets: [
      select(
        "taskId",
        "Your assigned project / task",
        ownTasks.map((t: any) => ({
          value: t._id,
          label: `${pname(t.projectId)} · ${t.title}`,
        })),
      ),
      { name: "date", label: "Work date", type: "date" },
      num("minutes", "Working time (minutes)", 1, 1440),
      select("billable", "Time classification", [
        { value: "true", label: "Billable" },
        { value: "false", label: "Non-billable" },
      ]),
      {
        name: "note",
        label: "Work description",
        type: "textarea",
        required: false,
      },
    ],
    expenses: [
      select("projectId", "Project", options(l.projects)),
      select("categoryId", "Category", options(l.categories)),
      { name: "description", label: "Expense description" },
      { name: "vendor", label: "Fictional vendor" },
      num("amountDollars", "Amount (USD)", 0.01, 1000000, 0.01),
      { name: "date", label: "Expense date", type: "date" },
      select("receipt", "Receipt attachment", [
        { value: "fictional-receipt", label: "Generate a fictional receipt" },
        { value: "none", label: "No receipt" },
      ]),
    ],
    clients: [
      { name: "name", label: "Business name" },
      { name: "contact", label: "Primary contact" },
      { name: "email", label: "Fictional email", type: "email" },
      { name: "industry", label: "Industry" },
    ],
    invoices: [
      select("projectId", "Project", options(l.projects)),
      { name: "number", label: "Invoice number" },
      { name: "issueDate", label: "Issue date", type: "date" },
      { name: "dueDate", label: "Due date", type: "date" },
      { name: "description", label: "Line item description" },
      num("quantity", "Quantity", 1, 1000),
      num("unitDollars", "Unit price (USD)", 0.01, 1000000, 0.01),
    ],
  };
  const initial =
    k === "projects"
      ? projectDefaults()
      : k === "resources"
        ? { capacityHours: 40, effectiveFrom: today() }
        : k === "invoices"
          ? {
              issueDate: today(),
              dueDate: today(),
              quantity: 1,
              number: `NS-DEMO-${Date.now().toString().slice(-7)}`,
            }
          : {
              date: today(),
              projectId: projectId || l.projects?.[0]?._id,
              minutes: 60,
            };
  const save = async (data: any) => {
    let payload = data;
    if (k === "projects") payload = projectPayload(data);
    if (k === "expenses") {
      const { amountDollars, ...rest } = data;
      payload = { ...rest, amountCents: Math.round(amountDollars * 100) };
    }
    if (k === "timesheets")
      payload = {
        ...data,
        billable: data.billable === "true",
        projectId: ownTasks.find((t: any) => t._id === data.taskId)?.projectId,
      };
    if (k === "resources") {
      const { capacityHours, hourlyDollars, ...rest } = data;
      payload = {
        ...rest,
        capacityMinutes: Math.round(capacityHours * 60),
        hourlyCents: Math.round(hourlyDollars * 100),
      };
    }
    if (k === "invoices") {
      const { description, quantity, unitDollars, ...rest } = data;
      payload = {
        ...rest,
        items: [
          { description, quantity, unitCents: Math.round(unitDollars * 100) },
        ],
      };
    }
    await write(`/${endpoint}`, payload);
    setPage(1);
  };
  if (query.isPending) return <Loading />;
  if (query.error)
    return <ErrorState error={query.error} retry={() => query.refetch()} />;
  const actions = canCreate && (
    <Button size={embedded ? "sm" : "default"} onClick={() => setForm(true)}>
      <Plus size={15} />
      {k === "timesheets"
        ? "Log time"
        : k === "expenses"
          ? "Add expense"
          : k === "projects"
            ? "New project"
            : k === "resources"
              ? "Add employee"
              : k === "clients"
                ? "Add client"
                : "Create invoice"}
    </Button>
  );
  return (
    <>
      {!embedded ? (
        <Heading
          eyebrow="OPERATIONS"
          title={titles[k][0]}
          subtitle={titles[k][1]}
        >
          {actions}
        </Heading>
      ) : (
        <div className="mb-4 flex items-center justify-between">
          <p className="text-xs text-[var(--subtle)]">
            {k === "timesheets"
              ? "Approved time drives direct labour cost."
              : "Only approved expenses affect recognized profitability."}
          </p>
          {actions}
        </div>
      )}
      {k === "resources" && (
        <p className="mb-4 text-xs text-[var(--subtle)]">
          Utilization uses approved time and weekday capacity, defaulting to the
          last 30 days. Allocation sums memberships on active projects.
        </p>
      )}
      {k === "invoices" && (
        <div className="mb-4 flex items-center gap-2 rounded-md border border-forest-500/20 bg-forest-500/5 p-3 text-[11px] text-brand">
          <Info size={15} />
          Invoice issuance and payments are simulated. No email or payment
          service is contacted.
        </div>
      )}
      <DataTable
        columns={cols[k]}
        {...query.data}
        page={page}
        setPage={setPage}
        sort={sort}
        setSort={setSort}
        order={order}
        setOrder={setOrder}
        q={q}
        setQ={setQ}
        status={status}
        setStatus={
          ["projects", "timesheets", "expenses", "invoices"].includes(k)
            ? setStatus
            : undefined
        }
        statuses={
          k === "projects"
            ? ["active", "on-hold", "completed"]
            : k === "invoices"
              ? ["draft", "issued", "paid"]
              : ["pending", "approved", "rejected"]
        }
        searchLabel={
          k === "timesheets"
            ? "Search work descriptions…"
            : k === "invoices"
              ? "Search invoice number…"
              : `Search ${k}…`
        }
      />
      {fields[k] && (
        <FormDialog
          open={form}
          setOpen={setForm}
          title={
            k === "timesheets"
              ? "Log your working time"
              : k === "expenses"
                ? "Record a fictional expense"
                : `Create ${k === "resources" ? "employee" : k.slice(0, -1)}`
          }
          fields={fields[k]}
          initial={initial}
          submit={save}
          description={
            k === "timesheets"
              ? "Select one of your own assigned tasks. Labour cost is recognized only after approval."
              : undefined
          }
        />
      )}
      {review?.status === "approved" && (
        <Confirm
          open={true}
          setOpen={(v) => !v && setReview(null)}
          title={`Approve ${k === "timesheets" ? "timesheet" : "expense"}?`}
          detail={
            k === "timesheets"
              ? "This snapshots the cost rate effective on the work date and recognizes labour cost. The decision cannot be edited."
              : "This recognizes the expense in project costs and updates profitability. The decision cannot be edited."
          }
          action={async () => {
            await write(
              `/${k}/${review.row._id}/decision`,
              { status: "approved", reason: "" },
              "PATCH",
            );
            setReview(null);
          }}
        />
      )}
      {review?.status === "rejected" && (
        <FormDialog
          open={true}
          setOpen={(v) => !v && setReview(null)}
          title="Reject this entry"
          fields={[
            { name: "reason", label: "Reason for rejection", type: "textarea" },
          ]}
          submit={async (data) => {
            await write(
              `/${k}/${review.row._id}/decision`,
              { status: "rejected", reason: data.reason },
              "PATCH",
            );
            setReview(null);
          }}
        />
      )}
      <Dialog
        open={!!receipt}
        onOpenChange={(v) => !v && setReceipt(null)}
        title="Fictional expense receipt"
        description="Generated demonstration record. This is not a real supplier receipt."
      >
        {receipt && (
          <div className="space-y-4 rounded-md border border-dashed border-[var(--border)] p-6 font-mono text-xs">
            <p className="text-center text-[10px] tracking-widest text-amber-600">
              FICTIONAL · NOT VALID FOR ACCOUNTING
            </p>
            <p className="text-lg font-semibold">{receipt.vendor}</p>
            <p>{receipt.description}</p>
            <p>{date(receipt.date)}</p>
            <div className="flex justify-between border-t border-dashed border-[var(--border)] pt-4">
              <span>Total USD</span>
              <b>{money(receipt.amountCents)}</b>
            </div>
            <p className="break-all text-[9px] text-[var(--subtle)]">
              Reference: {receipt._id}
            </p>
          </div>
        )}
      </Dialog>
      {k === "invoices" && selected && (
        <InvoiceDialog id={selected._id} close={() => setSelected(null)} />
      )}
      {k === "resources" && selected && (
        <EmployeeDialog employee={selected} close={() => setSelected(null)} />
      )}
      {k === "clients" && (
        <Dialog
          open={!!selected}
          onOpenChange={(v) => !v && setSelected(null)}
          title={selected?.name || "Client profile"}
        >
          {selected && (
            <div className="space-y-4 text-xs">
              <p>
                <b>Contact:</b> {selected.contact}
              </p>
              <p>
                <b>Email:</b> {selected.email}
              </p>
              <p>
                <b>Industry:</b> {selected.industry}
              </p>
              <ClientBalances id={selected._id} />
              <h3 className="border-t border-[var(--border)] pt-4 font-semibold">
                Client projects
              </h3>
              {l.projects
                ?.filter((p: any) => p.clientId === selected._id)
                .map((p: any) => (
                  <Link
                    key={p._id}
                    href={`/projects/${p._id}`}
                    className="flex items-center justify-between rounded border border-[var(--border)] p-3"
                  >
                    {p.name}
                    <ArrowUpRight size={14} />
                  </Link>
                ))}
              {["owner", "finance"].includes(role) && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setEdit(selected);
                    setSelected(null);
                  }}
                >
                  <Pencil size={13} />
                  Edit profile
                </Button>
              )}
            </div>
          )}
        </Dialog>
      )}
      {k === "clients" && edit && (
        <FormDialog
          open={!!edit}
          setOpen={(v) => !v && setEdit(null)}
          title="Edit client profile"
          fields={fields.clients}
          initial={edit}
          submit={async (data) => {
            await write(`/clients/${edit._id}`, data, "PATCH");
            setEdit(null);
          }}
        />
      )}
    </>
  );
}
function ClientBalances({ id }: { id: string }) {
  const query = useQuery({
    queryKey: ["client-summary", id],
    queryFn: () => api(`/clients/${id}/summary`),
  });
  if (query.isPending)
    return (
      <p className="text-xs text-[var(--subtle)]">Calculating balances…</p>
    );
  if (query.error)
    return <ErrorState error={query.error} retry={() => query.refetch()} />;
  return (
    <div className="grid grid-cols-3 gap-3 rounded bg-[var(--muted)] p-4 text-[10px]">
      {[
        ["Invoiced", query.data.invoicedCents],
        ["Collected", query.data.paidCents],
        ["Outstanding", query.data.outstandingCents],
      ].map(([label, value]) => (
        <div key={String(label)}>
          <p className="text-[var(--subtle)]">{label}</p>
          <p className="mt-2 text-xs font-semibold">{money(Number(value))}</p>
        </div>
      ))}
    </div>
  );
}
function InvoiceDialog({ id, close }: { id: string; close: () => void }) {
  const { write } = useApp();
  const query = useQuery({
    queryKey: ["invoice", id],
    queryFn: () => api(`/invoices/${id}`),
  });
  const [payment, setPayment] = useState(false),
    [issue, setIssue] = useState(false);
  const i = query.data?.invoice;
  return (
    <>
      <Dialog
        open={true}
        onOpenChange={(v) => !v && close()}
        title={i?.number || "Invoice detail"}
        description="Fictional invoice · no external services or payments"
        wide
      >
        {query.isPending ? (
          <Loading />
        ) : query.error ? (
          <ErrorState error={query.error} retry={() => query.refetch()} />
        ) : (
          <>
            <div className="mb-5 flex items-center justify-between">
              <Badge>{i.status}</Badge>
              <span className="text-xs text-[var(--subtle)]">
                Due {date(i.dueDate)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table>
                <thead>
                  <tr>
                    <th>Description</th>
                    <th>Qty</th>
                    <th>Unit</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {query.data.items.map((item: any) => (
                    <tr key={item._id}>
                      <td>{item.description}</td>
                      <td>{item.quantity}</td>
                      <td>{money(item.unitCents)}</td>
                      <td>{money(item.totalCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-3 rounded bg-[var(--muted)] p-4 text-xs">
              <div>
                <p className="text-[var(--subtle)]">Invoice total</p>
                <p className="mt-2 font-semibold">{money(i.totalCents)}</p>
              </div>
              <div>
                <p className="text-[var(--subtle)]">Collected</p>
                <p className="mt-2 font-semibold text-brand">
                  {money(i.paidCents)}
                </p>
              </div>
              <div>
                <p className="text-[var(--subtle)]">Balance</p>
                <p className="mt-2 font-semibold">
                  {money(i.totalCents - i.paidCents)}
                </p>
              </div>
            </div>
            <h3 className="mb-3 mt-6 text-xs font-semibold">
              Simulated payment history
            </h3>
            {query.data.payments.length ? (
              query.data.payments.map((p: any) => (
                <div
                  key={p._id}
                  className="flex justify-between border-b border-[var(--border)] py-3 text-xs"
                >
                  <div>
                    {p.reference}
                    <p className="mt-1 text-[10px] text-[var(--subtle)]">
                      {date(p.date)}
                    </p>
                  </div>
                  <b>{money(p.amountCents)}</b>
                </div>
              ))
            ) : (
              <p className="text-xs text-[var(--subtle)]">
                No payments recorded.
              </p>
            )}
            <div className="mt-6 flex justify-end gap-2">
              {i.status === "draft" && (
                <Button onClick={() => setIssue(true)}>
                  Issue sample invoice
                </Button>
              )}
              {i.status === "issued" && (
                <Button onClick={() => setPayment(true)}>
                  Record simulated payment
                </Button>
              )}
            </div>
          </>
        )}
      </Dialog>
      {payment && (
        <FormDialog
          open={payment}
          setOpen={setPayment}
          title="Record a simulated payment"
          fields={[
            num(
              "amountDollars",
              "Amount received (USD)",
              0.01,
              (i.totalCents - i.paidCents) / 100,
              0.01,
            ),
            { name: "date", label: "Payment date", type: "date" },
            { name: "reference", label: "Unique payment reference" },
          ]}
          initial={{
            amountDollars: (i.totalCents - i.paidCents) / 100,
            date: today(),
            reference: `SIM-${Date.now()}`,
          }}
          submit={async (data) => {
            const { amountDollars, ...rest } = data;
            await write(`/invoices/${id}/payments`, {
              ...rest,
              amountCents: Math.round(amountDollars * 100),
            });
          }}
        />
      )}
      <Confirm
        open={issue}
        setOpen={setIssue}
        title="Issue this sample invoice?"
        detail="The invoice will count toward invoiced revenue and can receive simulated payments. No email will be sent."
        action={async () => {
          await write(`/invoices/${id}/issue`, {});
        }}
      />
    </>
  );
}
function EmployeeDialog({
  employee: e,
  close,
}: {
  employee: any;
  close: () => void;
}) {
  const { write } = useApp();
  const query = useQuery({
    queryKey: ["rates", e._id],
    queryFn: () => api(`/employees/${e._id}/rates`),
  });
  const [rate, setRate] = useState(false),
    [capacity, setCapacity] = useState(false);
  return (
    <>
      <Dialog
        open={true}
        onOpenChange={(v) => !v && close()}
        title={e.name}
        description="Effective-dated internal cost rates and working capacity."
      >
        <div className="flex items-center justify-between text-xs">
          <span>{e.title}</span>
          <b>{e.capacityMinutes / 60}h / week</b>
        </div>
        <div className="mt-5 flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setRate(true)}>
            <Plus size={13} />
            Add cost rate
          </Button>
          <Button size="sm" variant="outline" onClick={() => setCapacity(true)}>
            Edit capacity
          </Button>
        </div>
        <h3 className="mb-3 mt-5 text-xs font-semibold">Cost rate history</h3>
        {query.isPending ? (
          <p>Loading rates…</p>
        ) : query.error ? (
          <ErrorState error={query.error} retry={() => query.refetch()} />
        ) : (
          query.data.map((r: any) => (
            <div
              key={r._id}
              className="flex justify-between border-t border-[var(--border)] py-3 text-xs"
            >
              <span>From {date(r.effectiveFrom)}</span>
              <b>{money(r.hourlyCents)} / hr</b>
            </div>
          ))
        )}
        <p className="mt-4 text-[11px] leading-6 text-[var(--subtle)]">
          New rates apply to approvals based on the work date. Previously
          approved records retain their original cost snapshot.
        </p>
      </Dialog>
      {rate && (
        <FormDialog
          open={rate}
          setOpen={setRate}
          title="Add an effective cost rate"
          fields={[
            num("hourlyDollars", "Internal hourly cost (USD)", 0, 100000, 0.01),
            { name: "effectiveFrom", label: "Effective from", type: "date" },
          ]}
          initial={{ effectiveFrom: today() }}
          submit={async (data) => {
            await write(`/employees/${e._id}/rates`, {
              hourlyCents: Math.round(data.hourlyDollars * 100),
              effectiveFrom: data.effectiveFrom,
            });
          }}
        />
      )}
      {capacity && (
        <FormDialog
          open={capacity}
          setOpen={setCapacity}
          title="Configure working capacity"
          fields={[num("capacityHours", "Working hours per week", 1, 80, 0.5)]}
          initial={{ capacityHours: e.capacityMinutes / 60 }}
          submit={async (data) => {
            await write(
              `/employees/${e._id}`,
              { capacityMinutes: Math.round(data.capacityHours * 60) },
              "PATCH",
            );
            close();
          }}
        />
      )}
    </>
  );
}
export function ProjectDetail({ id }: { id: string }) {
  const { auth, lookups: l, write } = useApp();
  const [tab, setTab] = useState("summary"),
    [edit, setEdit] = useState(false),
    [create, setCreate] = useState("");
  const query = useQuery({
    queryKey: ["project", id],
    queryFn: () => api(`/projects/${id}`),
  });
  const canManage = ["owner", "manager"].includes(auth.user.role),
    financial = auth.user.role !== "employee";
  if (query.isPending) return <Loading />;
  if (query.error)
    return <ErrorState error={query.error} retry={() => query.refetch()} />;
  const { project: p, tasks, milestones, members } = query.data;
  const employeeName = (id: string) =>
    l.employees?.find((e: any) => e._id === id)?.name || "—";
  const taskFields: Field[] = [
    { name: "title", label: "Task title" },
    select(
      "employeeId",
      "Assigned employee",
      options(
        l.employees?.filter((e: any) =>
          members.some((m: any) => m.employeeId === e._id),
        ),
      ),
    ),
    num("estimatedMinutes", "Estimated effort (minutes)", 1, 100000),
    { name: "dueDate", label: "Due date", type: "date" },
  ];
  return (
    <>
      <Link
        href="/projects"
        className="mb-5 inline-flex items-center gap-2 text-[11px] text-[var(--subtle)] hover:text-brand"
      >
        <ArrowLeft size={13} />
        Back to projects
      </Link>
      <Heading
        eyebrow={`${p.code} · ${p.clientName || "PROJECT WORKSPACE"}`}
        title={p.name}
        subtitle={
          p.description || "Connected project delivery and profitability."
        }
      >
        <div className="flex gap-2">
          {financial && <DownloadButton href={`/api/projects/${id}/report`} />}{" "}
          {canManage && (
            <Button variant="outline" onClick={() => setEdit(true)}>
              <Pencil size={13} />
              Edit project
            </Button>
          )}
        </div>
      </Heading>
      <div className="mb-5 flex flex-wrap gap-3 text-[11px]">
        <Badge>{p.status}</Badge>
        <span className="rounded border border-[var(--border)] px-2 py-1 text-[var(--subtle)]">
          {date(p.startDate)} → {date(p.deadline)}
        </span>
        <span className="rounded border border-[var(--border)] px-2 py-1 text-[var(--subtle)]">
          {p.completionBps / 100}% certified complete
        </span>
      </div>
      {financial && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Metric
            label="Contracted value"
            value={money(p.contractedCents, true)}
            detail="Lifetime signed project value"
          />
          <Metric
            label="Earned revenue"
            value={money(p.earnedCents, true)}
            detail={`${p.completionBps / 100}% completion · ${date(p.recognitionDate)}`}
          />
          <Metric
            label="Gross project profit"
            value={money(p.grossProfitCents, true)}
            detail={`${percent(p.margin)} earned revenue margin`}
            tone="dark"
          />
          <Metric
            label="Forecast margin"
            value={percent(p.forecastMargin)}
            detail={`${money(p.forecastCostCents, true)} estimated completion costs`}
          />
        </div>
      )}
      <div className="no-print scrollbar mb-6 flex gap-6 overflow-x-auto border-b border-[var(--border)]">
        {[
          ["summary", "Overview"],
          ["tasks", "Tasks & milestones"],
          ["team", "Project team"],
          ["timesheets", "Timesheets"],
          ["expenses", "Expenses"],
        ]
          .filter(
            ([key]) => financial || !["timesheets", "expenses"].includes(key),
          )
          .map(([key, label]) => (
            <button
              key={key}
              className={cn(
                "whitespace-nowrap border-b-2 pb-3 text-xs",
                tab === key
                  ? "border-forest-500 font-semibold text-brand"
                  : "border-transparent text-[var(--subtle)]",
              )}
              onClick={() => setTab(key)}
            >
              {label}
              {key === "tasks" && (
                <span className="ml-2 rounded bg-[var(--muted)] px-1.5 py-0.5 text-[9px]">
                  {tasks.length}
                </span>
              )}
            </button>
          ))}
      </div>
      {tab === "summary" && (
        <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          {financial && (
            <section className="panel p-6">
              <h2 className="text-sm font-semibold">
                Estimated vs. actual project costs
              </h2>
              <p className="mt-1 text-[10px] text-[var(--subtle)]">
                Approved costs only · all recorded activity
              </p>
              <div className="my-6 space-y-6">
                {[
                  ["Direct labour", p.budgetLabourCents, p.labourCents],
                  ["Direct expenses", p.budgetExpenseCents, p.expenseCents],
                ].map(([label, budget, actual]: any) => (
                  <div key={label}>
                    <div className="mb-3 flex justify-between text-xs">
                      <b>{label}</b>
                      <span>
                        {money(actual)}{" "}
                        <span className="text-[var(--subtle)]">
                          / {money(budget)} budget
                        </span>
                      </span>
                    </div>
                    <div className="relative h-3 overflow-hidden rounded bg-[var(--muted)]">
                      <div
                        className={cn(
                          "h-3 rounded",
                          actual > budget ? "bg-amber-500" : "bg-forest-500",
                        )}
                        style={{
                          width: `${Math.min(100, budget ? (actual / budget) * 100 : 0)}%`,
                        }}
                      />
                    </div>
                    <p className="mt-2 text-[10px] text-[var(--subtle)]">
                      {money(budget - actual)}{" "}
                      {actual > budget
                        ? "over budget (negative variance)"
                        : "remaining"}
                    </p>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-3 border-t border-[var(--border)] pt-5 text-xs">
                <div>
                  <p className="text-[10px] text-[var(--subtle)]">
                    Budget consumed
                  </p>
                  <p className="number mt-2 font-semibold">
                    {percent(p.budgetUsage)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-[var(--subtle)]">
                    Total actual costs
                  </p>
                  <p className="number mt-2 font-semibold">
                    {money(p.costCents)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-[var(--subtle)]">
                    Forecast costs
                  </p>
                  <p className="number mt-2 font-semibold">
                    {money(p.forecastCostCents)}
                  </p>
                </div>
              </div>
              <div className="mt-6 flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setTab("timesheets")}
                >
                  <Clock3 size={12} />
                  Investigate time
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setTab("expenses")}
                >
                  <Receipt size={12} />
                  Investigate expenses
                </Button>
              </div>
            </section>
          )}
          <section className="panel p-6">
            <h2 className="text-sm font-semibold">Delivery milestones</h2>
            <div className="mt-6 space-y-6">
              {milestones.map((m: any) => (
                <div className="flex gap-3" key={m._id}>
                  <div
                    className={cn(
                      "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                      m.completed
                        ? "bg-forest-500/15 text-brand"
                        : "border border-[var(--border)] text-[var(--subtle)]",
                    )}
                  >
                    {m.completed ? (
                      <Check size={11} />
                    ) : (
                      <span className="h-1 w-1 rounded-full bg-current" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-xs font-medium">{m.title}</h3>
                    <p className="mt-1 text-[10px] text-[var(--subtle)]">
                      {date(m.dueDate)} ·{" "}
                      {m.completed ? "Complete" : "Upcoming"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            {financial && (
              <div className="mt-7 border-t border-[var(--border)] pt-5">
                <p className="label mb-3">Billing snapshot</p>
                <div className="flex justify-between text-xs">
                  <span className="text-[var(--subtle)]">Invoiced</span>
                  <b>{money(p.invoicedCents)}</b>
                </div>
                <div className="mt-3 flex justify-between text-xs">
                  <span className="text-[var(--subtle)]">Cash received</span>
                  <b className="text-brand">{money(p.cashCents)}</b>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
      {tab === "timesheets" && (
        <RecordsPage
          key={`t-${id}`}
          kind="timesheets"
          projectId={id}
          embedded
        />
      )}
      {tab === "expenses" && (
        <RecordsPage key={`e-${id}`} kind="expenses" projectId={id} embedded />
      )}
      {tab === "tasks" && (
        <>
          <section className="panel mb-5 overflow-hidden">
            <div className="flex items-center justify-between p-5">
              <h2 className="text-sm font-semibold">Delivery plan</h2>
              {canManage && (
                <Button size="sm" onClick={() => setCreate("tasks")}>
                  <Plus size={13} />
                  Add task
                </Button>
              )}
            </div>
            <div className="overflow-auto">
              <table>
                <thead>
                  <tr>
                    <th>Task</th>
                    <th>Assigned to</th>
                    <th>Due date</th>
                    <th>Estimated / approved actual</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {tasks.map((t: any) => (
                    <tr key={t._id}>
                      <td className="min-w-48 font-medium">{t.title}</td>
                      <td>{employeeName(t.employeeId)}</td>
                      <td className="whitespace-nowrap">{date(t.dueDate)}</td>
                      <td>
                        {(t.estimatedMinutes / 60).toFixed(1)}h /{" "}
                        {((t.actualMinutes || 0) / 60).toFixed(1)}h
                      </td>
                      <td>
                        {canManage || t.employeeId === auth.user.employeeId ? (
                          <select
                            aria-label={`Status for ${t.title}`}
                            value={t.status}
                            className="!min-h-8 min-w-28 !p-1.5 !text-[10px]"
                            onChange={async (e) => {
                              try {
                                await write(
                                  `/tasks/${t._id}`,
                                  { status: e.target.value },
                                  "PATCH",
                                );
                              } catch (error) {
                                toast.error((error as Error).message);
                              }
                            }}
                          >
                            {["todo", "in-progress", "done"].map((s) => (
                              <option key={s}>{s}</option>
                            ))}
                          </select>
                        ) : (
                          <Badge>{t.status}</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!tasks.length && <Empty />}
          </section>
          <section className="panel p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Milestones</h2>
              {canManage && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCreate("milestones")}
                >
                  <Plus size={13} />
                  Add milestone
                </Button>
              )}
            </div>
            {milestones.map((m: any) => (
              <div
                key={m._id}
                className="flex items-center justify-between border-t border-[var(--border)] py-4 text-xs"
              >
                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={m.completed}
                    disabled={!canManage}
                    onChange={async (e) => {
                      try {
                        await write(
                          `/milestones/${m._id}`,
                          { completed: e.target.checked },
                          "PATCH",
                        );
                      } catch (error) {
                        toast.error((error as Error).message);
                      }
                    }}
                  />
                  {m.title}
                </label>
                <span className="text-[var(--subtle)]">{date(m.dueDate)}</span>
              </div>
            ))}
          </section>
        </>
      )}
      {tab === "team" && (
        <section className="panel overflow-hidden">
          <div className="flex items-center justify-between p-5">
            <h2 className="text-sm font-semibold">Resource allocation</h2>
            {canManage && (
              <Button size="sm" onClick={() => setCreate("members")}>
                <Plus size={13} />
                Assign employee
              </Button>
            )}
          </div>
          <table>
            <thead>
              <tr>
                <th>Team member</th>
                <th>Project allocation</th>
                {canManage && <th>Manage allocation</th>}
              </tr>
            </thead>
            <tbody>
              {members.map((m: any) => (
                <tr key={m._id}>
                  <td className="font-medium">{employeeName(m.employeeId)}</td>
                  <td>{m.allocationPercent}%</td>
                  {canManage && (
                    <td>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setCreate(
                            `member:${m.employeeId}:${m.allocationPercent}`,
                          )
                        }
                      >
                        Edit allocation
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {!members.length && <Empty />}
        </section>
      )}
      <FormDialog
        open={edit}
        setOpen={setEdit}
        title="Edit project & recognition"
        fields={projectFields(l)}
        initial={projectDefaults(p)}
        submit={async (data) => {
          await write(`/projects/${id}`, projectPayload(data), "PATCH");
        }}
      />
      {!!create && (
        <FormDialog
          open={true}
          setOpen={(v) => !v && setCreate("")}
          title={
            create === "tasks"
              ? "Create a project task"
              : create === "milestones"
                ? "Create a milestone"
                : "Set employee allocation"
          }
          fields={
            create === "tasks"
              ? taskFields
              : create === "milestones"
                ? [
                    { name: "title", label: "Milestone title" },
                    { name: "dueDate", label: "Due date", type: "date" },
                  ]
                : [
                    select("employeeId", "Employee", options(l.employees)),
                    num("allocationPercent", "Allocation (%)", 1, 100),
                  ]
          }
          initial={{
            dueDate: today(),
            estimatedMinutes: 480,
            allocationPercent: create.startsWith("member:")
              ? Number(create.split(":")[2])
              : 20,
            employeeId: create.startsWith("member:")
              ? create.split(":")[1]
              : undefined,
          }}
          submit={async (data) => {
            await write(
              `/${create.startsWith("member:") ? "members" : create}`,
              { ...data, projectId: id },
            );
            setCreate("");
          }}
        />
      )}
      {financial && (
        <p className="mt-5 flex items-start gap-2 text-[10px] leading-6 text-[var(--subtle)]">
          <Info size={12} className="mt-1 shrink-0" />
          Project detail always shows lifetime financials. Report exports apply
          no date restriction here. The forecast is a conservative budget floor,
          not a predictive estimate.
        </p>
      )}
    </>
  );
}
