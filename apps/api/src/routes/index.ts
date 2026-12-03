import { Router } from "express";
import rateLimit from "express-rate-limit";
import { authenticate, permit } from "../middleware/auth.js";
import * as c from "../controllers/api.js";
export const router = Router();
const authLimit = rateLimit({
  windowMs: 15 * 60000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many sign-in attempts. Try again in 15 minutes." },
});
const demoLimit = rateLimit({
  windowMs: 15 * 60000,
  limit: 8,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    error:
      "Demo workspace limit reached. Reuse your existing workspace or try again later.",
  },
});
router.post("/auth/demo", demoLimit, c.startDemo);
router.post("/auth/login", authLimit, c.login);
router.use(authenticate);
router.get("/auth/me", c.me);
router.post("/auth/logout", c.logout);
router.post("/auth/role", c.switchRole);
router.post("/demo/reset", demoLimit, permit("owner"), c.reset);
router.get("/lookups", c.lookups);
router.get("/dashboard", permit("owner", "manager", "finance"), c.dashboard);
router.get("/analytics", permit("owner", "manager", "finance"), c.dashboard);
router.get("/alerts", permit("owner", "manager", "finance"), c.getAlerts);
router.get("/projects", c.listProjects);
router.post("/projects", permit("owner", "manager"), c.postProject);
router.get("/projects/:id", c.getProject);
router.patch("/projects/:id", permit("owner", "manager"), c.patchProject);
router.get(
  "/projects/:id/report",
  permit("owner", "manager", "finance"),
  c.report,
);
router.get("/employees", permit("owner", "manager", "finance"), c.getEmployees);
router.post("/employees", permit("owner", "finance"), (req, res) => {
  req.params.kind = "employees";
  return c.post(req, res);
});
router.get("/employees/:id/rates", permit("owner", "finance"), c.employeeRates);
router.post(
  "/employees/:id/rates",
  permit("owner", "finance"),
  c.employeeRates,
);
router.get("/invoices/:id", permit("owner", "finance"), c.invoiceDetail);
router.post(
  "/invoices/:id/:action",
  permit("owner", "finance"),
  (req, res, next) => {
    if (!["issue", "payments"].includes(String(req.params.action))) {
      res.status(404).json({ error: "Action not found" });
      return;
    }
    return c.invoiceAction(req, res).catch(next);
  },
);
router.patch("/employees/:id", permit("owner", "finance"), c.patchEmployee);
router.patch("/clients/:id", permit("owner", "finance"), c.patchClient);
router.get(
  "/clients/:id/summary",
  permit("owner", "finance", "manager"),
  c.clientSummary,
);
router.patch(
  "/:kind/:id/decision",
  (req, res, next) => {
    const kind = String(req.params.kind);
    if (!["timesheets", "expenses"].includes(kind)) {
      res.status(404).json({ error: "Resource not found" });
      return;
    }
    permit(
      ...(kind === "timesheets"
        ? (["owner", "manager"] as const)
        : (["owner", "finance"] as const)),
    )(req, res, next);
  },
  c.decision,
);
router.patch(
  "/:kind/:id",
  (req, res, next) => {
    if (!["tasks", "milestones"].includes(String(req.params.kind))) {
      res.status(404).json({ error: "Resource not found" });
      return;
    }
    if (req.params.kind === "milestones") {
      permit("owner", "manager")(req, res, next);
      return;
    }
    permit("owner", "manager", "employee")(req, res, next);
  },
  c.patchOperational,
);
router.get("/settings", c.settings);
router.patch("/settings", permit("owner"), c.settings);
router.get(
  "/:kind",
  (req, res, next) => {
    const kind = String(req.params.kind);
    const allowed =
      kind === "audit"
        ? ["owner", "finance"]
        : kind === "invoices" || kind === "clients"
          ? ["owner", "finance", "manager"]
          : kind === "tasks" || kind === "members" || kind === "milestones"
            ? ["owner", "manager", "finance"]
            : ["owner", "manager", "finance", "employee"];
    permit(...(allowed as any))(req, res, next);
  },
  c.list,
);
router.post(
  "/:kind",
  (req, res, next) => {
    const kind = String(req.params.kind);
    const allowed = ["timesheets", "expenses"].includes(kind)
      ? ["owner", "manager", "finance", "employee"]
      : ["invoices", "clients"].includes(kind)
        ? ["owner", "finance"]
        : ["tasks", "members", "milestones", "projects"].includes(kind)
          ? ["owner", "manager"]
          : [];
    permit(...(allowed as any))(req, res, next);
  },
  c.post,
);
