import mongoose from "mongoose";
import type { Request } from "express";
import {
  AuditLog,
  Budget,
  Client,
  CostRate,
  Employee,
  Expense,
  ExpenseCategory,
  Invoice,
  InvoiceItem,
  Milestone,
  Payment,
  Project,
  ProjectMember,
  Task,
  Timesheet,
  User,
} from "../models/index.js";
import { ensure } from "../utils/errors.js";
import { labourCost } from "./finance.js";
import { scope } from "../middleware/auth.js";
export async function related(model: any, id: string, workspaceId: string) {
  const doc = await model.findOne({ _id: id, workspaceId });
  ensure(doc, 404, "Related record was not found in your workspace");
  return doc;
}
export async function audit(
  req: Request,
  action: string,
  entity: string,
  entityId: any,
  detail = "",
) {
  await AuditLog.create({
    ...scope(req),
    actorId: req.auth.userId,
    action,
    entity,
    entityId,
    detail,
  });
}
export async function assertProjectAccess(req: Request, projectId: string) {
  const project = await related(Project, projectId, req.auth.workspaceId);
  if (req.auth.role === "employee")
    ensure(
      await ProjectMember.exists({
        ...scope(req),
        projectId,
        employeeId: req.auth.employeeId,
      }),
      403,
      "You are not assigned to this project",
    );
  return project;
}
export async function createProject(req: Request, data: any) {
  return mongoose.connection.transaction(async () => {
    await related(Client, data.clientId, req.auth.workspaceId);
    const manager = await related(User, data.managerId, req.auth.workspaceId);
    ensure(
      ["owner", "manager"].includes(manager.role),
      400,
      "Choose a project manager",
    );
    const { labourCents, expenseCents, ...fields } = data;
    const project = await Project.create({ ...scope(req), ...fields });
    await Budget.create({
      ...scope(req),
      projectId: project._id,
      labourCents,
      expenseCents,
    });
    await audit(req, "project.created", "Project", project._id);
    return project;
  });
}
export async function updateProject(req: Request, id: string, data: any) {
  return mongoose.connection.transaction(async () => {
    await related(Client, data.clientId, req.auth.workspaceId);
    const manager = await related(User, data.managerId, req.auth.workspaceId);
    ensure(
      ["owner", "manager"].includes(manager.role),
      400,
      "Choose a project manager",
    );
    const { labourCents, expenseCents, ...fields } = data;
    const project = await Project.findOneAndUpdate(
      { ...scope(req), _id: id },
      { $set: fields },
      { new: true, runValidators: true },
    );
    ensure(project, 404, "Project not found");
    await Budget.updateOne(
      { ...scope(req), projectId: id },
      { $set: { labourCents, expenseCents } },
      { upsert: true, runValidators: true },
    );
    await audit(
      req,
      "project.updated",
      "Project",
      id,
      "Contract, certified completion, dates and budget reviewed",
    );
    return project;
  });
}
export async function submitTime(req: Request, data: any) {
  return mongoose.connection.transaction(async () => {
    await assertProjectAccess(req, data.projectId);
    const task = await related(Task, data.taskId, req.auth.workspaceId);
    ensure(
      String(task.projectId) === data.projectId &&
        String(task.employeeId) === req.auth.employeeId,
      400,
      "Select one of your own assigned tasks in this project",
    );
    ensure(
      data.date <= new Date(),
      400,
      "Time cannot be submitted for a future date",
    );
    await Employee.updateOne(
      { ...scope(req), _id: req.auth.employeeId },
      { $inc: { lock: 1 } },
    );
    const existing = await Timesheet.find({
      ...scope(req),
      employeeId: req.auth.employeeId,
      date: data.date,
      status: { $ne: "rejected" },
    }).lean<any[]>();
    ensure(
      existing.reduce((n, t) => n + t.minutes, 0) + data.minutes <= 1440,
      409,
      "Daily total cannot exceed 24 hours",
    );
    const entry = await Timesheet.create({
      ...scope(req),
      ...data,
      employeeId: req.auth.employeeId,
    });
    await audit(req, "timesheet.submitted", "Timesheet", entry._id);
    return entry;
  });
}
export async function decideTime(req: Request, id: string, data: any) {
  return mongoose.connection.transaction(async () => {
    const entry = await Timesheet.findOne({
      ...scope(req),
      _id: id,
      status: "pending",
    });
    ensure(entry, 409, "Only pending timesheets can be reviewed");
    let snapshot = {};
    if (data.status === "approved") {
      const rate = await CostRate.findOne({
        ...scope(req),
        employeeId: entry.employeeId,
        effectiveFrom: { $lte: entry.date },
      }).sort({ effectiveFrom: -1 });
      ensure(rate, 422, "No historical cost rate covers the work date");
      snapshot = {
        hourlyCostCents: rate.hourlyCents,
        costCents: labourCost(entry.minutes, rate.hourlyCents),
      };
    }
    const updated = await Timesheet.findOneAndUpdate(
      { ...scope(req), _id: id, status: "pending" },
      {
        $set: {
          ...data,
          ...snapshot,
          reviewedBy: req.auth.userId,
          reviewedAt: new Date(),
        },
      },
      { new: true, runValidators: true },
    );
    ensure(updated, 409, "This entry has already been reviewed");
    await audit(
      req,
      `timesheet.${data.status}`,
      "Timesheet",
      id,
      `${entry.minutes} minutes; historical rate snapshot applied on approval`,
    );
    return updated;
  });
}
export async function submitExpense(req: Request, data: any) {
  return mongoose.connection.transaction(async () => {
    await assertProjectAccess(req, data.projectId);
    await related(ExpenseCategory, data.categoryId, req.auth.workspaceId);
    ensure(
      data.date <= new Date(),
      400,
      "Expense date cannot be in the future",
    );
    const expense = await Expense.create({
      ...scope(req),
      ...data,
      submittedBy: req.auth.userId,
    });
    await audit(
      req,
      "expense.submitted",
      "Expense",
      expense._id,
      `${data.amountCents} USD cents, pending recognition`,
    );
    return expense;
  });
}
export async function decideExpense(req: Request, id: string, data: any) {
  return mongoose.connection.transaction(async () => {
    const entry = await Expense.findOneAndUpdate(
      { ...scope(req), _id: id, status: "pending" },
      {
        $set: { ...data, reviewedBy: req.auth.userId, reviewedAt: new Date() },
      },
      { new: true, runValidators: true },
    );
    ensure(entry, 409, "Only pending expenses can be reviewed");
    await audit(
      req,
      `expense.${data.status}`,
      "Expense",
      id,
      `${entry.amountCents} USD cents; ${data.reason}`,
    );
    return entry;
  });
}
export async function createEmployee(req: Request, data: any) {
  return mongoose.connection.transaction(async () => {
    const { hourlyCents, effectiveFrom, ...fields } = data;
    const employee = await Employee.create({ ...scope(req), ...fields });
    await CostRate.create({
      ...scope(req),
      employeeId: employee._id,
      hourlyCents,
      effectiveFrom,
    });
    await audit(req, "employee.created", "Employee", employee._id);
    return employee;
  });
}
export async function createInvoice(req: Request, data: any) {
  return mongoose.connection.transaction(async () => {
    const project = await related(
      Project,
      data.projectId,
      req.auth.workspaceId,
    );
    const { items, ...fields } = data;
    const totalCents = items.reduce(
      (n: number, i: any) => n + i.quantity * i.unitCents,
      0,
    );
    ensure(
      Number.isSafeInteger(totalCents) &&
        totalCents > 0 &&
        totalCents <= 1_000_000_000,
      400,
      "Invoice total must be between $0.01 and $10,000,000",
    );
    const invoice = await Invoice.create({
      ...scope(req),
      ...fields,
      clientId: project.clientId,
      totalCents,
      paidCents: 0,
      status: "draft",
    });
    await InvoiceItem.insertMany(
      items.map((i: any) => ({
        ...scope(req),
        ...i,
        invoiceId: invoice._id,
        totalCents: i.quantity * i.unitCents,
      })),
    );
    await audit(
      req,
      "invoice.created",
      "Invoice",
      invoice._id,
      `Draft ${invoice.number}; ${totalCents} USD cents`,
    );
    return invoice;
  });
}
export async function issueInvoice(req: Request, id: string) {
  return mongoose.connection.transaction(async () => {
    const invoice = await Invoice.findOneAndUpdate(
      { ...scope(req), _id: id, status: "draft" },
      { $set: { status: "issued" } },
      { new: true },
    );
    ensure(invoice, 409, "Only draft invoices can be issued");
    await audit(
      req,
      "invoice.issued",
      "Invoice",
      id,
      "Simulated issue only. No email sent.",
    );
    return invoice;
  });
}
export async function recordPayment(req: Request, id: string, data: any) {
  return mongoose.connection.transaction(async () => {
    ensure(
      data.date <= new Date(),
      400,
      "Payment cannot be dated in the future",
    );
    const invoice = await Invoice.findOneAndUpdate(
      {
        ...scope(req),
        _id: id,
        status: "issued",
        $expr: {
          $gte: [
            { $subtract: ["$totalCents", "$paidCents"] },
            data.amountCents,
          ],
        },
      },
      { $inc: { paidCents: data.amountCents } },
      { new: true, runValidators: true },
    );
    ensure(
      invoice,
      409,
      "Payment exceeds the outstanding balance or invoice is not issued",
    );
    ensure(
      data.date >= invoice.issueDate,
      400,
      "Payment cannot precede invoice issue date",
    );
    await Payment.create({
      ...scope(req),
      ...data,
      invoiceId: id,
      simulated: true,
    });
    if (invoice.paidCents === invoice.totalCents) {
      invoice.status = "paid";
      await invoice.save();
    }
    await audit(
      req,
      "payment.recorded",
      "Invoice",
      id,
      `Simulated collection of ${data.amountCents} USD cents`,
    );
    return invoice;
  });
}
export async function createOperational(req: Request, kind: string, data: any) {
  return mongoose.connection.transaction(async () => {
    let entry: any;
    if (kind === "tasks" || kind === "members") {
      await related(Project, data.projectId, req.auth.workspaceId);
      await related(Employee, data.employeeId, req.auth.workspaceId);
      if (kind === "tasks")
        ensure(
          await ProjectMember.exists({
            ...scope(req),
            projectId: data.projectId,
            employeeId: data.employeeId,
          }),
          400,
          "Assign the employee to this project first",
        );
      entry =
        kind === "tasks"
          ? await Task.create({ ...scope(req), ...data })
          : await ProjectMember.findOneAndUpdate(
              {
                ...scope(req),
                projectId: data.projectId,
                employeeId: data.employeeId,
              },
              { $set: data },
              { upsert: true, new: true, runValidators: true },
            );
    } else if (kind === "milestones") {
      await related(Project, data.projectId, req.auth.workspaceId);
      entry = await Milestone.create({ ...scope(req), ...data });
    } else entry = await Client.create({ ...scope(req), ...data });
    await audit(req, `${kind}.saved`, kind, entry._id);
    return entry;
  });
}
