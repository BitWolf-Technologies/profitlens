import mongoose from "mongoose";
import bcrypt from "bcrypt";
import {
  Workspace,
  User,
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
  scopedModels,
} from "../models/index.js";
import { labourCost } from "../services/finance.js";
export const demoEmails = {
  owner: "alex@northstar.demo",
  manager: "maya@northstar.demo",
  employee: "jordan@northstar.demo",
  finance: "sam@northstar.demo",
};
export const dayOffset = (days: number) => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
};
const newId = () => new mongoose.Types.ObjectId();
let passwordHash: string | undefined;
export async function seedWorkspace() {
  passwordHash ||= await bcrypt.hash(
    process.env.DEMO_PASSWORD || "ProfitLens-Demo-2026!",
    12,
  );
  const workspace = await Workspace.create({
    name: "Northstar Studio",
    demo: true,
    expiresAt: new Date(Date.now() + 8 * 3600000),
  });
  const w = { workspaceId: workspace._id };
  try {
    const names = [
      "Alex Morgan",
      "Maya Chen",
      "Jordan Ellis",
      "Sam Rivera",
      "Priya Kapoor",
      "Owen Brooks",
      "Amara Okafor",
      "Lucas Martin",
      "Zara Ali",
      "Theo Bennett",
      "Isla Campbell",
      "Rafael Costa",
      "Nina Petrov",
      "Ethan Park",
      "Sofia Laurent",
      "Noah Williams",
      "Leila Hassan",
      "Felix Weber",
      "Chloe Nguyen",
      "Daniel Reed",
      "Ava Patel",
      "Hugo Silva",
      "Mila Novak",
      "Oliver Grant",
      "Aria Wilson",
    ];
    const employees = names.map((name, i) => ({
      _id: newId(),
      ...w,
      name,
      email:
        i < 4
          ? Object.values(demoEmails)[i]
          : `${name.toLowerCase().replace(" ", ".")}@northstar.demo`,
      title: [
        "Principal consultant",
        "Project director",
        "Product engineer",
        "Financial controller",
        "Product designer",
      ][i % 5],
      department: [
        "Strategy",
        "Operations",
        "Engineering",
        "Finance",
        "Design",
      ][i % 5],
      capacityMinutes: 2400,
      active: true,
    }));
    await Employee.insertMany(employees);
    const users = Object.entries(demoEmails).map(([role, email], i) => ({
      _id: newId(),
      ...w,
      name: names[i],
      email,
      passwordHash,
      role,
      employeeId: employees[i]._id,
    }));
    await User.insertMany(users);
    const clientNames = [
      "Atlas Commerce",
      "Meridian Health",
      "Verdant Energy",
      "Harbor & Co.",
      "Aster Finance",
      "Summit Logistics",
      "Luma Hospitality",
      "Fieldwork Foods",
      "Cobalt Systems",
      "Kinfolk Retail",
      "Pioneer Education",
      "Brio Mobility",
      "Canopy Ventures",
      "Orbit Media",
      "Tidal Architecture",
    ];
    const clients = clientNames.map((name, i) => ({
      _id: newId(),
      ...w,
      name,
      contact: [
        "Taylor Quinn",
        "Casey Reed",
        "Drew Hayes",
        "Robin Blake",
        "Jamie Lane",
      ][i % 5],
      email: `accounts@${name.toLowerCase().replace(/[^a-z]/g, "")}.example`,
      industry: [
        "Commerce",
        "Healthcare",
        "Energy",
        "Professional services",
        "Finance",
      ][i % 5],
    }));
    await Client.insertMany(clients);
    const projectNames = [
      "Commerce Replatform",
      "Patient Experience",
      "Grid Intelligence",
      "Brand Evolution",
      "Wealth Portal",
      "Fleet Operations",
      "Guest Experience",
      "Supply Chain Insight",
      "Cloud Modernization",
      "Retail Analytics",
      "Learning Platform",
      "Mobility Strategy",
      "Investor Portal",
      "Content Operations",
      "Design System",
    ];
    const projects = Array.from({ length: 30 }, (_, i) => ({
      _id: newId(),
      ...w,
      code: `NS-${String(i + 101)}`,
      name: `${clientNames[i % 15].split(" ")[0]} ${projectNames[i % 15]}${i >= 15 ? " · Phase II" : ""}`,
      clientId: clients[i % 15]._id,
      managerId: users[1]._id,
      type: ["Engineering", "Design", "Strategy", "Retainer"][i % 4],
      status: i % 9 === 7 ? "completed" : i % 13 === 12 ? "on-hold" : "active",
      startDate: dayOffset(-120 - i),
      deadline: dayOffset(i % 7 === 0 ? -12 : 35 + i * 3),
      contractedCents: i === 0 ? 48_000_000 : 3_000_000 + i * 415_000,
      completionBps:
        i === 0 ? 4000 : i % 9 === 7 ? 10000 : 3500 + (i % 6) * 1000,
      recognitionDate: dayOffset(-i % 20),
      description:
        i === 0
          ? "Our highest-value engagement. Senior engineering overruns are compressing margin. Review approved time and supplier costs before the next delivery milestone."
          : "A client engagement combining measurable outcomes, specialist delivery and careful financial oversight.",
    }));
    await Project.insertMany(projects);
    await Budget.insertMany(
      projects.map((p, i) => ({
        ...w,
        projectId: p._id,
        labourCents:
          i === 0
            ? 40_000_000
            : Math.round(p.contractedCents * (i % 8 === 0 ? 0.35 : 0.52)),
        expenseCents:
          i === 0 ? 6_000_000 : Math.round(p.contractedCents * 0.12),
      })),
    );
    const empFor = (p: number, t: number) =>
      p === 0 ? t % 5 : (p * 3 + t) % 25;
    await ProjectMember.insertMany(
      projects.flatMap((p, i) =>
        Array.from({ length: i === 0 ? 5 : 10 }, (_, j) => ({
          ...w,
          projectId: p._id,
          employeeId: employees[empFor(i, j)]._id,
          allocationPercent: 20 + (i % 3) * 10,
        })),
      ),
    );
    const tasks = projects.flatMap((p, i) =>
      Array.from({ length: 10 }, (_, j) => ({
        _id: newId(),
        ...w,
        projectId: p._id,
        employeeId: employees[empFor(i, j)]._id,
        title: [
          "Discovery & stakeholder interviews",
          "Architecture review",
          "Experience mapping",
          "Core implementation",
          "Integration development",
          "Data migration",
          "Accessibility audit",
          "Performance tuning",
          "Acceptance testing",
          "Delivery & handover",
        ][j],
        status: j < 4 ? "done" : j < 7 ? "in-progress" : "todo",
        estimatedMinutes: 1200 + j * 240,
        dueDate: dayOffset(j < 4 ? -20 : j < 7 ? -3 : 30 + j),
      })),
    );
    await Task.insertMany(tasks);
    await Milestone.insertMany(
      projects.flatMap((p) =>
        ["Discovery signed off", "Core delivery", "Launch readiness"].map(
          (title, j) => ({
            ...w,
            projectId: p._id,
            title,
            dueDate: dayOffset(-40 + j * 35),
            completed: j === 0,
          }),
        ),
      ),
    );
    const rates = employees.flatMap((e, i) => [
      {
        ...w,
        employeeId: e._id,
        hourlyCents: i < 5 ? 25000 + i * 2500 : 5500 + (i % 6) * 1200,
        effectiveFrom: dayOffset(-365),
      },
      {
        ...w,
        employeeId: e._id,
        hourlyCents: i < 5 ? 30000 + i * 2500 : 6500 + (i % 6) * 1200,
        effectiveFrom: dayOffset(-30),
      },
    ]);
    await CostRate.insertMany(rates);
    const times = Array.from({ length: 2000 }, (_, i) => {
      const p = i % 30,
        t = Math.floor(i / 30) % 10,
        e = empFor(p, t),
        date = dayOffset(-1 - Math.floor(i / 25));
      const hourly =
        rates[e * 2 + (date >= dayOffset(-30) ? 1 : 0)].hourlyCents;
      const minutes = p === 0 ? 480 : 90 + (i % 3) * 30;
      const status =
        i % 17 === 0 ? "pending" : i % 43 === 0 ? "rejected" : "approved";
      return {
        ...w,
        projectId: projects[p]._id,
        taskId: tasks[p * 10 + t]._id,
        employeeId: employees[e]._id,
        date,
        minutes,
        billable: i % 6 !== 0,
        note: [
          "Implementation and review",
          "Client workshop and follow-up",
          "Delivery quality checks",
          "Technical discovery",
        ][i % 4],
        status,
        ...(status === "approved"
          ? {
              hourlyCostCents: hourly,
              costCents: labourCost(minutes, hourly),
              reviewedBy: users[1]._id,
              reviewedAt: dayOffset(-1),
            }
          : {}),
      };
    });
    await Timesheet.insertMany(times);
    const categories = [
      "Software & subscriptions",
      "Specialist contractors",
      "Travel & workshops",
      "Cloud infrastructure",
      "Equipment",
      "Research & testing",
    ].map((name) => ({ _id: newId(), ...w, name }));
    await ExpenseCategory.insertMany(categories);
    await Expense.insertMany(
      Array.from({ length: 300 }, (_, i) => ({
        ...w,
        projectId: projects[i % 30]._id,
        categoryId: categories[i % 6]._id,
        submittedBy: users[i % 4]._id,
        description: [
          "Research panel recruitment",
          "Specialist security review",
          "Workshop travel",
          "Staging infrastructure",
          "Design software licence",
          "Usability study incentives",
        ][i % 6],
        vendor: [
          "Insight Collective",
          "Shield Advisory",
          "Railway Connect",
          "Nimbus Cloud",
          "Craft Software",
          "UserLab",
        ][i % 6],
        amountCents: i % 30 === 0 ? 325000 : 18000 + (i % 19) * 9700,
        date: dayOffset(-i % 75),
        receipt: i % 3 ? "fictional-receipt" : "none",
        status:
          i % 7 === 0 ? "pending" : i % 19 === 0 ? "rejected" : "approved",
        reviewedBy: users[3]._id,
        reviewedAt: dayOffset(-1),
      })),
    );
    const invoices = Array.from({ length: 100 }, (_, i) => {
      const totalCents = 350000 + (i % 17) * 75000;
      return {
        _id: newId(),
        ...w,
        projectId: projects[i % 30]._id,
        clientId: projects[i % 30].clientId,
        number: `NS-2026-${String(1001 + i)}`,
        issueDate: dayOffset(-65 + (i % 50)),
        dueDate: dayOffset(-35 + (i % 70)),
        status:
          i % 9 === 0
            ? "draft"
            : i % 4 === 0
              ? "issued"
              : i % 3 === 0
                ? "issued"
                : "paid",
        totalCents,
        paidCents:
          i % 9 === 0 || i % 4 === 0
            ? 0
            : i % 3 === 0
              ? Math.round(totalCents / 2)
              : totalCents,
      };
    });
    await Invoice.insertMany(invoices);
    await InvoiceItem.insertMany(
      invoices.map((i) => ({
        ...w,
        invoiceId: i._id,
        description: "Professional services · delivery milestone",
        quantity: 1,
        unitCents: i.totalCents,
        totalCents: i.totalCents,
      })),
    );
    await Payment.insertMany(
      invoices
        .filter((i) => i.paidCents > 0)
        .map((i, j) => ({
          ...w,
          invoiceId: i._id,
          amountCents: i.paidCents,
          date: dayOffset(-j % 30),
          reference: `SIM-${j + 1001}`,
          simulated: true,
        })),
    );
    await AuditLog.create({
      ...w,
      actorId: users[0]._id,
      action: "workspace.seeded",
      entity: "Workspace",
      detail:
        "15 clients · 25 employees · 30 projects · 300 tasks · 2,000 time entries · 300 expenses · 100 invoices. Fictional demo data.",
    });
    return { workspace, users };
  } catch (error) {
    await removeWorkspace(String(workspace._id));
    throw error;
  }
}
export async function removeWorkspace(workspaceId: string) {
  for (const model of scopedModels) await model.deleteMany({ workspaceId });
  await Workspace.deleteOne({ _id: workspaceId });
}
export async function cleanupExpired() {
  const workspaces = await Workspace.find({ expiresAt: { $lte: new Date() } })
    .select("_id")
    .lean();
  for (const w of workspaces) await removeWorkspace(String(w._id));
}
