import { beforeAll, afterAll, describe, it, expect } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import path from "node:path";
import { createApp } from "../apps/api/src/app.js";
import { connectDatabase } from "../apps/api/src/db/connection.js";
import { migrate } from "../apps/api/src/db/migrate.js";
import { seedWorkspace, dayOffset } from "../apps/api/src/db/seed.js";
import {
  Project,
  Timesheet,
  Expense,
  Employee,
  Client,
  Invoice,
  Task,
  AuditLog,
  Payment,
  Workspace,
  ProjectMember,
} from "../apps/api/src/models/index.js";
const app = createApp();
let mongo: MongoMemoryReplSet,
  owner: any,
  employee: any,
  manager: any,
  finance: any,
  foreign: any;
let a: any, empAgent: any, mgrAgent: any, finAgent: any, otherAgent: any;
let project: any, task: any, lookups: any;
const date = (n = 0) => dayOffset(n).toISOString().slice(0, 10);
const body = (agent: any, method: string, url: string, data: any, auth: any) =>
  agent[method](`/api${url}`).set("x-csrf-token", auth.csrf).send(data);
beforeAll(async () => {
  process.env.SESSION_SECRET =
    "test-secret-at-least-thirty-two-characters-long";
  process.env.DEMO_ENABLED = "true";
  process.env.MONGOMS_DOWNLOAD_DIR = path.resolve(".demo/mongodb");
  mongo = await MongoMemoryReplSet.create({
    binary: { version: "7.0.24" },
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });
  process.env.MONGODB_URI = mongo.getUri("profitlens-test");
  await connectDatabase();
  await migrate();
  a = request.agent(app);
  owner = (await a.post("/api/auth/demo").send({ role: "owner" }).expect(201))
    .body;
  const login = async (role: string) => {
    const agent = request.agent(app);
    const email = { employee: "jordan", manager: "maya", finance: "sam" }[role];
    const data = (
      await agent
        .post("/api/auth/login")
        .send({
          workspaceId: owner.workspaceId,
          email: `${email}@northstar.demo`,
          password: "ProfitLens-Demo-2026!",
        })
        .expect(200)
    ).body;
    return [agent, data];
  };
  [empAgent, employee] = await login("employee");
  [mgrAgent, manager] = await login("manager");
  [finAgent, finance] = await login("finance");
  const seeded = await seedWorkspace();
  otherAgent = request.agent(app);
  foreign = (
    await otherAgent
      .post("/api/auth/login")
      .send({
        workspaceId: String(seeded.workspace._id),
        email: "alex@northstar.demo",
        password: "ProfitLens-Demo-2026!",
      })
      .expect(200)
  ).body;
  lookups = (await a.get("/api/lookups")).body;
  project = await Project.findOne({
    workspaceId: owner.workspaceId,
    code: "NS-101",
  }).lean();
  task = await Task.findOne({
    workspaceId: owner.workspaceId,
    employeeId: employee.user.employeeId,
    projectId: project._id,
  }).lean();
});
afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});
describe("Authentication, tenant boundaries and authorization", () => {
  it("requires a server-side session", async () => {
    await request(app).get("/api/dashboard").expect(401);
  });
  it("uses HttpOnly, SameSite session cookies", async () => {
    const r = await request(app).post("/api/auth/login").send({
      workspaceId: owner.workspaceId,
      email: "alex@northstar.demo",
      password: "ProfitLens-Demo-2026!",
    });
    expect(r.headers["set-cookie"][0]).toContain("HttpOnly");
    expect(r.headers["set-cookie"][0]).toContain("SameSite=Lax");
  });
  it("rejects invalid credentials", async () => {
    await request(app)
      .post("/api/auth/login")
      .send({
        workspaceId: owner.workspaceId,
        email: "alex@northstar.demo",
        password: "wrong",
      })
      .expect(401);
  });
  it("rejects mutation without CSRF and foreign origins", async () => {
    await a.post("/api/expenses").send({}).expect(403);
    await a
      .post("/api/expenses")
      .set("Origin", "https://evil.example")
      .set("x-csrf-token", owner.csrf)
      .send({})
      .expect(403);
  });
  it("denies employee financial reads and finance approval writes", async () => {
    await empAgent.get("/api/dashboard").expect(403);
    await empAgent.get("/api/analytics").expect(403);
    await empAgent.get("/api/invoices").expect(403);
    await body(empAgent, "post", "/projects", {}, employee).expect(403);
    await body(mgrAgent, "post", "/invoices", {}, manager).expect(403);
    await body(
      finAgent,
      "patch",
      `/timesheets/${new mongoose.Types.ObjectId()}/decision`,
      { status: "approved" },
      finance,
    ).expect(403);
  });
  it("prevents cross-workspace reads, writes and references", async () => {
    await otherAgent.get(`/api/projects/${project._id}`).expect(404);
    await body(
      otherAgent,
      "patch",
      `/projects/${project._id}`,
      {},
      foreign,
    ).expect(400);
    await body(
      otherAgent,
      "post",
      "/expenses",
      {
        projectId: String(project._id),
        categoryId: lookups.categories[0]._id,
        description: "Foreign",
        vendor: "Vendor",
        amountCents: 100,
        date: date(),
      },
      foreign,
    ).expect(404);
  });
  it("does not leak cost snapshots or unassigned projects to employees", async () => {
    const r = await empAgent.get("/api/timesheets");
    expect(
      r.body.items.every(
        (t: any) =>
          String(t.employeeId) === employee.user.employeeId &&
          !("costCents" in t) &&
          !("hourlyCostCents" in t),
      ),
    ).toBe(true);
    const unassigned = await Project.findOne({
      workspaceId: owner.workspaceId,
      _id: {
        $nin: await ProjectMember.distinct("projectId", {
          workspaceId: owner.workspaceId,
          employeeId: employee.user.employeeId,
        }),
      },
    });
    if (unassigned)
      await empAgent.get(`/api/projects/${unassigned._id}`).expect(403);
  });
  it("handles invalid IDs and query injection", async () => {
    await a.get("/api/projects/not-an-id").expect(400);
    await a.get("/api/expenses?page=-1").expect(400);
    await a.get("/api/expenses?status[$ne]=approved").expect(200);
    await a.get("/api/projects?from=2026-99-99").expect(400);
  });
  it("seeds exact requested record counts in each workspace", async () => {
    for (const [model, n] of [
      [Client, 15],
      [Employee, 25],
      [Project, 30],
      [Task, 300],
      [Timesheet, 2000],
      [Expense, 300],
      [Invoice, 100],
    ] as const)
      expect(
        await model.countDocuments({ workspaceId: foreign.workspaceId }),
      ).toBe(n);
  });
  it("allows demo role switches only within the same workspace", async () => {
    const r = await body(
      otherAgent,
      "post",
      "/auth/role",
      { role: "employee" },
      foreign,
    ).expect(200);
    expect(r.body.workspaceId).toBe(foreign.workspaceId);
    expect(r.body.user.role).toBe("employee");
    await body(
      otherAgent,
      "post",
      "/auth/role",
      { role: "owner" },
      foreign,
    ).expect(200);
  });
});
describe("Financial approvals, historical costs and date filtering", () => {
  it("submits, approves and recognizes an expense exactly once", async () => {
    const before = (await a.get(`/api/projects/${project._id}`)).body.project;
    const created = await body(
      a,
      "post",
      "/expenses",
      {
        projectId: String(project._id),
        categoryId: lookups.categories[0]._id,
        description: "QA cost delta",
        vendor: "Fictional Advisory",
        amountCents: 12500,
        date: date(),
        receipt: "fictional-receipt",
      },
      owner,
    ).expect(201);
    const pending = (await a.get(`/api/projects/${project._id}`)).body.project;
    expect(pending.grossProfitCents).toBe(before.grossProfitCents);
    await body(
      mgrAgent,
      "patch",
      `/expenses/${created.body._id}/decision`,
      { status: "approved" },
      manager,
    ).expect(403);
    await body(
      a,
      "patch",
      `/expenses/${created.body._id}/decision`,
      { status: "approved" },
      owner,
    ).expect(200);
    const after = (await a.get(`/api/projects/${project._id}`)).body.project;
    expect(after.expenseCents - before.expenseCents).toBe(12500);
    expect(before.grossProfitCents - after.grossProfitCents).toBe(12500);
    await body(
      a,
      "patch",
      `/expenses/${created.body._id}/decision`,
      { status: "approved" },
      owner,
    ).expect(409);
    expect(
      await AuditLog.countDocuments({
        workspaceId: owner.workspaceId,
        entityId: created.body._id,
        action: "expense.approved",
      }),
    ).toBe(1);
  });
  it("requires rejection reasons and excludes rejected costs", async () => {
    const r = await body(
      a,
      "post",
      "/expenses",
      {
        projectId: String(project._id),
        categoryId: lookups.categories[0]._id,
        description: "Rejected test",
        vendor: "Vendor",
        amountCents: 100,
        date: date(),
      },
      owner,
    );
    await body(
      a,
      "patch",
      `/expenses/${r.body._id}/decision`,
      { status: "rejected" },
      owner,
    ).expect(400);
    await body(
      a,
      "patch",
      `/expenses/${r.body._id}/decision`,
      { status: "rejected", reason: "Duplicate receipt" },
      owner,
    ).expect(200);
  });
  it("snapshots the rate effective at work date and preserves it after new rates", async () => {
    const r = await body(
      empAgent,
      "post",
      "/timesheets",
      {
        projectId: String(project._id),
        taskId: String(task._id),
        date: date(-100),
        minutes: 17,
        billable: true,
        note: "Historical rate verification",
      },
      employee,
    ).expect(201);
    await body(
      empAgent,
      "patch",
      `/timesheets/${r.body._id}/decision`,
      { status: "approved" },
      employee,
    ).expect(403);
    const approved = await body(
      mgrAgent,
      "patch",
      `/timesheets/${r.body._id}/decision`,
      { status: "approved" },
      manager,
    ).expect(200);
    expect(approved.body.hourlyCostCents).toBe(30000);
    expect(approved.body.costCents).toBe(8500);
    await body(
      a,
      "post",
      `/employees/${employee.user.employeeId}/rates`,
      { hourlyCents: 99999, effectiveFrom: date(-99) },
      owner,
    ).expect(201);
    const stored = await Timesheet.findById(r.body._id);
    expect(stored!.costCents).toBe(8500);
    await body(
      mgrAgent,
      "patch",
      `/timesheets/${r.body._id}/decision`,
      { status: "approved" },
      manager,
    ).expect(409);
  });
  it("rolls back approval without a historical cost rate", async () => {
    const r = await body(
      empAgent,
      "post",
      "/timesheets",
      {
        projectId: String(project._id),
        taskId: String(task._id),
        date: date(-500),
        minutes: 60,
        billable: false,
        note: "No covering rate",
      },
      employee,
    ).expect(201);
    await body(
      a,
      "patch",
      `/timesheets/${r.body._id}/decision`,
      { status: "approved" },
      owner,
    ).expect(422);
    expect((await Timesheet.findById(r.body._id))!.status).toBe("pending");
    expect(
      await AuditLog.countDocuments({
        entityId: r.body._id,
        action: "timesheet.approved",
      }),
    ).toBe(0);
  });
  it("rejects foreign tasks, future time, excess daily hours and negative money", async () => {
    await body(
      empAgent,
      "post",
      "/timesheets",
      {
        projectId: String(project._id),
        taskId: lookups.tasks.find(
          (t: any) => t.employeeId !== employee.user.employeeId,
        )._id,
        date: date(-100),
        minutes: 60,
        billable: true,
      },
      employee,
    ).expect(400);
    await body(
      empAgent,
      "post",
      "/timesheets",
      {
        projectId: String(project._id),
        taskId: String(task._id),
        date: date(1),
        minutes: 60,
        billable: true,
      },
      employee,
    ).expect(400);
    await body(
      empAgent,
      "post",
      "/timesheets",
      {
        projectId: String(project._id),
        taskId: String(task._id),
        date: date(-100),
        minutes: 1440,
        billable: true,
      },
      employee,
    ).expect(409);
    await body(
      a,
      "post",
      "/expenses",
      {
        projectId: String(project._id),
        categoryId: lookups.categories[0]._id,
        description: "Bad",
        vendor: "Bad",
        amountCents: -1,
        date: date(),
      },
      owner,
    ).expect(400);
  });
  it("derives revenue from stored certificate data and filters dates inclusively", async () => {
    const all = (await a.get("/api/dashboard")).body;
    const expected = all.projects.reduce(
      (n: number, p: any) =>
        n + Math.round((p.contractedCents * p.completionBps) / 10000),
      0,
    );
    expect(all.totals.earnedCents).toBe(expected);
    const outside = (
      await a.get(`/api/dashboard?from=${date(-1000)}&to=${date(-900)}`)
    ).body;
    expect(outside.totals.earnedCents).toBe(0);
    expect(outside.totals.margin).toBeNull();
    expect(outside.totals.cashCents).toBe(0);
    expect(outside.totals.contractedCents).toBe(all.totals.contractedCents);
    expect(outside.projects[0].forecastCostCents).toBe(
      all.projects[0].forecastCostCents,
    );
    const one = (await a.get(`/api/dashboard?from=${date()}&to=${date()}`))
      .body;
    expect(one.totals.expenseCents).toBeGreaterThanOrEqual(12500);
    await a.get(`/api/dashboard?from=${date()}&to=${date(-1)}`).expect(400);
  });
  it("produces transparent alerts and a downloadable stored-data report", async () => {
    const alerts = await a.get("/api/alerts").expect(200);
    expect(alerts.body.some((a: any) => a.type === "Margin")).toBe(true);
    expect(alerts.body.every((a: any) => a.detail.length > 30)).toBe(true);
    const report = await a
      .get(`/api/projects/${project._id}/report`)
      .expect(200);
    expect(report.headers["content-type"]).toContain("text/csv");
    expect(report.text).toContain("grossProfitCents");
    expect(report.text).toContain("NS-101");
  });
});
describe("Operational CRUD, invoices, atomic payment and reset", () => {
  it('reconciles half-cent certificate rounding between trends and summary totals',async()=>{
    const p=await Project.findOne({workspaceId:foreign.workspaceId});
    const original={contractedCents:p!.contractedCents,completionBps:p!.completionBps};
    try{await Project.updateOne({_id:p!._id},{$set:{contractedCents:1,completionBps:5000}});
      const d=(await otherAgent.get('/api/dashboard').expect(200)).body;
      expect(d.trend.reduce((n:number,t:any)=>n+t.earnedCents,0)).toBe(d.totals.earnedCents);
    }finally{await Project.updateOne({_id:p!._id},{$set:original});}
  });
  it('calculates end-only historical capacity and client balances from stored records',async()=>{
    const result=(await a.get(`/api/employees?to=${date(-40)}`).expect(200)).body;
    expect(result.items.some((e:any)=>e.minutes>0&&e.periodCapacityMinutes>0)).toBe(true);
    const summary=(await a.get(`/api/clients/${project.clientId}/summary`).expect(200)).body;
    const invoices=await Invoice.find({workspaceId:owner.workspaceId,clientId:project.clientId,status:{$ne:'draft'}}).lean<any[]>();
    expect(summary.outstandingCents).toBe(invoices.reduce((n,i)=>n+i.totalCents-i.paidCents,0));
    await otherAgent.get(`/api/clients/${project.clientId}/summary`).expect(404);
  });
  it('does not mark projects due today overdue',async()=>{
    const p=await Project.findOne({workspaceId:foreign.workspaceId,code:'NS-102'});
    const original=p!.deadline;
    try{await Project.updateOne({_id:p!._id},{$set:{deadline:dayOffset(0)}});
      const d=(await otherAgent.get('/api/dashboard').expect(200)).body;
      expect(d.totals.overdueProjects).toBe(await Project.countDocuments({workspaceId:foreign.workspaceId,status:'active',deadline:{$lt:dayOffset(0)}}));
    }finally{await Project.updateOne({_id:p!._id},{$set:{deadline:original}});}
  });
  it("creates and edits client, employee capacity and project budget", async () => {
    const c = await body(
      a,
      "post",
      "/clients",
      {
        name: "QA Studio",
        contact: "Casey",
        email: "qa@example.test",
        industry: "Testing",
      },
      owner,
    ).expect(201);
    await body(
      a,
      "patch",
      `/clients/${c.body._id}`,
      {
        name: "QA Studio Revised",
        contact: "Casey",
        email: "qa@example.test",
        industry: "Testing",
      },
      owner,
    ).expect(200);
    const e = await body(
      a,
      "post",
      "/employees",
      {
        name: "QA Engineer",
        email: "engineer@example.test",
        title: "Engineer",
        department: "Quality",
        capacityMinutes: 2400,
        hourlyCents: 9000,
        effectiveFrom: date(-1),
      },
      owner,
    ).expect(201);
    await body(
      a,
      "patch",
      `/employees/${e.body._id}`,
      { capacityMinutes: 1800 },
      owner,
    ).expect(200);
    const data = {
      name: "Quality Program",
      code: "QA-001",
      clientId: c.body._id,
      managerId: lookups.users[0]._id,
      type: "Engineering",
      startDate: date(),
      deadline: date(30),
      contractedCents: 1000000,
      completionBps: 2500,
      recognitionDate: date(),
      labourCents: 500000,
      expenseCents: 100000,
    };
    const p = await body(mgrAgent, "post", "/projects", data, manager).expect(
      201,
    );
    await body(
      a,
      "patch",
      `/projects/${p.body._id}`,
      { ...data, completionBps: 5000 },
      owner,
    ).expect(200);
    await body(
      mgrAgent,
      "post",
      "/members",
      { projectId: p.body._id, employeeId: e.body._id, allocationPercent: 50 },
      manager,
    ).expect(201);
    const t = await body(
      mgrAgent,
      "post",
      "/tasks",
      {
        projectId: p.body._id,
        employeeId: e.body._id,
        title: "Integration verification",
        estimatedMinutes: 480,
        dueDate: date(7),
      },
      manager,
    ).expect(201);
    await body(
      mgrAgent,
      "patch",
      `/tasks/${t.body._id}`,
      { status: "done" },
      manager,
    ).expect(200);
    const m = await body(
      mgrAgent,
      "post",
      "/milestones",
      { projectId: p.body._id, title: "Launch", dueDate: date(30) },
      manager,
    ).expect(201);
    await body(
      mgrAgent,
      "patch",
      `/milestones/${m.body._id}`,
      { completed: true },
      manager,
    ).expect(200);
  });
  it("enforces unique indexes and validates invoice dates", async () => {
    await body(
      a,
      "post",
      "/clients",
      {
        name: "Atlas Commerce",
        contact: "Casey",
        email: "test@example.test",
        industry: "Test",
      },
      owner,
    ).expect(409);
    await body(
      a,
      "post",
      "/invoices",
      {
        projectId: String(project._id),
        number: "BAD-DATES",
        issueDate: date(),
        dueDate: date(-1),
        items: [{ description: "Test", quantity: 1, unitCents: 100 }],
      },
      owner,
    ).expect(400);
  });
  it("issues invoices and prevents concurrent overpayment, including rollback", async () => {
    const r = await body(
      finAgent,
      "post",
      "/invoices",
      {
        projectId: String(project._id),
        number: "QA-INVOICE-1",
        issueDate: date(),
        dueDate: date(10),
        items: [
          { description: "QA service", quantity: 2, unitCents: 10000 },
          { description: "Review", quantity: 1, unitCents: 5000 },
        ],
      },
      finance,
    ).expect(201);
    expect(r.body.totalCents).toBe(25000);
    await body(
      finAgent,
      "post",
      `/invoices/${r.body._id}/payments`,
      { amountCents: 100, date: date(), reference: "DRAFT" },
      finance,
    ).expect(409);
    await body(
      finAgent,
      "post",
      `/invoices/${r.body._id}/issue`,
      {},
      finance,
    ).expect(200);
    const results = await Promise.all([
      body(
        finAgent,
        "post",
        `/invoices/${r.body._id}/payments`,
        { amountCents: 20000, date: date(), reference: "RACE-A" },
        finance,
      ),
      body(
        finAgent,
        "post",
        `/invoices/${r.body._id}/payments`,
        { amountCents: 20000, date: date(), reference: "RACE-B" },
        finance,
      ),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await Invoice.findById(r.body._id))!.paidCents).toBe(20000);
    await body(
      finAgent,
      "post",
      `/invoices/${r.body._id}/payments`,
      { amountCents: 5000, date: date(), reference: "FINAL" },
      finance,
    ).expect(200);
    expect((await Invoice.findById(r.body._id))!.status).toBe("paid");
    expect(await Payment.countDocuments({ invoiceId: r.body._id })).toBe(2);
  });
  it("rolls back duplicate payment references without changing balance", async () => {
    const r = await body(
      a,
      "post",
      "/invoices",
      {
        projectId: String(project._id),
        number: "QA-INVOICE-2",
        issueDate: date(),
        dueDate: date(5),
        items: [{ description: "Test", quantity: 1, unitCents: 10000 }],
      },
      owner,
    );
    await body(a, "post", `/invoices/${r.body._id}/issue`, {}, owner);
    await body(
      a,
      "post",
      `/invoices/${r.body._id}/payments`,
      { amountCents: 1000, date: date(), reference: "DUP" },
      owner,
    ).expect(200);
    await body(
      a,
      "post",
      `/invoices/${r.body._id}/payments`,
      { amountCents: 1000, date: date(), reference: "DUP" },
      owner,
    ).expect(409);
    expect((await Invoice.findById(r.body._id))!.paidCents).toBe(1000);
  });
  it("supports search, sorting and pagination", async () => {
    const r = await a
      .get("/api/projects?q=Atlas&limit=1&sort=contractedCents&order=desc")
      .expect(200);
    expect(r.body.total).toBe(2);
    expect(r.body.items).toHaveLength(1);
    expect(r.body.items[0].code).toBe("NS-101");
    await a.get("/api/expenses?q=[.*").expect(200);
  });
  it("updates warning thresholds with owner-only authorization", async () => {
    await body(
      finAgent,
      "patch",
      "/settings",
      { budgetThreshold: 70, marginThreshold: 20 },
      finance,
    ).expect(403);
    await body(
      a,
      "patch",
      "/settings",
      { budgetThreshold: 70, marginThreshold: 20 },
      owner,
    ).expect(200);
    expect((await Workspace.findById(owner.workspaceId))!.budgetThreshold).toBe(
      70,
    );
  });
  it("resets only the current workspace and invalidates its old sessions", async () => {
    await body(
      empAgent,
      "post",
      "/demo/reset",
      { confirm: "RESET" },
      employee,
    ).expect(403);
    await body(a, "post", "/demo/reset", { confirm: "wrong" }, owner).expect(
      400,
    );
    const reset = await body(
      otherAgent,
      "post",
      "/demo/reset",
      { confirm: "RESET" },
      foreign,
    ).expect(200);
    expect(reset.body.workspaceId).not.toBe(foreign.workspaceId);
    expect(await Workspace.exists({ _id: foreign.workspaceId })).toBeNull();
    expect(
      await Project.countDocuments({ workspaceId: owner.workspaceId }),
    ).toBe(31);
    await a.get("/api/auth/me").expect(200);
  });
});
