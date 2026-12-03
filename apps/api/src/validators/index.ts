import { z } from "zod";
export const id = z.string().regex(/^[a-f\d]{24}$/i, "Invalid record ID");
export const str = z.string().trim().min(1).max(250);
export const cents = z.number().int().min(0).max(100_000_000);
export const day = z.iso
  .date()
  .transform((s) => new Date(`${s}T00:00:00.000Z`));
const dates = <T extends { startDate: Date; deadline: Date }>(v: T) =>
  v.deadline >= v.startDate;
export const projectInput = z
  .object({
    name: str,
    code: str.max(25).regex(/^[A-Z0-9-]+$/),
    clientId: id,
    managerId: id,
    type: z.enum(["Strategy", "Engineering", "Design", "Retainer"]),
    startDate: day,
    deadline: day,
    contractedCents: cents,
    completionBps: z.number().int().min(0).max(10000),
    recognitionDate: day,
    labourCents: cents,
    expenseCents: cents,
    description: z.string().trim().max(2000).default(""),
    status: z.enum(["active", "completed", "on-hold"]).default("active"),
  })
  .strict()
  .refine(dates, {
    message: "Deadline must follow start date",
    path: ["deadline"],
  });
export const expenseInput = z
  .object({
    projectId: id,
    categoryId: id,
    description: str,
    vendor: str,
    amountCents: cents.refine((n) => n > 0),
    date: day,
    receipt: z.enum(["fictional-receipt", "none"]).default("none"),
  })
  .strict();
export const timeInput = z
  .object({
    projectId: id,
    taskId: id,
    date: day,
    minutes: z.number().int().min(1).max(1440),
    billable: z.boolean(),
    note: z.string().trim().max(1000).default(""),
  })
  .strict();
export const decisionInput = z
  .object({
    status: z.enum(["approved", "rejected"]),
    reason: z.string().trim().max(500).default(""),
  })
  .strict()
  .refine((v) => v.status !== "rejected" || v.reason.length > 0, {
    message: "Explain why this entry is rejected",
    path: ["reason"],
  });
export const taskInput = z
  .object({
    projectId: id,
    employeeId: id,
    title: str,
    status: z.enum(["todo", "in-progress", "done"]).default("todo"),
    estimatedMinutes: z.number().int().min(1).max(100000),
    dueDate: day,
  })
  .strict();
export const milestoneInput = z
  .object({
    projectId: id,
    title: str,
    dueDate: day,
    completed: z.boolean().default(false),
  })
  .strict();
export const memberInput = z
  .object({
    projectId: id,
    employeeId: id,
    allocationPercent: z.number().int().min(1).max(100),
  })
  .strict();
export const employeeInput = z
  .object({
    name: str,
    email: z.email().max(250),
    title: str,
    department: str,
    capacityMinutes: z.number().int().min(60).max(4800),
    hourlyCents: cents,
    effectiveFrom: day,
  })
  .strict();
export const clientInput = z
  .object({ name: str, contact: str, email: z.email().max(250), industry: str })
  .strict();
export const invoiceInput = z
  .object({
    projectId: id,
    number: str.max(40),
    issueDate: day,
    dueDate: day,
    items: z
      .array(
        z.object({
          description: str,
          quantity: z.number().int().min(1).max(1000),
          unitCents: cents,
        }),
      )
      .min(1)
      .max(30),
  })
  .strict()
  .refine((v) => v.dueDate >= v.issueDate, {
    message: "Due date must follow issue date",
    path: ["dueDate"],
  });
export const paymentInput = z
  .object({
    amountCents: cents.refine((v) => v > 0),
    date: day,
    reference: str,
  })
  .strict();
export const rateInput = z
  .object({ hourlyCents: cents, effectiveFrom: day })
  .strict();
export const settingsInput = z
  .object({
    budgetThreshold: z.number().int().min(1).max(100),
    marginThreshold: z.number().int().min(0).max(100),
  })
  .strict();
