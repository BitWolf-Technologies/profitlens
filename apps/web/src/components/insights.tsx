"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Legend,
} from "recharts";
import {
  ArrowUpRight,
  ArrowRight,
  BriefcaseBusiness,
  TriangleAlert,
  TrendingUp,
  Users,
  Download,
  Activity,
  Info,
  Clock3,
  RefreshCw,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";
import { api } from "@/lib/api";
import { money, percent, date, cn, csvCell } from "@/lib/utils";
import { useApp } from "./profitlens";
import { Button } from "./ui/button";
import {
  Badge,
  Loading,
  ErrorState,
  Empty,
  Confirm,
  RecordForm,
} from "./common";
export function usePeriod() {
  const { from, to } = useApp();
  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  return params.toString();
}
export function Heading({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow?: string;
  title: string;
  subtitle: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && (
          <p className="mb-2 text-[9px] font-semibold tracking-[.13em] text-brand">
            {eyebrow}
          </p>
        )}
        <h1 className="text-[27px] font-semibold leading-tight tracking-[-.045em]">
          {title}
        </h1>
        <p className="mt-2 text-xs leading-5 text-[var(--subtle)]">
          {subtitle}
        </p>
      </div>
      {children}
    </div>
  );
}
export function Metric({
  label,
  value,
  detail,
  icon: Icon,
  tone = "normal",
}: {
  label: string;
  value: string;
  detail: string;
  icon?: any;
  tone?: string;
}) {
  return (
    <div
      className={cn(
        "panel p-5",
        tone === "dark" && "!border-secondary !bg-secondary !text-white",
      )}
    >
      <div className="mb-4 flex items-center justify-between">
        <span
          className={cn(
            "text-[10px] font-medium",
            tone === "dark" ? "text-forest-100/70" : "text-[var(--subtle)]",
          )}
        >
          {label}
        </span>
        {Icon && (
          <Icon
            size={15}
            className={tone === "dark" ? "text-forest-400" : "text-olive-400"}
          />
        )}
      </div>
      <div className="number text-[29px] font-semibold leading-none">
        {value}
      </div>
      <p
        className={cn(
          "mt-3 text-[9px]",
          tone === "dark" ? "text-forest-200/70" : "text-[var(--subtle)]",
        )}
      >
        {detail}
      </p>
    </div>
  );
}
function TrendChart({ data }: { data: any[] }) {
  const [hidden, setHidden] = useState<string[]>([]);
  return (
    <div
      className="h-64 w-full"
      role="img"
      aria-label="Earned revenue, recognized costs and cash received by month"
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 14, right: 12, left: -10, bottom: 0 }}
        >
          <defs>
            <linearGradient id="earnFill" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor="var(--chart-revenue)"
                stopOpacity={0.12}
              />
              <stop
                offset="100%"
                stopColor="var(--chart-revenue)"
                stopOpacity={0}
              />
            </linearGradient>
          </defs>
          <CartesianGrid
            stroke="var(--chart-grid)"
            vertical={false}
            strokeDasharray="3 3"
          />
          <XAxis
            dataKey="month"
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) =>
              new Date(`${v}-01T00:00:00Z`).toLocaleDateString("en-US", {
                month: "short",
                timeZone: "UTC",
              })
            }
            dy={10}
          />
          <YAxis
            tickFormatter={(v) => money(v, true)}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip formatter={(value: any) => money(Number(value))} />
          <Legend
            iconType="circle"
            iconSize={6}
            wrapperStyle={{ fontSize: 10, paddingTop: 17, cursor: "pointer" }}
            onClick={(e) => {
              const k = String(e.dataKey);
              setHidden(
                hidden.includes(k)
                  ? hidden.filter((x) => x !== k)
                  : [...hidden, k],
              );
            }}
          />
          <Area
            isAnimationActive={false}
            name="Earned revenue"
            hide={hidden.includes("earnedCents")}
            type="monotone"
            dataKey="earnedCents"
            stroke="var(--chart-revenue)"
            fill="url(#earnFill)"
            strokeWidth={2.5}
            activeDot={{ r: 5 }}
          />
          <Area
            isAnimationActive={false}
            name="Recognized costs"
            hide={hidden.includes("costCents")}
            type="monotone"
            dataKey="costCents"
            stroke="var(--chart-cost)"
            fill="transparent"
            strokeWidth={2}
            strokeDasharray="5 4"
          />
          <Area
            isAnimationActive={false}
            name="Cash received"
            hide={hidden.includes("cashCents")}
            type="monotone"
            dataKey="cashCents"
            stroke="var(--chart-cash)"
            fill="transparent"
            strokeWidth={1.5}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
