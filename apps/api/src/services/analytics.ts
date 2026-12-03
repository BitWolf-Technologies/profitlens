import mongoose from "mongoose";
import type { Request } from "express";
import { z } from "zod";
import {
  Project,
  Budget,
  Timesheet,
  Expense,
  Invoice,
  Payment,
  Client,
  Employee,
  ProjectMember,
  Task,
  Workspace,
} from "../models/index.js";
import { financials } from "./finance.js";
const oid = (id: string) => new mongoose.Types.ObjectId(id);
const utcToday = () => {
  const day = new Date();
  day.setUTCHours(0, 0, 0, 0);
  return day;
};
const sum = (arr: any[], field: string) =>
  arr.reduce((n, v) => n + (v[field] || 0), 0);
export function dateRange(req: Request) {
  const parsed = z
    .object({
      from: z.iso
        .date()
        .refine(
          (s) => s >= "2000-01-01" && s <= "2100-12-31",
          "Choose a date between 2000 and 2100",
        )
        .optional(),
      to: z.iso
        .date()
        .refine(
          (s) => s >= "2000-01-01" && s <= "2100-12-31",
          "Choose a date between 2000 and 2100",
        )
        .optional(),
    })
    .parse(req.query);
  const filter: any = {};
  if (parsed.from) filter.$gte = new Date(parsed.from);
  if (parsed.to) filter.$lte = new Date(`${parsed.to}T23:59:59.999Z`);
  if (filter.$gte && filter.$lte && filter.$gte > filter.$lte)
    throw new z.ZodError([
      {
        code: "custom",
        message: "Start date must precede end date",
        path: ["from"],
      },
    ]);
  return Object.keys(filter).length ? filter : undefined;
}
export async function projectRows(workspaceId: string, range?: any) {
  const w = { workspaceId: oid(workspaceId) };
  const costGroup = async (model: any, field: string, date?: any) =>
    model.aggregate([
      { $match: { ...w, status: "approved", ...(date ? { date } : {}) } },
      {
        $group: {
          _id: "$projectId",
          value: { $sum: `$${field}` },
          minutes: { $sum: "$minutes" },
        },
      },
    ]);
  const [
    projects,
    budgets,
    clients,
    labour,
    expenses,
    allLabour,
    allExpenses,
    invoices,
    cash,
  ] = await Promise.all([
    Project.find(w).lean<any[]>(),
    Budget.find(w).lean<any[]>(),
    Client.find(w).lean<any[]>(),
    costGroup(Timesheet, "costCents", range),
    costGroup(Expense, "amountCents", range),
    costGroup(Timesheet, "costCents"),
    costGroup(Expense, "amountCents"),
    Invoice.aggregate([
      {
        $match: {
          ...w,
          status: { $ne: "draft" },
          ...(range ? { issueDate: range } : {}),
        },
      },
      { $group: { _id: "$projectId", value: { $sum: "$totalCents" } } },
    ]),
    Payment.aggregate([
      { $match: { ...w, ...(range ? { date: range } : {}) } },
      {
        $lookup: {
          from: "invoices",
          localField: "invoiceId",
          foreignField: "_id",
          as: "invoice",
        },
      },
      { $unwind: "$invoice" },
      {
        $group: { _id: "$invoice.projectId", value: { $sum: "$amountCents" } },
      },
    ]),
  ]);
  const val = (list: any[], id: any) =>
    list.find((x) => String(x._id) === String(id))?.value || 0;
  return projects.map((p) => {
    const b = budgets.find((v) => String(v.projectId) === String(p._id));
    const lc = val(labour, p._id),
      ec = val(expenses, p._id);
    const allLc = val(allLabour, p._id),
      allEc = val(allExpenses, p._id);
    const earned =
      !range ||
      ((!range.$gte || p.recognitionDate >= range.$gte) &&
        (!range.$lte || p.recognitionDate <= range.$lte))
        ? Math.round((p.contractedCents * p.completionBps) / 10000)
        : 0;
    const totals = financials({
      contractedCents: p.contractedCents,
      completionBps: p.completionBps,
      labourCents: lc,
      expenseCents: ec,
      budgetLabourCents: b?.labourCents || 0,
      budgetExpenseCents: b?.expenseCents || 0,
      earnedCents: earned,
    });
    const lifetime = financials({
      contractedCents: p.contractedCents,
      completionBps: p.completionBps,
      labourCents: allLc,
      expenseCents: allEc,
      budgetLabourCents: b?.labourCents || 0,
      budgetExpenseCents: b?.expenseCents || 0,
    });
    return {
      ...p,
      clientName:
        clients.find((c) => String(c._id) === String(p.clientId))?.name ||
        "Unknown",
      labourCents: lc,
      expenseCents: ec,
      budgetLabourCents: b?.labourCents || 0,
      budgetExpenseCents: b?.expenseCents || 0,
      ...totals,
      forecastCostCents: lifetime.forecastCostCents,
      forecastProfitCents: lifetime.forecastProfitCents,
      forecastMargin: lifetime.forecastMargin,
      budgetUsage: lifetime.budgetUsage,
      lifetimeCostCents: lifetime.costCents,
      invoicedCents: val(invoices, p._id),
      cashCents: val(cash, p._id),
    };
  });
}
export async function resources(workspaceId: string, range?: any) {
  const w = { workspaceId: oid(workspaceId) };
  const oldest =
    range && !range.$gte
      ? await Timesheet.findOne({ ...w, status: "approved", date: range })
          .sort({ date: 1 })
          .select("date")
          .lean<any>()
      : undefined;
  const end = range?.$lte || new Date();
  const start = range?.$gte || oldest?.date || new Date(+end - 29 * 86400000);
  start.setUTCHours(0, 0, 0, 0);
  let days = 0;
  for (let d = new Date(start); d <= end; d = new Date(+d + 86400000))
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) days++;
  const [employees, times, members, active] = await Promise.all([
    Employee.find(w).lean<any[]>(),
    Timesheet.aggregate([
      {
        $match: {
          ...w,
          status: "approved",
          date: range || { $gte: start, $lte: end },
        },
      },
      {
        $group: {
          _id: "$employeeId",
          minutes: { $sum: "$minutes" },
          billableMinutes: { $sum: { $cond: ["$billable", "$minutes", 0] } },
          costCents: { $sum: "$costCents" },
        },
      },
    ]),
    ProjectMember.find(w).lean<any[]>(),
    Project.find({ ...w, status: "active" })
      .select("_id")
      .lean<any[]>(),
  ]);
  return employees.map((e) => {
    const t = times.find((t) => String(t._id) === String(e._id)) || {};
    const capacity = Math.round((e.capacityMinutes / 5) * days);
    return {
      ...e,
      minutes: t.minutes || 0,
      billableMinutes: t.billableMinutes || 0,
      costCents: t.costCents || 0,
      periodCapacityMinutes: capacity,
      utilization: capacity ? ((t.minutes || 0) / capacity) * 100 : 0,
      allocation: members
        .filter(
          (m) =>
            String(m.employeeId) === String(e._id) &&
            active.some((p) => String(p._id) === String(m.projectId)),
        )
        .reduce((n, m) => n + m.allocationPercent, 0),
    };
  });
}
export async function analytics(workspaceId: string, range?: any) {
  const rows = await projectRows(workspaceId, range);
  const people = await resources(workspaceId, range);
  const totals: any = {};
  for (const field of [
    "contractedCents",
    "earnedCents",
    "invoicedCents",
    "cashCents",
    "labourCents",
    "expenseCents",
    "grossProfitCents",
    "budgetCents",
    "forecastCostCents",
  ])
    totals[field] = sum(rows, field);
  totals.margin = totals.earnedCents
    ? (totals.grossProfitCents / totals.earnedCents) * 100
    : null;
  totals.activeProjects = rows.filter((r) => r.status === "active").length;
  totals.overdueProjects = rows.filter(
    (r) => r.status === "active" && r.deadline < utcToday(),
  ).length;
  totals.budgetOverruns = rows.filter((r) => r.budgetUsage > 100).length;
  totals.utilization =
    (people.reduce((s, p) => s + p.minutes, 0) /
      Math.max(
        1,
        people.reduce((s, p) => s + p.periodCapacityMinutes, 0),
      )) *
    100;
  const grouped = (key: string) =>
    Object.values(
      rows.reduce((acc: any, p) => {
        const name = p[key];
        acc[name] ||= { name, earnedCents: 0, costCents: 0, profitCents: 0 };
        acc[name].earnedCents += p.earnedCents;
        acc[name].costCents += p.costCents;
        acc[name].profitCents += p.grossProfitCents;
        return acc;
      }, {}),
    );
  const w = { workspaceId: oid(workspaceId) };
  const trend = async (
    model: any,
    dateField: string,
    value: any,
    extra: any = {},
  ) =>
    model.aggregate([
      { $match: { ...w, ...extra, ...(range ? { [dateField]: range } : {}) } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m", date: `$${dateField}` } },
          value: { $sum: value },
        },
      },
    ]);
  const [laborTrend, expenseTrend, revenueTrend, cashTrend] = await Promise.all(
    [
      trend(Timesheet, "date", "$costCents", { status: "approved" }),
      trend(Expense, "date", "$amountCents", { status: "approved" }),
      trend(Project, "recognitionDate", {
        $floor: {
          $add: [
            {
              $divide: [
                { $multiply: ["$contractedCents", "$completionBps"] },
                10000,
              ],
            },
            0.5,
          ],
        },
      }),
      trend(Payment, "date", "$amountCents"),
    ],
  );
  const months = [
    ...new Set(
      [...laborTrend, ...expenseTrend, ...revenueTrend, ...cashTrend].map(
        (x) => x._id,
      ),
    ),
  ].sort();
  const value = (items: any[], m: string) =>
    items.find((x) => x._id === m)?.value || 0;
  return {
    totals,
    projects: rows,
    resources: people,
    byClient: grouped("clientName"),
    byType: grouped("type"),
    trend: months.map((month) => ({
      month,
      earnedCents: value(revenueTrend, month),
      labourCents: value(laborTrend, month),
      expenseCents: value(expenseTrend, month),
      costCents: value(laborTrend, month) + value(expenseTrend, month),
      cashCents: value(cashTrend, month),
    })),
  };
}
export async function alerts(workspaceId: string) {
  const w = { workspaceId };
  const [rows, people, tasks, expenses, invoices, settings] = await Promise.all(
    [
      projectRows(workspaceId),
      resources(workspaceId),
      Task.find({
        ...w,
        status: { $ne: "done" },
        dueDate: { $lt: utcToday() },
      }).lean<any[]>(),
      Expense.find({ ...w, status: "pending" }).lean<any[]>(),
      Invoice.find({
        ...w,
        status: "issued",
        dueDate: { $lt: utcToday() },
      }).lean<any[]>(),
      Workspace.findById(workspaceId).lean<any>(),
    ],
  );
  const output: any[] = [];
  const add = (
    type: string,
    severity: string,
    title: string,
    detail: string,
    href: string,
  ) =>
    output.push({
      id: `${type}-${output.length}`,
      type,
      severity,
      title,
      detail,
      href,
    });
  for (const p of rows) {
    if (p.budgetUsage >= settings.budgetThreshold)
      add(
        "Budget",
        "warning",
        `${p.name}: budget pressure`,
        `${p.budgetUsage.toFixed(1)}% consumed: $${(p.lifetimeCostCents / 100).toFixed(0)} recognized lifetime costs / $${(p.budgetCents / 100).toFixed(0)} approved budget. Threshold ${settings.budgetThreshold}%.`,
        `/projects/${p._id}`,
      );
    if (
      p.forecastMargin !== null &&
      p.forecastMargin < settings.marginThreshold
    )
      add(
        "Margin",
        "critical",
        `${p.name}: low forecast margin`,
        `${p.forecastMargin.toFixed(1)}% forecast margin. Contract $${p.contractedCents / 100}; completion costs $${p.forecastCostCents / 100}. Threshold ${settings.marginThreshold}%.`,
        `/projects/${p._id}`,
      );
  }
  if (tasks.length)
    add(
      "Tasks",
      "warning",
      `${tasks.length} overdue tasks`,
      `${tasks.length} unfinished tasks have a due date before today. Oldest: ${tasks.sort((a, b) => +a.dueDate - +b.dueDate)[0].title}.`,
      "/projects",
    );
  for (const e of people.filter((p) => p.allocation > 100))
    add(
      "Allocation",
      "warning",
      `${e.name} is overallocated`,
      `${e.allocation}% allocated across active project memberships against 100% available capacity.`,
      "/resources",
    );
  if (expenses.length)
    add(
      "Expenses",
      "warning",
      `${expenses.length} expenses await review`,
      `$${(sum(expenses, "amountCents") / 100).toFixed(0)} in pending expenses is excluded from recognized costs until approval.`,
      "/expenses",
    );
  if (invoices.length)
    add(
      "Invoices",
      "critical",
      `${invoices.length} overdue invoices`,
      `$${((sum(invoices, "totalCents") - sum(invoices, "paidCents")) / 100).toFixed(0)} outstanding on issued invoices with a due date before today.`,
      "/invoices",
    );
  const previous = new Date();
  previous.setUTCHours(0, 0, 0, 0);
  do {
    previous.setUTCDate(previous.getUTCDate() - 1);
  } while ([0, 6].includes(previous.getUTCDay()));
  const recorded = await Timesheet.distinct("employeeId", {
    ...w,
    date: previous,
  });
  const missing = people.filter(
    (p) =>
      p.active &&
      p.allocation > 0 &&
      !recorded.some((id) => String(id) === String(p._id)),
  );
  if (missing.length)
    add(
      "Timesheets",
      "warning",
      `${missing.length} delayed timesheets`,
      `${missing
        .map((p) => p.name)
        .slice(0, 4)
        .join(
          ", ",
        )}${missing.length > 4 ? " and others" : ""} have no entry for ${previous.toISOString().slice(0, 10)} (previous business day).`,
      "/timesheets",
    );
  return output;
}
