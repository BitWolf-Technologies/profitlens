import mongoose, { Schema } from "mongoose";
const oid = Schema.Types.ObjectId;
const ref = (name: string, required = true) => ({
  type: oid,
  ref: name,
  required,
});
const money = {
  type: Number,
  required: true,
  min: 0,
  max: 1_000_000_000,
  validate: Number.isSafeInteger,
};
const text = { type: String, required: true, trim: true, maxlength: 250 };
export const roles = ["owner", "manager", "employee", "finance"] as const;
export type Role = (typeof roles)[number];
function model(
  name: string,
  fields: Record<string, any>,
  indexes: [Record<string, any>, Record<string, any>?][] = [],
) {
  const schema = new Schema(
    { workspaceId: ref("Workspace"), ...fields },
    { timestamps: true, strict: "throw", versionKey: false },
  );
  schema.index({ workspaceId: 1, createdAt: -1 });
  for (const [keys, options] of indexes) schema.index(keys, options || {});
  return mongoose.models[name] || mongoose.model(name, schema);
}
export const Workspace = mongoose.model(
  "Workspace",
  new Schema(
    {
      name: text,
      demo: { type: Boolean, default: true },
      expiresAt: { type: Date, required: true },
      budgetThreshold: { type: Number, default: 80, min: 1, max: 100 },
      marginThreshold: { type: Number, default: 15, min: 0, max: 100 },
    },
    { timestamps: true },
  ),
);
export const User = model(
  "User",
  {
    name: text,
    email: { ...text, lowercase: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: roles, required: true },
    employeeId: ref("Employee", false),
  },
  [[{ workspaceId: 1, email: 1 }, { unique: true }]],
);
export const Session = model(
  "Session",
  {
    tokenHash: { type: String, required: true, unique: true },
    userId: ref("User"),
    csrf: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  [[{ expiresAt: 1 }, { expireAfterSeconds: 0 }]],
);
export const Employee = model(
  "Employee",
  {
    name: text,
    email: text,
    title: text,
    department: text,
    capacityMinutes: { type: Number, min: 60, max: 4800, default: 2400 },
    active: { type: Boolean, default: true },
    lock: { type: Number, default: 0 },
  },
  [[{ workspaceId: 1, email: 1 }, { unique: true }]],
);
export const Client = model(
  "Client",
  { name: text, contact: text, email: text, industry: text },
  [[{ workspaceId: 1, name: 1 }, { unique: true }]],
);
export const Project = model(
  "Project",
  {
    code: text,
    name: text,
    clientId: ref("Client"),
    managerId: ref("User"),
    type: {
      type: String,
      enum: ["Strategy", "Engineering", "Design", "Retainer"],
      required: true,
    },
    status: {
      type: String,
      enum: ["active", "completed", "on-hold"],
      default: "active",
    },
    startDate: { type: Date, required: true },
    deadline: { type: Date, required: true },
    contractedCents: money,
    completionBps: {
      type: Number,
      min: 0,
      max: 10000,
      required: true,
      validate: Number.isInteger,
    },
    recognitionDate: { type: Date, required: true },
    description: { type: String, maxlength: 2000, default: "" },
  },
  [
    [{ workspaceId: 1, code: 1 }, { unique: true }],
    [{ workspaceId: 1, clientId: 1 }],
  ],
);
export const ProjectMember = model(
  "ProjectMember",
  {
    projectId: ref("Project"),
    employeeId: ref("Employee"),
    allocationPercent: { type: Number, min: 1, max: 100, required: true },
  },
  [[{ workspaceId: 1, projectId: 1, employeeId: 1 }, { unique: true }]],
);
export const Task = model(
  "Task",
  {
    projectId: ref("Project"),
    employeeId: ref("Employee"),
    title: text,
    status: {
      type: String,
      enum: ["todo", "in-progress", "done"],
      default: "todo",
    },
    estimatedMinutes: { type: Number, min: 0, max: 100000, required: true },
    dueDate: { type: Date, required: true },
  },
  [[{ workspaceId: 1, projectId: 1, status: 1 }]],
);
export const Milestone = model("Milestone", {
  projectId: ref("Project"),
  title: text,
  dueDate: { type: Date, required: true },
  completed: { type: Boolean, default: false },
});
export const Budget = model(
  "Budget",
  { projectId: ref("Project"), labourCents: money, expenseCents: money },
  [[{ workspaceId: 1, projectId: 1 }, { unique: true }]],
);
export const CostRate = model(
  "CostRate",
  {
    employeeId: ref("Employee"),
    hourlyCents: money,
    effectiveFrom: { type: Date, required: true },
  },
  [[{ workspaceId: 1, employeeId: 1, effectiveFrom: -1 }, { unique: true }]],
);
const decision = {
  status: {
    type: String,
    enum: ["pending", "approved", "rejected"],
    default: "pending",
  },
  reviewedBy: ref("User", false),
  reviewedAt: Date,
  reason: { type: String, maxlength: 500, default: "" },
};
export const Timesheet = model(
  "Timesheet",
  {
    projectId: ref("Project"),
    taskId: ref("Task"),
    employeeId: ref("Employee"),
    date: { type: Date, required: true },
    minutes: {
      type: Number,
      min: 1,
      max: 1440,
      required: true,
      validate: Number.isInteger,
    },
    billable: { type: Boolean, required: true },
    note: { type: String, maxlength: 1000, default: "" },
    hourlyCostCents: { type: Number, min: 0 },
    costCents: { type: Number, min: 0, validate: Number.isSafeInteger },
    ...decision,
  },
  [
    [{ workspaceId: 1, projectId: 1, status: 1, date: 1 }],
    [{ workspaceId: 1, employeeId: 1, date: 1 }],
  ],
);
export const ExpenseCategory = model("ExpenseCategory", { name: text }, [
  [{ workspaceId: 1, name: 1 }, { unique: true }],
]);
export const Expense = model(
  "Expense",
  {
    projectId: ref("Project"),
    categoryId: ref("ExpenseCategory"),
    submittedBy: ref("User"),
    description: text,
    vendor: text,
    amountCents: money,
    date: { type: Date, required: true },
    receipt: {
      type: String,
      enum: ["fictional-receipt", "none"],
      default: "none",
    },
    ...decision,
  },
  [[{ workspaceId: 1, projectId: 1, status: 1, date: 1 }]],
);
export const Invoice = model(
  "Invoice",
  {
    projectId: ref("Project"),
    clientId: ref("Client"),
    number: text,
    issueDate: { type: Date, required: true },
    dueDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ["draft", "issued", "paid"],
      default: "draft",
    },
    totalCents: money,
    paidCents: { ...money, default: 0 },
  },
  [[{ workspaceId: 1, number: 1 }, { unique: true }]],
);
export const InvoiceItem = model("InvoiceItem", {
  invoiceId: ref("Invoice"),
  description: text,
  quantity: {
    type: Number,
    min: 1,
    max: 10000,
    required: true,
    validate: Number.isInteger,
  },
  unitCents: money,
  totalCents: money,
});
export const Payment = model(
  "Payment",
  {
    invoiceId: ref("Invoice"),
    amountCents: money,
    date: { type: Date, required: true },
    reference: text,
    simulated: { type: Boolean, default: true },
  },
  [[{ workspaceId: 1, invoiceId: 1, reference: 1 }, { unique: true }]],
);
export const AuditLog = model("AuditLog", {
  actorId: ref("User", false),
  action: text,
  entity: text,
  entityId: ref("Project", false),
  detail: { type: String, maxlength: 2000, default: "" },
});
export const Migration = mongoose.model(
  "Migration",
  new Schema({ version: { type: Number, unique: true }, appliedAt: Date }),
);
export const scopedModels = [
  User,
  Session,
  Employee,
  Client,
  Project,
  ProjectMember,
  Task,
  Milestone,
  Budget,
  CostRate,
  Timesheet,
  ExpenseCategory,
  Expense,
  Invoice,
  InvoiceItem,
  Payment,
  AuditLog,
];
