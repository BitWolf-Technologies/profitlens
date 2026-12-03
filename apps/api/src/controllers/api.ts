import type { Request, Response } from "express";
import mongoose from "mongoose";
import bcrypt from "bcrypt";
import { z } from "zod";
import {
  User,
  Workspace,
  Session,
  Project,
  Employee,
  Client,
  Task,
  Milestone,
  ProjectMember,
  Timesheet,
  Expense,
  ExpenseCategory,
  Invoice,
  InvoiceItem,
  Payment,
  CostRate,
  AuditLog,
  roles,
} from "../models/index.js";
import {
  scope,
  createSession,
  cookieName,
  cookieOptions,
} from "../middleware/auth.js";
import {
  seedWorkspace,
  removeWorkspace,
  cleanupExpired,
  demoEmails,
} from "../db/seed.js";
import { ensure } from "../utils/errors.js";
import {
  analytics,
  alerts,
  dateRange,
  projectRows,
  resources,
} from "../services/analytics.js";
import * as op from "../services/operations.js";
import * as v from "../validators/index.js";
export async function startDemo(req: Request, res: Response) {
  ensure(
    process.env.DEMO_ENABLED === "true",
    403,
    "Public demonstration is disabled",
  );
  const { role } = z
    .object({ role: z.enum(roles).default("owner") })
    .strict()
    .parse(req.body);
  await cleanupExpired();
  ensure(
    (await Workspace.countDocuments({})) <
      Number(process.env.DEMO_MAX_WORKSPACES || 100),
    503,
    "Demo capacity reached. Please try again later.",
  );
  const { users } = await seedWorkspace();
  res.status(201).json(
    await createSession(
      res,
      users.find((u) => u.role === role),
    ),
  );
}
export async function login(req: Request, res: Response) {
  const data = z
    .object({
      workspaceId: v.id,
      email: z.email(),
      password: z.string().min(1).max(128),
    })
    .strict()
    .parse(req.body);
  const user = await User.findOne({
    workspaceId: data.workspaceId,
    email: data.email.toLowerCase(),
  }).select("+passwordHash");
  const valid = await bcrypt.compare(
    data.password,
    user?.passwordHash ||
      "$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6Ttxr1Y1A1Hyu80P3s5JIsvFwzG5u",
  );
  ensure(user && valid, 401, "Invalid workspace, email or password");
  const workspace = await Workspace.findOne({
    _id: data.workspaceId,
    expiresAt: { $gt: new Date() },
  });
  ensure(workspace, 401, "Workspace has expired");
  res.json(await createSession(res, user));
}
export async function me(req: Request, res: Response) {
  const user = await User.findOne({
    ...scope(req),
    _id: req.auth.userId,
  }).lean<any>();
  res.json({
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      employeeId: user.employeeId,
    },
    csrf: req.auth.csrf,
    workspaceId: req.auth.workspaceId,
    demo: req.auth.demo,
  });
}
export async function logout(req: Request, res: Response) {
  await Session.deleteOne({ _id: req.auth.sessionId, ...scope(req) });
  res.clearCookie(cookieName, cookieOptions()).json({ ok: true });
}
export async function switchRole(req: Request, res: Response) {
  ensure(
    req.auth.demo && process.env.DEMO_ENABLED === "true",
    403,
    "Role switching is restricted to demo workspaces",
  );
  const { role } = z
    .object({ role: z.enum(roles) })
    .strict()
    .parse(req.body);
  const user = await User.findOne({ ...scope(req), role });
  ensure(user, 404, "Demo role unavailable");
  await Session.updateOne(
    { _id: req.auth.sessionId, ...scope(req) },
    { $set: { userId: user._id } },
  );
  await op.audit(
    req,
    "demo.role-switched",
    "User",
    user._id,
    `Switched to fictional ${role} role`,
  );
  req.auth.userId = String(user._id);
  await me(req, res);
}
export async function reset(req: Request, res: Response) {
  ensure(
    req.auth.demo && process.env.DEMO_ENABLED === "true",
    403,
    "Only demo workspaces can reset",
  );
  z.object({ confirm: z.literal("RESET") }).parse(req.body);
  const { users } = await seedWorkspace();
  const payload = await createSession(res, users[0]);
  await removeWorkspace(req.auth.workspaceId);
  res.json(payload);
}
export async function lookups(req: Request, res: Response) {
  const employee = req.auth.role === "employee";
  const members = employee
    ? await ProjectMember.find({
        ...scope(req),
        employeeId: req.auth.employeeId,
      }).lean<any[]>()
    : [];
  const pscope = employee
    ? { _id: { $in: members.map((m) => m.projectId) } }
    : {};
  const [projects, clients, employees, users, tasks, categories] =
    await Promise.all([
      Project.find({ ...scope(req), ...pscope })
        .select("name code clientId")
        .lean(),
      employee ? [] : Client.find(scope(req)).select("name").lean(),
      Employee.find(scope(req)).select("name title").lean(),
      employee
        ? []
        : User.find({ ...scope(req), role: { $in: ["owner", "manager"] } })
            .select("name role")
            .lean(),
      Task.find({
        ...scope(req),
        ...(employee ? { employeeId: req.auth.employeeId } : {}),
      })
        .select("title projectId employeeId")
        .lean(),
      ExpenseCategory.find(scope(req)).lean(),
    ]);
  res.json({ projects, clients, employees, users, tasks, categories });
}
export async function dashboard(req: Request, res: Response) {
  res.json(await analytics(req.auth.workspaceId, dateRange(req)));
}
export async function getAlerts(req: Request, res: Response) {
  res.json(await alerts(req.auth.workspaceId));
}
export async function listProjects(req: Request, res: Response) {
  let rows: any[];
  if (req.auth.role === "employee") {
    const assigned = await ProjectMember.distinct("projectId", {
      ...scope(req),
      employeeId: req.auth.employeeId,
    });
    rows = await Project.find({ ...scope(req), _id: { $in: assigned } })
      .select(
        "name code type status deadline startDate completionBps description",
      )
      .lean();
  } else rows = await projectRows(req.auth.workspaceId, dateRange(req));
  res.json(
    pageArray(req, rows, [
      "name",
      "contractedCents",
      "margin",
      "budgetUsage",
      "deadline",
    ]),
  );
}
export function pageArray(req: Request, rows: any[], sorts: string[]) {
  const query = z
    .object({
      page: z.coerce.number().int().min(1).max(10000).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(10),
      q: z.string().max(150).default(""),
      sort: z.string().default(sorts[0]),
      order: z.enum(["asc", "desc"]).default("asc"),
      status: z.string().max(40).optional(),
    })
    .parse(req.query);
  let items = rows.filter(
    (r) =>
      (!query.status || r.status === query.status) &&
      [r.name, r.code, r.clientName, r.title]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query.q.toLowerCase()),
  );
  const key = sorts.includes(query.sort) ? query.sort : sorts[0];
  items = items.sort(
    (a, b) =>
      ((a[key] ?? "") > (b[key] ?? "")
        ? 1
        : (a[key] ?? "") < (b[key] ?? "")
          ? -1
          : 0) * (query.order === "asc" ? 1 : -1),
  );
  return {
    items: items.slice(
      (query.page - 1) * query.limit,
      query.page * query.limit,
    ),
    total: items.length,
    page: query.page,
    pages: Math.ceil(items.length / query.limit),
  };
}
export async function getProject(req: Request, res: Response) {
  const id = v.id.parse(req.params.id);
  const project = await op.assertProjectAccess(req, id);
  const [tasks, milestones, members, time] = await Promise.all([
    Task.find({ ...scope(req), projectId: id }).lean<any[]>(),
    Milestone.find({ ...scope(req), projectId: id }).lean(),
    ProjectMember.find({ ...scope(req), projectId: id }).lean(),
    Timesheet.aggregate([
      {
        $match: {
          workspaceId: new mongoose.Types.ObjectId(req.auth.workspaceId),
          projectId: new mongoose.Types.ObjectId(id),
          status: "approved",
        },
      },
      { $group: { _id: "$taskId", minutes: { $sum: "$minutes" } } },
    ]),
  ]);
  const taskRows = tasks.map((t) => ({
    ...t,
    actualMinutes:
      time.find((a) => String(a._id) === String(t._id))?.minutes || 0,
  }));
  if (req.auth.role === "employee")
    res.json({
      project: {
        _id: project._id,
        name: project.name,
        code: project.code,
        completionBps: project.completionBps,
        status: project.status,
        startDate: project.startDate,
        deadline: project.deadline,
        description: project.description,
      },
      tasks: taskRows,
      milestones,
      members,
    });
  else {
    const row = (await projectRows(req.auth.workspaceId)).find(
      (p) => String(p._id) === id,
    );
    res.json({ project: row, tasks: taskRows, milestones, members });
  }
}
export async function postProject(req: Request, res: Response) {
  res
    .status(201)
    .json(await op.createProject(req, v.projectInput.parse(req.body)));
}
export async function patchProject(req: Request, res: Response) {
  res.json(
    await op.updateProject(
      req,
      v.id.parse(req.params.id),
      v.projectInput.parse(req.body),
    ),
  );
}
export async function list(req: Request, res: Response) {
  const kind = String(req.params.kind);
  const models: any = {
    timesheets: Timesheet,
    expenses: Expense,
    invoices: Invoice,
    clients: Client,
    tasks: Task,
    milestones: Milestone,
    members: ProjectMember,
    audit: AuditLog,
  };
  const model = models[kind];
  ensure(model, 404, "Resource not found");
  const parsed = z
    .object({
      page: z.coerce.number().int().min(1).max(10000).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(10),
      projectId: v.id.optional(),
      status: z
        .enum([
          "pending",
          "approved",
          "rejected",
          "draft",
          "issued",
          "paid",
          "todo",
          "in-progress",
          "done",
        ])
        .optional(),
      q: z.string().max(150).default(""),
      sort: z
        .enum([
          "date",
          "createdAt",
          "amountCents",
          "name",
          "dueDate",
          "number",
          "minutes",
        ])
        .default("createdAt"),
      order: z.enum(["asc", "desc"]).default("desc"),
    })
    .parse(req.query);
  const filter: any = { ...scope(req) };
  if (parsed.projectId) {
    await op.assertProjectAccess(req, parsed.projectId);
    filter.projectId = parsed.projectId;
  }
  if (parsed.status) filter.status = parsed.status;
  if (req.auth.role === "employee") {
    ensure(
      ["timesheets", "expenses"].includes(kind),
      403,
      "Your role cannot access this resource",
    );
    if (kind === "timesheets") filter.employeeId = req.auth.employeeId;
    else filter.submittedBy = req.auth.userId;
  }
  const range = dateRange(req);
  if (range)
    filter[
      kind === "invoices"
        ? "issueDate"
        : kind === "clients" || kind === "audit"
          ? "createdAt"
          : "date"
    ] = range;
  if (parsed.q) {
    const escaped = parsed.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = (
      kind === "clients"
        ? ["name", "email", "industry"]
        : kind === "audit"
          ? ["action", "detail", "entity"]
          : kind === "invoices"
            ? ["number"]
            : kind === "timesheets"
              ? ["note"]
              : ["description", "vendor", "title"]
    ).map((key) => ({ [key]: { $regex: escaped, $options: "i" } }));
  }
  const [items, total] = await Promise.all([
    model
      .find(filter)
      .select(req.auth.role === "employee" ? "-costCents -hourlyCostCents" : "")
      .sort({ [parsed.sort]: parsed.order === "asc" ? 1 : -1, _id: 1 })
      .skip((parsed.page - 1) * parsed.limit)
      .limit(parsed.limit)
      .lean(),
    model.countDocuments(filter),
  ]);
  res.json({
    items,
    total,
    page: parsed.page,
    pages: Math.ceil(total / parsed.limit),
  });
}
export async function post(req: Request, res: Response) {
  const kind = String(req.params.kind);
  let item: any;
  switch (kind) {
    case "timesheets":
      item = await op.submitTime(req, v.timeInput.parse(req.body));
      break;
    case "expenses":
      item = await op.submitExpense(req, v.expenseInput.parse(req.body));
      break;
    case "invoices":
      item = await op.createInvoice(req, v.invoiceInput.parse(req.body));
      break;
    case "employees":
      item = await op.createEmployee(req, v.employeeInput.parse(req.body));
      break;
    case "tasks":
    case "milestones":
    case "members":
    case "clients":
      item = await op.createOperational(
        req,
        kind,
        {
          tasks: v.taskInput,
          milestones: v.milestoneInput,
          members: v.memberInput,
          clients: v.clientInput,
        }[kind].parse(req.body),
      );
      break;
    default:
      ensure(false, 404, "Resource not found");
  }
  res.status(201).json(item);
}
export async function decision(req: Request, res: Response) {
  const id = v.id.parse(req.params.id),
    data = v.decisionInput.parse(req.body);
  res.json(
    req.params.kind === "timesheets"
      ? await op.decideTime(req, id, data)
      : await op.decideExpense(req, id, data),
  );
}
export async function getEmployees(req: Request, res: Response) {
  res.json(
    pageArray(req, await resources(req.auth.workspaceId, dateRange(req)), [
      "name",
      "utilization",
      "allocation",
    ]),
  );
}
export async function employeeRates(req: Request, res: Response) {
  const id = v.id.parse(req.params.id);
  await op.related(Employee, id, req.auth.workspaceId);
  if (req.method === "GET") {
    res.json(
      await CostRate.find({ ...scope(req), employeeId: id })
        .sort({ effectiveFrom: -1 })
        .lean(),
    );
    return;
  }
  const data = v.rateInput.parse(req.body);
  const rate = await mongoose.connection.transaction(async () => {
    const created = await CostRate.create({
      ...scope(req),
      employeeId: id,
      ...data,
    });
    await op.audit(
      req,
      "cost-rate.created",
      "Employee",
      id,
      "Existing approved time retains its original cost snapshot",
    );
    return created;
  });
  res.status(201).json(rate);
}
export async function patchEmployee(req: Request, res: Response) {
  const id = v.id.parse(req.params.id);
  const data = z
    .object({ capacityMinutes: z.number().int().min(60).max(4800) })
    .strict()
    .parse(req.body);
  await mongoose.connection.transaction(async () => {
    const record = await Employee.findOneAndUpdate(
      { ...scope(req), _id: id },
      { $set: data },
      { new: true, runValidators: true },
    );
    ensure(record, 404, "Employee not found");
    await op.audit(
      req,
      "employee.capacity-updated",
      "Employee",
      id,
      `${data.capacityMinutes} weekly minutes`,
    );
  });
  res.json({ ok: true });
}
export async function patchClient(req: Request, res: Response) {
  const id = v.id.parse(req.params.id);
  const data = v.clientInput.parse(req.body);
  await mongoose.connection.transaction(async () => {
    const record = await Client.findOneAndUpdate(
      { ...scope(req), _id: id },
      { $set: data },
      { new: true, runValidators: true },
    );
    ensure(record, 404, "Client not found");
    await op.audit(req, "client.updated", "Client", id);
  });
  res.json({ ok: true });
}
export async function clientSummary(req: Request, res: Response) {
  const id = v.id.parse(req.params.id);
  await op.related(Client, id, req.auth.workspaceId);
  const projects = (await projectRows(req.auth.workspaceId)).filter(
    (p) => String(p.clientId) === id,
  );
  const invoices = await Invoice.find({
    ...scope(req),
    clientId: id,
    status: { $ne: "draft" },
  }).lean<any[]>();
  res.json({
    projects,
    outstandingCents: invoices.reduce(
      (sum, i) => sum + i.totalCents - i.paidCents,
      0,
    ),
    invoicedCents: invoices.reduce((sum, i) => sum + i.totalCents, 0),
    paidCents: invoices.reduce((sum, i) => sum + i.paidCents, 0),
  });
}
export async function patchOperational(req: Request, res: Response) {
  const kind = String(req.params.kind);
  const id = v.id.parse(req.params.id);
  const model = kind === "tasks" ? Task : Milestone;
  const data =
    kind === "tasks"
      ? z
          .object({ status: z.enum(["todo", "in-progress", "done"]) })
          .strict()
          .parse(req.body)
      : z.object({ completed: z.boolean() }).strict().parse(req.body);
  await mongoose.connection.transaction(async () => {
    const entry = await model.findOne({ ...scope(req), _id: id });
    ensure(entry, 404, "Record not found");
    if (req.auth.role === "employee")
      ensure(
        kind === "tasks" && String(entry.employeeId) === req.auth.employeeId,
        403,
        "You can only update your own tasks",
      );
    await model.updateOne(
      { ...scope(req), _id: id },
      { $set: data },
      { runValidators: true },
    );
    await op.audit(req, `${kind}.updated`, kind, id, JSON.stringify(data));
  });
  res.json({ ok: true });
}
export async function invoiceAction(req: Request, res: Response) {
  const id = v.id.parse(req.params.id);
  res.json(
    req.params.action === "issue"
      ? await op.issueInvoice(req, id)
      : await op.recordPayment(req, id, v.paymentInput.parse(req.body)),
  );
}
export async function invoiceDetail(req: Request, res: Response) {
  const id = v.id.parse(req.params.id);
  const invoice = await op.related(Invoice, id, req.auth.workspaceId);
  res.json({
    invoice,
    items: await InvoiceItem.find({ ...scope(req), invoiceId: id }).lean(),
    payments: await Payment.find({ ...scope(req), invoiceId: id }).lean(),
  });
}
export async function settings(req: Request, res: Response) {
  if (req.method === "PATCH") {
    const data = v.settingsInput.parse(req.body);
    await mongoose.connection.transaction(async () => {
      await Workspace.updateOne(
        { _id: req.auth.workspaceId },
        { $set: data },
        { runValidators: true },
      );
      await op.audit(
        req,
        "settings.updated",
        "Workspace",
        req.auth.workspaceId,
        JSON.stringify(data),
      );
    });
  }
  const workspace = await Workspace.findById(req.auth.workspaceId)
    .select("name budgetThreshold marginThreshold expiresAt")
    .lean();
  res.json({ workspace, demoEmails });
}
export async function report(req: Request, res: Response) {
  const id = v.id.parse(req.params.id);
  await op.assertProjectAccess(req, id);
  const row = (await projectRows(req.auth.workspaceId, dateRange(req))).find(
    (p) => String(p._id) === id,
  )!;
  const fields = [
    "code",
    "name",
    "clientName",
    "contractedCents",
    "earnedCents",
    "invoicedCents",
    "cashCents",
    "labourCents",
    "expenseCents",
    "grossProfitCents",
    "margin",
    "budgetCents",
    "budgetUsage",
    "forecastCostCents",
    "forecastMargin",
  ];
  const escape = (s: any) =>
    '"' +
    (typeof s === "string" && /^[=+\-@\t\r]/.test(s)
      ? "'" + s
      : String(s ?? "")
    ).replace(/"/g, '""') +
    '"';
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${row.code}-performance.csv"`,
  );
  res
    .type("text/csv")
    .send(
      "ProfitLens — Fictional performance report\r\nAmounts in USD cents; margins in percent. Period earned/cost/cash; lifetime contracted/budget/forecast.\r\nMetric,Value\r\n" +
        fields.map((f) => `${f},${escape(row[f])}`).join("\r\n"),
    );
}