export function Overview() {
  const { auth } = useApp(),
    period = usePeriod();
  const query = useQuery({
    queryKey: ["dashboard", period],
    queryFn: () => api(`/dashboard?${period}`),
  });
  const alerts = useQuery({
    queryKey: ["alerts"],
    queryFn: () => api("/alerts"),
  });
  if (query.isPending) return <Loading />;
  if (query.error)
    return <ErrorState error={query.error} retry={() => query.refetch()} />;
  const d = query.data,
    t = d.totals;
  const focus = d.projects.find((p: any) => p.code === "NS-101");
  const risky = [...d.projects]
    .filter((p: any) => p.earnedCents > 0)
    .sort((a: any, b: any) => (a.margin ?? 100) - (b.margin ?? 100))
    .slice(0, 5);
  return (
    <>
      <Heading
        eyebrow="THE BIG PICTURE"
        title={`Your business, in focus.`}
        subtitle={`Welcome back, ${auth.user.name.split(" ")[0]}. Here’s what your project portfolio is telling you.`}
      >
        <Button asChild variant="outline">
          <Link href="/analytics">
            <ChartIcon />
            Explore analytics
            <ArrowUpRight size={13} />
          </Link>
        </Button>
      </Heading>
      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          label="Contracted project value"
          value={money(t.contractedCents, true)}
          detail="Signed value · lifetime portfolio"
          icon={BriefcaseBusiness}
        />
        <Metric
          label="Earned revenue"
          value={money(t.earnedCents, true)}
          detail="Certified completion · recognition period"
          icon={TrendingUp}
        />
        <Metric
          label="Gross project profit"
          value={money(t.grossProfitCents, true)}
          detail="Earned less approved direct costs"
          icon={Activity}
          tone="dark"
        />
        <Metric
          label="Earned revenue margin"
          value={percent(t.margin)}
          detail="Gross profit ÷ earned revenue"
          icon={TrendingUp}
        />
      </div>
      <div className="panel mb-6 grid grid-cols-2 gap-y-5 px-5 py-5 lg:grid-cols-4">
        {[
          [
            "Amount invoiced",
            money(t.invoicedCents, true),
            "Issued invoices in period",
          ],
          [
            "Cash received",
            money(t.cashCents, true),
            "Simulated payments in period",
          ],
          [
            "Labour costs",
            money(t.labourCents, true),
            "Approved time at historical rates",
          ],
          [
            "Direct expenses",
            money(t.expenseCents, true),
            "Approved project expenses",
          ],
        ].map(([l, v, detail], i) => (
          <div
            key={l}
            className={cn(
              "px-3",
              i > 0 && "lg:border-l lg:border-[var(--border)]",
            )}
          >
            <p className="text-[9px] text-[var(--subtle)]">{l}</p>
            <p className="number mt-1.5 text-xl font-semibold">{v}</p>
            <p className="mt-1 text-[9px] text-[var(--subtle)]">{detail}</p>
          </div>
        ))}
      </div>
      <div className="mb-6 grid gap-5 xl:grid-cols-[1.75fr_1fr]">
        <section className="panel p-5">
          <div className="mb-3 flex items-start justify-between">
            <div>
              <h2 className="text-sm font-semibold">
                Revenue & cost performance
              </h2>
              <p className="mt-1 text-[10px] text-[var(--subtle)]">
                Recognized activity by month · click legend to compare
              </p>
            </div>
            <span className="rounded border border-[var(--border)] px-2 py-1 text-[9px] text-[var(--subtle)]">
              USD
            </span>
          </div>
          <TrendChart data={d.trend} />
        </section>
        <section className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
            <h2 className="text-sm font-semibold">Operational pulse</h2>
            <span className="h-1.5 w-1.5 rounded-full bg-forest-500" />
          </div>
          <div className="space-y-5 p-5">
            {[
              {
                label: "Active projects",
                value: t.activeProjects,
                icon: BriefcaseBusiness,
                href: "/projects",
              },
              {
                label: "Overdue projects",
                value: t.overdueProjects,
                icon: Clock3,
                href: "/projects",
                warn: true,
              },
              {
                label: "Budget overruns",
                value: t.budgetOverruns,
                icon: TriangleAlert,
                href: "/alerts",
                warn: true,
              },
              {
                label: "Employee utilization",
                value: percent(t.utilization),
                icon: Users,
                href: "/resources",
              },
            ].map((s) => (
              <Link
                key={s.label}
                href={s.href}
                className="flex items-center gap-3"
              >
                <div
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded",
                    s.warn
                      ? "bg-amber-500/10 text-amber-600"
                      : "bg-[var(--muted)] text-[var(--subtle)]",
                  )}
                >
                  <s.icon size={15} />
                </div>
                <span className="text-xs text-[var(--subtle)]">{s.label}</span>
                <span className="number ml-auto text-lg font-semibold">
                  {s.value}
                </span>
                <ArrowUpRight size={12} className="text-olive-400" />
              </Link>
            ))}
          </div>
        </section>
      </div>
      {focus && (
        <Link
          href={`/projects/${focus._id}`}
          className="mb-6 flex flex-wrap items-center gap-4 rounded-lg border border-amber-500/25 bg-amber-500/[.045] px-5 py-4"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-500/10 text-amber-600">
            <TriangleAlert size={17} />
          </div>
          <div className="flex-1">
            <p className="text-xs font-semibold">
              High revenue. A margin worth a closer look.
            </p>
            <p className="mt-1 text-[10px] leading-5 text-[var(--subtle)]">
              {focus.name} · {money(focus.contractedCents, true)} contracted ·{" "}
              {percent(focus.margin)} earned margin ·{" "}
              {percent(focus.forecastMargin)} forecast margin
            </p>
          </div>
          <span className="flex items-center gap-2 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
            Investigate project
            <ArrowRight size={14} />
          </span>
        </Link>
      )}
      <div className="grid gap-5 xl:grid-cols-[1.75fr_1fr]">
        <section className="panel overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold">
                Projects to keep in view
              </h2>
              <p className="mt-1 text-[10px] text-[var(--subtle)]">
                Lowest earned margin first
              </p>
            </div>
            <Link
              href="/projects"
              className="flex items-center gap-1 text-[10px] font-medium text-brand"
            >
              All projects
              <ArrowRight size={12} />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table>
              <thead>
                <tr>
                  <th>Project / client</th>
                  <th>Earned</th>
                  <th>Margin</th>
                  <th>Budget used</th>
                </tr>
              </thead>
              <tbody>
                {risky.map((p: any) => (
                  <tr key={p._id}>
                    <td>
                      <Link
                        href={`/projects/${p._id}`}
                        className="text-[11px] font-semibold hover:text-brand"
                      >
                        {p.name}
                      </Link>
                      <p className="mt-1 text-[9px] text-[var(--subtle)]">
                        {p.clientName}
                      </p>
                    </td>
                    <td className="number whitespace-nowrap">
                      {money(p.earnedCents, true)}
                    </td>
                    <td>
                      <span
                        className={cn(
                          "number font-semibold",
                          p.margin < 15 ? "text-amber-600" : "text-brand",
                        )}
                      >
                        {percent(p.margin)}
                      </span>
                    </td>
                    <td>
                      <div className="min-w-20">
                        <div className="mb-1.5 text-[10px]">
                          {percent(p.budgetUsage)}
                        </div>
                        <div className="h-1 rounded-full bg-[var(--muted)]">
                          <div
                            className={cn(
                              "h-1 rounded-full",
                              p.budgetUsage >= 80
                                ? "bg-amber-500"
                                : "bg-forest-500",
                            )}
                            style={{
                              width: `${Math.min(100, p.budgetUsage)}%`,
                            }}
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!risky.length && (
              <Empty detail="No earned revenue in the selected period." />
            )}
          </div>
        </section>
        <section className="panel p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Early warnings</h2>
            <Badge tone="amber">{alerts.data?.length || 0} signals</Badge>
          </div>
          <div className="space-y-4">
            {alerts.data?.slice(0, 3).map((a: any) => (
              <Link
                key={a.id}
                href={a.href}
                className="block border-b border-[var(--border)] pb-4 last:border-0"
              >
                <div className="mb-2 flex items-center gap-2">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      a.severity === "critical" ? "bg-red-500" : "bg-amber-500",
                    )}
                  />
                  <span className="text-[9px] font-semibold uppercase tracking-wider text-[var(--subtle)]">
                    {a.type}
                  </span>
                </div>
                <p className="text-[11px] font-medium leading-5">{a.title}</p>
                <p className="mt-1 line-clamp-2 text-[10px] leading-5 text-[var(--subtle)]">
                  {a.detail}
                </p>
              </Link>
            ))}
          </div>
          <Link
            href="/alerts"
            className="mt-3 flex items-center gap-2 text-[10px] font-medium text-brand"
          >
            View all signals
            <ArrowRight size={12} />
          </Link>
        </section>
      </div>
      <p className="mt-4 flex items-center gap-2 text-[9px] leading-5 text-[var(--subtle)]">
        <Info size={12} />
        Earned revenue uses certified project completion. Budget and forecast
        use lifetime costs. Utilization defaults to the last 30 days.{" "}
        <Link href="/settings" className="underline">
          Read methodology
        </Link>
      </p>
    </>
  );
}
function ChartIcon() {
  return <Activity size={14} />;
}
export function AnalyticsPage() {
  const period = usePeriod();
  const query = useQuery({
    queryKey: ["analytics", period],
    queryFn: () => api(`/analytics?${period}`),
  });
  const [tab, setTab] = useState("client");
  if (query.isPending) return <Loading />;
  if (query.error)
    return <ErrorState error={query.error} retry={() => query.refetch()} />;
  const d = query.data;
  const groups =
    tab === "client"
      ? d.byClient
      : tab === "type"
        ? d.byType
        : d.resources.map((p: any) => ({
            name: p.name,
            costCents: p.costCents,
            earnedCents: 0,
            profitCents: 0,
          }));
  return (
    <>
      <Heading
        eyebrow="FINANCIAL INTELLIGENCE"
        title="Behind the numbers"
        subtitle="Compare returns, cost distribution and collection performance across the studio."
      >
        <Button
          variant="outline"
          onClick={() => {
            const lines = [
              "Project,Client,Contracted USD cents,Earned USD cents,Costs USD cents,Profit USD cents,Margin percent",
              ...d.projects.map((p: any) =>
                [
                  p.name,
                  p.clientName,
                  p.contractedCents,
                  p.earnedCents,
                  p.costCents,
                  p.grossProfitCents,
                  p.margin,
                ]
                  .map(csvCell)
                  .join(","),
              ),
            ];
            const url = URL.createObjectURL(
              new Blob([lines.join("\r\n")], { type: "text/csv" }),
            );
            const a = document.createElement("a");
            a.href = url;
            a.download = "profitlens-portfolio.csv";
            a.click();
            URL.revokeObjectURL(url);
          }}
        >
          <Download size={14} />
          Export portfolio
        </Button>
      </Heading>
      <div className="mb-5 grid gap-4 md:grid-cols-3">
        <Metric
          label="Earned project margin"
          value={percent(d.totals.margin)}
          detail="Selected recognition period"
        />
        <Metric
          label="Forecast completion costs"
          value={money(d.totals.forecastCostCents, true)}
          detail="Lifetime · max(budget, actual) by cost class"
        />
        <Metric
          label="Collection performance"
          value={percent(
            d.totals.invoicedCents
              ? (d.totals.cashCents / d.totals.invoicedCents) * 100
              : null,
          )}
          detail="Period cash / period issued invoices (may exceed 100%)"
        />
      </div>
      <div className="panel mb-5 p-5">
        <h2 className="text-sm font-semibold">
          Recognition, expense & cash trends
        </h2>
        <p className="mb-3 mt-1 text-[10px] text-[var(--subtle)]">
          Each series uses its own recognition date, expense date or payment
          date.
        </p>
        <TrendChart data={d.trend} />
      </div>
      <div className="panel p-5">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-sm font-semibold">
            {tab === "labour"
              ? "Labour cost distribution"
              : "Profitability breakdown"}
          </h2>
          <div className="flex gap-1 rounded-md bg-[var(--muted)] p-1">
            {[
              ["client", "By client"],
              ["type", "By project type"],
              ["labour", "Labour distribution"],
            ].map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={cn(
                  "rounded px-3 py-1.5 text-[10px]",
                  tab === key
                    ? "bg-[var(--surface)] font-semibold shadow-sm"
                    : "text-[var(--subtle)]",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div
          className="h-80"
          role="img"
          aria-label="Revenue and cost by selected grouping"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={groups.slice(0, 15)}
              margin={{ left: 0, right: 10, bottom: 55 }}
            >
              <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
              <XAxis
                dataKey="name"
                angle={-35}
                textAnchor="end"
                interval={0}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                tickFormatter={(v) => money(v, true)}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip formatter={(v: any) => money(Number(v))} />
              <Legend
                verticalAlign="top"
                wrapperStyle={{ fontSize: 10, paddingBottom: 20 }}
              />
              {tab !== "labour" && (
                <Bar
                  isAnimationActive={false}
                  dataKey="earnedCents"
                  name="Earned revenue"
                  fill="var(--chart-revenue)"
                  radius={[3, 3, 0, 0]}
                />
              )}
              <Bar
                isAnimationActive={false}
                dataKey="costCents"
                name="Recognized costs"
                fill="var(--chart-cash)"
                radius={[3, 3, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-5 overflow-auto">
          <table>
            <thead>
              <tr>
                <th>{tab === "labour" ? "Employee" : "Group"}</th>
                {tab !== "labour" && <th>Earned revenue</th>}
                <th>Recognized costs</th>
                {tab !== "labour" && (
                  <>
                    <th>Gross profit</th>
                    <th>Margin</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {groups.map((g: any) => (
                <tr key={g.name}>
                  <td className="font-medium">{g.name}</td>
                  {tab !== "labour" && <td>{money(g.earnedCents)}</td>}
                  <td>{money(g.costCents)}</td>
                  {tab !== "labour" && (
                    <>
                      <td
                        className={
                          g.profitCents < 0 ? "text-red-500" : "text-brand"
                        }
                      >
                        {money(g.profitCents)}
                      </td>
                      <td>
                        {percent(
                          g.earnedCents
                            ? (g.profitCents / g.earnedCents) * 100
                            : null,
                        )}
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
export function AlertsPage() {
  const query = useQuery({
    queryKey: ["alerts"],
    queryFn: () => api("/alerts"),
  });
  const [filter, setFilter] = useState(""),
    [search, setSearch] = useState("");
  if (query.isPending) return <Loading />;
  if (query.error)
    return <ErrorState error={query.error} retry={() => query.refetch()} />;
  const items = query.data.filter(
    (a: any) =>
      (!filter || a.type === filter) &&
      `${a.title} ${a.detail}`.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      <Heading
        eyebrow="EARLY WARNING SYSTEM"
        title="See the signals. Take action."
        subtitle="Transparent, rule-based alerts with the underlying data behind every warning."
      >
        <Button variant="outline" onClick={() => query.refetch()}>
          <RefreshCw size={14} />
          Recalculate
        </Button>
      </Heading>
      <div className="panel mb-5 flex flex-wrap gap-3 p-4">
        <input
          aria-label="Search warnings"
          value={search}
          placeholder="Search warnings…"
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-sm"
        />
        <select
          aria-label="Filter warning type"
          className="max-w-48"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">All signal types</option>
          {[
            "Budget",
            "Margin",
            "Tasks",
            "Allocation",
            "Expenses",
            "Invoices",
            "Timesheets",
          ].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      <div className="grid gap-3">
        {items.map((a: any) => (
          <Link
            key={a.id}
            href={a.href}
            className="panel flex items-start gap-4 p-5 hover:border-forest-500/40"
          >
            <TriangleAlert
              size={19}
              className={cn(
                "mt-1 shrink-0",
                a.severity === "critical" ? "text-red-500" : "text-amber-500",
              )}
            />
            <div className="flex-1">
              <div className="mb-2 flex gap-2">
                <Badge tone={a.severity === "critical" ? "red" : "amber"}>
                  {a.type}
                </Badge>
              </div>
              <h2 className="text-sm font-semibold">{a.title}</h2>
              <p className="mt-2 text-xs leading-6 text-[var(--subtle)]">
                {a.detail}
              </p>
            </div>
            <ArrowUpRight size={15} className="shrink-0 text-[var(--subtle)]" />
          </Link>
        ))}
        {!items.length && (
          <div className="panel">
            <Empty
              title="No matching warnings"
              detail="Adjust your filters, or keep up the good work."
            />
          </div>
        )}
      </div>
    </>
  );
}
export function SettingsPage() {
  const { auth, write, replaceAuth } = useApp(),
    router = useRouter();
  const query = useQuery({
    queryKey: ["settings"],
    queryFn: () => api("/settings"),
  });
  const [reset, setReset] = useState(false);
  if (query.isPending) return <Loading />;
  if (query.error)
    return <ErrorState error={query.error} retry={() => query.refetch()} />;
  const w = query.data.workspace;
  return (
    <>
      <Heading
        eyebrow="WORKSPACE & ASSUMPTIONS"
        title="Built on clear foundations"
        subtitle="Demo controls, financial methodology and transparent operating assumptions."
      />
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="panel p-6">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <ShieldCheck size={17} className="text-brand" />
            Your isolated workspace
          </h2>
          <div className="mt-5 space-y-3 text-xs">
            <p>
              <span className="text-[var(--subtle)]">Company:</span> {w.name}
            </p>
            <p>
              <span className="text-[var(--subtle)]">Workspace ID:</span>{" "}
              <code className="break-all">{auth.workspaceId}</code>
            </p>
            <p>
              <span className="text-[var(--subtle)]">Expires:</span>{" "}
              {date(w.expiresAt)} · {new Date(w.expiresAt).toLocaleTimeString()}
            </p>
            <p className="leading-6 text-[var(--subtle)]">
              Demo sessions and records expire after 8 hours. Hourly cleanup
              removes expired business data. Switching roles never leaves your
              workspace. Reset replaces only your records.
            </p>
            <div className="border-t border-[var(--border)] pt-4">
              <p className="mb-3 font-semibold">Convenient demo accounts</p>
              {Object.entries(query.data.demoEmails).map(([r, e]) => (
                <div
                  key={r}
                  className="mb-2 flex justify-between gap-2 text-[11px]"
                >
                  <span className="capitalize text-[var(--subtle)]">{r}</span>
                  <code>{String(e)}</code>
                </div>
              ))}
              <p className="mt-3 text-[10px] text-[var(--subtle)]">
                Public demo password: ProfitLens-Demo-2026!
                <br />A deployment can override this using DEMO_PASSWORD.
              </p>
            </div>
          </div>
          {auth.user.role === "owner" && (
            <Button
              className="mt-5"
              variant="outline"
              onClick={() => setReset(true)}
            >
              <RefreshCw size={14} />
              Reset my demo data
            </Button>
          )}
        </section>
        <section className="panel p-6">
          <h2 className="text-sm font-semibold">Warning thresholds</h2>
          <p className="mb-5 mt-2 text-xs leading-6 text-[var(--subtle)]">
            Alerts compare lifetime project budget use and forecast margin with
            these thresholds. Owners can adjust them.
          </p>
          {auth.user.role === "owner" ? (
            <RecordForm
              fields={[
                {
                  name: "budgetThreshold",
                  label: "Budget consumption warning (%)",
                  type: "number",
                  min: 1,
                  max: 100,
                },
                {
                  name: "marginThreshold",
                  label: "Low forecast margin below (%)",
                  type: "number",
                  min: 0,
                  max: 100,
                },
              ]}
              initial={w}
              submit={async (data) => {
                await write("/settings", data, "PATCH");
              }}
            />
          ) : (
            <p className="rounded bg-[var(--muted)] p-4 text-xs">
              Budget usage: {w.budgetThreshold}% · Forecast margin:{" "}
              {w.marginThreshold}%<br />
              <span className="mt-2 inline-block text-[var(--subtle)]">
                Switch to Business owner to edit.
              </span>
            </p>
          )}
        </section>
        <section className="panel p-6 lg:col-span-2">
          <h2 className="text-sm font-semibold">The financial methodology</h2>
          <div className="mt-5 grid gap-6 text-xs leading-6 text-[var(--subtle)] sm:grid-cols-2">
            {[
              [
                "Four different revenue measures",
                "Contracted value is the full signed project value. Earned revenue is contracted value × certified completion %, recognized as a single current certificate on the recognition date. Invoiced value counts issued and paid invoice totals by issue date. Cash counts simulated payments by payment date.",
              ],
              [
                "What makes up project profit",
                "Gross project profit = earned revenue − approved direct labour − approved direct expenses. Draft, pending and rejected costs are excluded. Margin = gross profit / earned revenue. A zero earned balance has no defined margin. USD cents and integer work minutes are stored.",
              ],
              [
                "Time, historical rates & capacity",
                "Time approval snapshots the hourly cost rate effective on the work date. Cost is rounded to cents per entry. Future rate changes do not rewrite approved records. Utilization = approved minutes / working capacity across weekdays in the selected period; defaults to the last 30 days. Holidays are not modelled.",
              ],
              [
                "Budget and forecast",
                "Budget usage always compares lifetime approved costs with the total cost budget. Forecast completion costs = max(lifetime labour, labour budget) + max(lifetime expense, expense budget). Forecast margin uses contracted value. This is a budget floor forecast, not predictive modelling.",
              ],
              [
                "Date filters and collection",
                "Date ranges are inclusive UTC calendar days. Earned revenue uses certificate date; costs use work/expense dates; invoiced totals use issue dates; cash uses payment dates. Contracted value, budget use, forecasts and operational counts remain lifetime. A period cash/invoice ratio may exceed 100% when earlier invoices are collected.",
              ],
              [
                "Scope of this demonstration",
                "No tax, FX, payroll, accrual schedules, credit notes, refunds or accounting journal is modelled. Completion certificates replace prior completion values; historical certificate revisions are not a ledger. All receipts are generated fictional text records; no files, payments, email or SMS are sent to external services.",
              ],
            ].map(([h, p]) => (
              <div key={h}>
                <h3 className="mb-1 font-semibold text-[var(--ink)]">{h}</h3>
                <p>{p}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="panel p-6 lg:col-span-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <CheckCircle2 size={17} className="text-brand" />A complete
            demonstration workflow
          </h2>
          <p className="mt-3 text-xs leading-7 text-[var(--subtle)]">
            1. Open Overview → 2. Investigate Atlas Commerce Replatform → 3.
            Examine approved timesheets and expenses → 4. Compare budget and
            actual costs → 5. Add a fictional expense → 6. Approve as Owner or
            Finance → 7. Observe updated margin and export the project report.
          </p>
        </section>
      </div>
      <Confirm
        open={reset}
        setOpen={setReset}
        title="Reset your demo workspace?"
        detail="Your fictional changes will be removed and replaced with fresh sample data. Other visitors are unaffected. This signs you back in as the business owner."
        destructive
        action={async () => {
          const data = await api(
            "/demo/reset",
            { method: "POST", body: JSON.stringify({ confirm: "RESET" }) },
            auth.csrf,
          );
          replaceAuth(data);
          router.push("/");
        }}
      />
    </>
  );
}
