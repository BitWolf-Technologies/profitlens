"use client";
import { createContext, useContext, useState, useRef, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import {
  Focus,
  LayoutDashboard,
  FolderKanban,
  Users,
  Clock3,
  Receipt,
  Building2,
  FileText,
  ChartNoAxesCombined,
  TriangleAlert,
  Settings2,
  History,
  ChevronDown,
  ArrowUpRight,
  ArrowRight,
  Sun,
  Moon,
  Menu,
  LogOut,
  ShieldCheck,
  Loader2,
  PanelLeftClose,
  X,
  Check,
} from "lucide-react";
import { api } from "@/lib/api";
import { cn, today } from "@/lib/utils";
import { Button } from "./ui/button";
import { Dialog } from "./ui/dialog";
import { Loading, RecordForm } from "./common";
import { Overview, AnalyticsPage, AlertsPage, SettingsPage } from "./insights";
import { RecordsPage, ProjectDetail } from "./records";
interface Context {
  auth: any;
  lookups: any;
  write: (path: string, body: any, method?: string) => Promise<any>;
  from: string;
  to: string;
  setFrom: (v: string) => void;
  setTo: (v: string) => void;
  replaceAuth: (data: any) => void;
}
const AppContext = createContext<Context>(null!);
export const useApp = () => useContext(AppContext);
const nav = [
  {
    path: "/",
    label: "Overview",
    icon: LayoutDashboard,
    roles: ["owner", "manager", "finance"],
  },
  { path: "/projects", label: "Projects", icon: FolderKanban },
  {
    path: "/resources",
    label: "Resources",
    icon: Users,
    roles: ["owner", "manager", "finance"],
  },
  { path: "/timesheets", label: "Timesheets", icon: Clock3 },
  { path: "/expenses", label: "Expenses", icon: Receipt },
  {
    path: "/clients",
    label: "Clients",
    icon: Building2,
    roles: ["owner", "manager", "finance"],
  },
  {
    path: "/invoices",
    label: "Invoices",
    icon: FileText,
    roles: ["owner", "finance"],
  },
  {
    path: "/analytics",
    label: "Analytics",
    icon: ChartNoAxesCombined,
    roles: ["owner", "manager", "finance"],
  },
  {
    path: "/alerts",
    label: "Early warnings",
    icon: TriangleAlert,
    roles: ["owner", "manager", "finance"],
  },
];
const roleLabels: any = {
  owner: "Business owner",
  manager: "Project manager",
  employee: "Employee",
  finance: "Finance manager",
};
export function ProfitLens() {
  const client = useQueryClient(),
    router = useRouter(),
    path = usePathname();
  const { theme, setTheme } = useTheme();
  const [mobile, setMobile] = useState(false),
    [roleOpen, setRoleOpen] = useState(false),
    [from, setFrom] = useState(""),
    [to, setTo] = useState("");
  const sidebarRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLButtonElement>(null);
  const closeNavigation = () => {
    setMobile(false);
    menuRef.current?.focus();
  };
  useEffect(() => {
    if (mobile) sidebarRef.current?.focus();
  }, [mobile]);
  const authQuery = useQuery({
    queryKey: ["me"],
    queryFn: () => api("/auth/me"),
    retry: false,
  });
  const auth = authQuery.data;
  const lookupQuery = useQuery({
    queryKey: ["lookups", auth?.workspaceId, auth?.user.role],
    queryFn: () => api("/lookups"),
    enabled: !!auth,
  });
  const replaceAuth = (data: any) => {
    client.clear();
    client.setQueryData(["me"], data);
    setFrom("");
    setTo("");
  };
  const write = async (endpoint: string, body: any, method = "POST") => {
    const result = await api(
      endpoint,
      { method, body: JSON.stringify(body) },
      auth?.csrf,
    );
    await client.invalidateQueries({
      predicate: (q) => q.queryKey[0] !== "me",
    });
    toast.success("Workspace updated");
    return result;
  };
  if (authQuery.isPending)
    return (
      <div className="mx-auto max-w-5xl px-6 py-20">
        <Loading />
      </div>
    );
  if (!auth)
    return (
      <Login
        onLogin={(data) => {
          replaceAuth(data);
          router.push(data.user.role === "employee" ? "/timesheets" : "/");
        }}
      />
    );
  const page = nav.find((n) => n.path === path);
  const title = path.startsWith("/projects/")
    ? "Project workspace"
    : path === "/audit"
      ? "Audit trail"
      : path === "/settings"
        ? "Workspace settings"
        : page?.label || "Page not found";
  const allowed = !page?.roles || page.roles.includes(auth.user.role);
  const role = auth.user.role;
  const dateFilter =
    [
      "/",
      "/analytics",
      "/timesheets",
      "/expenses",
      "/invoices",
      "/resources",
    ].includes(path) && role !== "employee";
  return (
    <AppContext.Provider
      value={{
        auth,
        lookups: lookupQuery.data || {},
        write,
        from,
        to,
        setFrom,
        setTo,
        replaceAuth,
      }}
    >
      <div className="min-h-screen">
        {mobile && (
          <div
            className="fixed inset-0 z-30 bg-olive-950/50 lg:hidden"
            onClick={closeNavigation}
          />
        )}
        <aside
          ref={sidebarRef}
          tabIndex={-1}
          aria-label="Workspace navigation"
          role={mobile ? "dialog" : undefined}
          aria-modal={mobile || undefined}
          onKeyDown={(e) => {
            if (!mobile) return;
            if (e.key === "Escape") {
              closeNavigation();
              return;
            }
            if (e.key === "Tab") {
              const nodes = sidebarRef.current?.querySelectorAll<HTMLElement>(
                "a[href],button:not([disabled])",
              );
              const first = nodes?.[0],
                last = nodes?.[nodes.length - 1];
              if (
                e.shiftKey &&
                (document.activeElement === first ||
                  document.activeElement === sidebarRef.current)
              ) {
                e.preventDefault();
                last?.focus();
              } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first?.focus();
              }
            }
          }}
          className={cn(
            "scrollbar fixed inset-y-0 left-0 z-40 w-[232px] flex-col overflow-y-auto forest-shell bg-secondary text-olive-400",
            mobile ? "flex" : "hidden lg:flex",
          )}
        >
          <button
            className="absolute right-2 top-2 rounded p-1 lg:hidden"
            aria-label="Close navigation"
            onClick={closeNavigation}
          >
            <X size={15} />
          </button>
          <Link
            href="/"
            className="flex h-[83px] shrink-0 items-center gap-2.5 px-6 text-white"
            onClick={() => setMobile(false)}
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-[#1a2e05]">
              <Focus size={23} strokeWidth={2} />
            </div>
            <span className="text-xl font-semibold tracking-[-.06em]">
              profit<span className="text-forest-400">lens</span>
              <span className="ml-0.5 text-forest-400">.</span>
            </span>
          </Link>
          <div className="mx-4 mb-7 flex items-center gap-2.5 rounded-md border border-olive-700/60 bg-white/[.025] p-3">
            <div className="flex h-8 w-8 items-center justify-center rounded bg-olive-700 text-[11px] font-bold text-white">
              NS
            </div>
            <div>
              <p className="text-xs font-medium text-olive-100">
                Northstar Studio
              </p>
              <p className="mt-1 text-[10px]">Business workspace</p>
            </div>
            <ChevronDown className="ml-auto" size={12} />
          </div>
          <p className="mb-3 px-6 text-[9px] font-semibold tracking-[.14em] text-olive-500">
            WORKSPACE
          </p>
          <nav aria-label="Main navigation" className="space-y-1 px-3">
            {nav
              .filter((n) => !n.roles || n.roles.includes(role))
              .map((n) => (
                <Link
                  key={n.path}
                  href={n.path}
                  aria-current={path === n.path ? "page" : undefined}
                  onClick={() => setMobile(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-2.5 text-xs font-medium transition-colors",
                    path === n.path
                      ? "bg-accent/15 text-accent"
                      : "hover:bg-white/5 hover:text-olive-100",
                  )}
                >
                  <n.icon size={17} strokeWidth={1.7} />
                  {n.label}
                  {path === n.path && (
                    <span className="ml-auto h-1.5 w-1.5 rounded-full bg-forest-400" />
                  )}
                </Link>
              ))}
          </nav>
          <div className="mt-auto px-3 pb-4 pt-6">
            <p className="mb-3 px-3 text-[9px] font-semibold tracking-[.14em] text-olive-500">
              ADMINISTRATION
            </p>
            {["owner", "finance"].includes(role) && (
              <Link
                href="/audit"
                className="flex items-center gap-3 rounded px-3 py-2.5 text-xs hover:bg-white/5"
              >
                <History size={16} />
                Audit trail
              </Link>
            )}
            <Link
              href="/settings"
              className="flex items-center gap-3 rounded px-3 py-2.5 text-xs hover:bg-white/5"
            >
              <Settings2 size={16} />
              Settings & methodology
            </Link>
            <div className="mt-5 rounded-md border border-olive-700/70 p-3">
              <p className="flex items-center gap-2 text-[10px] font-semibold text-forest-400">
                <ShieldCheck size={13} />
                ISOLATED DEMO
              </p>
              <p className="mt-2 text-[10px] leading-relaxed text-olive-400">
                Explore freely. Your changes stay in your own private workspace.
              </p>
              <button
                className="mt-2 flex items-center gap-1 text-[10px] text-white"
                onClick={() => setRoleOpen(true)}
              >
                Explore another role <ArrowUpRight size={11} />
              </button>
            </div>
            <div className="mt-4 border-t border-olive-700/60 pt-4 text-center text-[9px] leading-5 text-olive-500">
              Demo Project — Developed by{" "}
              <span className="font-bold tracking-wide text-olive-300">
                BIT-WOLF
              </span>
            </div>
          </div>
        </aside>
        <div className="lg:ml-[232px]">
          <header className="flex h-[72px] items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-5 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                ref={menuRef}
                aria-label="Open navigation"
                className="lg:hidden"
                onClick={() => setMobile(true)}
              >
                <Menu size={21} />
              </button>
              <PanelLeftClose
                size={16}
                className="hidden text-olive-400 lg:block"
              />
              <span className="hidden text-xs text-[var(--subtle)] sm:inline">
                Workspace
              </span>
              <span className="hidden text-olive-300 sm:inline">/</span>
              <span className="text-xs font-medium">{title}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden rounded border border-forest-600/15 bg-forest-500/5 px-2 py-1 text-[9px] font-semibold tracking-wider text-brand sm:inline">
                LIVE DEMO
              </span>
              <Button
                size="icon"
                variant="ghost"
                aria-label="Toggle color theme"
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              >
                {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
              </Button>
              <div className="h-7 w-px bg-[var(--border)]" />
              <button
                className="flex items-center gap-2.5"
                onClick={() => setRoleOpen(true)}
                aria-label="Switch demo role"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-forest-500/10 text-[10px] font-bold text-brand">
                  {auth.user.name
                    .split(" ")
                    .map((s: string) => s[0])
                    .join("")}
                </div>
                <div className="hidden text-left sm:block">
                  <p className="text-[11px] font-semibold">{auth.user.name}</p>
                  <p className="text-[9px] text-[var(--subtle)]">
                    {roleLabels[role]}
                  </p>
                </div>
                <ChevronDown size={12} />
              </button>
            </div>
          </header>
          <main
            id="main"
            className="mx-auto max-w-[1660px] px-4 py-6 sm:px-6 lg:px-8 lg:py-7"
          >
            <a className="sr-only focus:not-sr-only" href="#content">
              Skip to content
            </a>
            {dateFilter && (
              <div className="no-print mb-5 flex flex-wrap items-center justify-end gap-2">
                <span className="mr-auto text-[10px] text-[var(--subtle)]">
                  USD ·{" "}
                  {from || to
                    ? "Filtered recognition period"
                    : "All recorded activity"}{" "}
                  · Live database
                </span>
                <label className="sr-only" htmlFor="period-start">
                  Start date
                </label>
                <input
                  id="period-start"
                  type="date"
                  aria-label="Start date"
                  className="!min-h-8 !w-33 !p-1.5 !text-[10px]"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                />
                <span className="text-xs text-[var(--subtle)]">to</span>
                <label className="sr-only" htmlFor="period-end">
                  End date
                </label>
                <input
                  id="period-end"
                  type="date"
                  aria-label="End date"
                  className="!min-h-8 !w-33 !p-1.5 !text-[10px]"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const d = new Date();
                    d.setUTCDate(d.getUTCDate() - 29);
                    setFrom(d.toISOString().slice(0, 10));
                    setTo(today());
                  }}
                >
                  30 days
                </Button>
                {(from || to) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setFrom("");
                      setTo("");
                    }}
                  >
                    Clear
                  </Button>
                )}
              </div>
            )}
            <div id="content" className="fade-in" key={path}>
              {!allowed ? (
                <div className="panel p-8">
                  <h1 className="text-xl font-semibold">
                    This view requires a different role
                  </h1>
                  <p className="mt-2 text-sm text-[var(--subtle)]">
                    Use the demo role switcher to explore the relevant
                    permissions.
                  </p>
                  <Button className="mt-4" onClick={() => setRoleOpen(true)}>
                    Switch role
                  </Button>
                </div>
              ) : path === "/" ? (
                role === "employee" ? (
                  <RecordsPage kind="timesheets" />
                ) : (
                  <Overview />
                )
              ) : path === "/analytics" ? (
                <AnalyticsPage />
              ) : path === "/alerts" ? (
                <AlertsPage />
              ) : path === "/settings" ? (
                <SettingsPage />
              ) : path.startsWith("/projects/") ? (
                <ProjectDetail id={path.split("/")[2]} />
              ) : [
                  "projects",
                  "resources",
                  "timesheets",
                  "expenses",
                  "clients",
                  "invoices",
                  "audit",
                ].includes(path.slice(1)) ? (
                <RecordsPage key={path} kind={path.slice(1)} />
              ) : (
                <div className="panel p-8">
                  <h1>Page not found</h1>
                  <Link href="/" className="mt-4 inline-block text-brand">
                    Return to overview
                  </Link>
                </div>
              )}
            </div>
          </main>
          <footer className="flex flex-wrap justify-between gap-2 px-8 pb-5 text-[9px] text-[var(--subtle)]">
            <span>
              © {new Date().getUTCFullYear()} ProfitLens · Northstar Studio
            </span>
            <span>
              Fictional data. Simulated payments and receipts. No external
              services.
            </span>
          </footer>
        </div>
        <Dialog
          open={roleOpen}
          onOpenChange={setRoleOpen}
          title="Explore a different perspective"
          description="Switch between fictional team members in your isolated demo. Permissions are enforced by the API."
        >
          <div className="space-y-2">
            {Object.entries(roleLabels).map(([r, label]) => (
              <button
                key={r}
                className="flex w-full items-center justify-between rounded-md border border-[var(--border)] p-3 text-left hover:bg-[var(--muted)]"
                disabled={r === role}
                onClick={async () => {
                  try {
                    const data = await api(
                      "/auth/role",
                      { method: "POST", body: JSON.stringify({ role: r }) },
                      auth.csrf,
                    );
                    replaceAuth(data);
                    setRoleOpen(false);
                    router.push(r === "employee" ? "/timesheets" : "/");
                    toast.success(`Now viewing as ${label}`);
                  } catch (e) {
                    toast.error((e as Error).message);
                  }
                }}
              >
                <div>
                  <p className="text-sm font-medium">{String(label)}</p>
                  <p className="mt-0.5 text-[10px] text-[var(--subtle)]">
                    {r === "owner"
                      ? "Company performance & full operational access"
                      : r === "manager"
                        ? "Project delivery, resources & timesheet approvals"
                        : r === "finance"
                          ? "Expense approvals, billing & simulated collection"
                          : "Assigned work & personal time and expenses"}
                  </p>
                </div>
                {r === role ? (
                  <Check size={17} className="text-forest-500" />
                ) : (
                  <ArrowRight size={16} />
                )}
              </button>
            ))}
          </div>
          <Button
            variant="ghost"
            className="mt-5 w-full"
            onClick={async () => {
              await api(
                "/auth/logout",
                { method: "POST", body: "{}" },
                auth.csrf,
              );
              client.clear();
              router.push("/");
            }}
          >
            <LogOut size={15} />
            Sign out
          </Button>
        </Dialog>
      </div>
    </AppContext.Provider>
  );
}
function Login({ onLogin }: { onLogin: (data: any) => void }) {
  const [role, setRole] = useState("owner"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [login, setLogin] = useState(false);
  return (
    <main className="min-h-screen forest-shell bg-secondary text-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-7">
        <div className="flex items-center gap-2 text-2xl font-semibold tracking-tighter">
          <Focus className="text-forest-400" />
          profitlens<span className="text-forest-400">.</span>
        </div>
        <span className="text-[10px] text-olive-400">
          Demo Project — Developed by <b className="text-olive-200">BIT-WOLF</b>
        </span>
      </div>
      <div className="mx-auto grid max-w-6xl items-center gap-16 px-6 py-12 lg:grid-cols-[1.15fr_1fr] lg:py-20">
        <div>
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-forest-400/25 bg-forest-500/5 px-3 py-1.5 text-[10px] font-medium tracking-widest text-forest-300">
            <span className="h-1.5 w-1.5 rounded-full bg-forest-400" />
            PROJECT INTELLIGENCE, WITH PERSPECTIVE
          </div>
          <h1 className="max-w-lg text-4xl font-medium leading-[1.15] tracking-[-.045em] sm:text-5xl">
            Busy doesn’t always mean{" "}
            <span className="text-forest-400">profitable.</span>
          </h1>
          <p className="mt-6 max-w-md text-sm leading-7 text-olive-400">
            See where your projects earn, where costs drift, and where your team
            needs support. One connected view from the first hour to the final
            payment.
          </p>
          <div className="mt-10 grid grid-cols-3 gap-5 border-t border-olive-700 pt-6">
            {[
              ["01", "Understand your margin"],
              ["02", "Investigate the drivers"],
              ["03", "Act with confidence"],
            ].map(([n, t]) => (
              <div key={n}>
                <p className="text-xs text-forest-400">{n}</p>
                <p className="mt-2 text-xs leading-5 text-olive-300">{t}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 flex items-start gap-3 rounded-lg border border-olive-700/70 bg-white/[.02] p-4">
            <TriangleAlert
              className="mt-0.5 shrink-0 text-amber-300"
              size={19}
            />
            <div>
              <h2 className="text-xs font-medium">The Atlas story</h2>
              <p className="mt-1 text-xs leading-6 text-olive-400">
                A high-value engagement with a hidden cost problem. Follow its
                approved hours, add a fictional expense, and watch its margin
                change.
              </p>
            </div>
          </div>
        </div>
        <div className="login-card rounded-xl p-7 shadow-2xl sm:p-9">
          <p className="label text-brand">YOUR HANDS-ON WORKSPACE</p>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight">
            Put clarity to work.
          </h2>
          <p className="mt-2 text-xs leading-6 text-olive-500">
            A complete fictional studio, ready to explore. No registration
            required. Your changes are isolated from other visitors.
          </p>
          <div className="mt-6 grid grid-cols-2 gap-2">
            {Object.entries(roleLabels).map(([r, l]) => (
              <button
                key={r}
                onClick={() => setRole(r)}
                className={cn(
                  "rounded-md border px-3 py-3 text-left text-xs",
                  role === r
                    ? "border-forest-500 bg-forest-50 font-semibold text-forest-700"
                    : "border-olive-200 hover:border-forest-300",
                )}
              >
                {String(l)}
              </button>
            ))}
          </div>
          {error && (
            <p role="alert" className="mt-4 text-xs text-red-600">
              {error}
            </p>
          )}
          <Button
            className="mt-5 w-full"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                onLogin(
                  await api("/auth/demo", {
                    method: "POST",
                    body: JSON.stringify({ role }),
                  }),
                );
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Preparing your workspace…
              </>
            ) : (
              <>
                Try live demo
                <ArrowRight size={16} />
              </>
            )}
          </Button>
          <p className="mt-3 text-center text-[10px] text-olive-400">
            Workspace expires after 8 hours · Payments are simulated
          </p>
          <button
            className="mt-6 w-full border-t border-olive-100 pt-4 text-[11px] text-olive-500 hover:text-brand"
            onClick={() => setLogin(!login)}
          >
            Have an existing workspace? {login ? "Hide sign in" : "Sign in"}
          </button>
          {login && (
            <div className="mt-5">
              <RecordForm
                fields={[
                  { name: "workspaceId", label: "Workspace ID" },
                  { name: "email", label: "Demo email", type: "email" },
                  { name: "password", label: "Password", type: "password" },
                ]}
                initial={{ email: "alex@northstar.demo" }}
                submit={async (data) =>
                  onLogin(
                    await api("/auth/login", {
                      method: "POST",
                      body: JSON.stringify(data),
                    }),
                  )
                }
              />
              <p className="mt-3 text-[10px] leading-5 text-olive-500">
                Public demo password: ProfitLens-Demo-2026!
                <br />
                Find your workspace ID in Settings before signing out.
              </p>
            </div>
          )}
          <div className="mt-6 flex items-center justify-center gap-2 text-[10px] text-olive-400">
            <ShieldCheck size={13} />
            Real database. Enforced permissions. Fictional business.
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-6xl border-t border-olive-800 px-6 py-6 text-[10px] text-olive-500">
        Built for service businesses. Designed to make every decision a little
        clearer.
      </div>
    </main>
  );
}
