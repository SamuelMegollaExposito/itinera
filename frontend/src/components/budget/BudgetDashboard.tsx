import { useQuery } from '@tanstack/react-query';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  PiggyBank,
  Receipt,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { TooltipProps } from 'recharts';
import { endpoints } from '@/api/endpoints';
import { queryKeys } from '@/api/query-keys';
import type { BudgetSummary } from '@/api/types';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { CATEGORY_META } from '@/lib/categories';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/format';
import { useTheme } from '@/theme/theme';

/**
 * Chart colours per theme. SVG attributes cannot read Tailwind classes, so the charts take
 * concrete values: a recessive neutral for the plan, the brand teal for real spend, and
 * grid/axis inks that match the text tokens of each theme.
 */
const CHART_THEME = {
  light: {
    estimated: '#a8a29e',
    actual: '#067e74',
    grid: '#eeebe8',
    axis: '#4b5160',
    tick: '#7d838f',
    surface: '#ffffff',
  },
  dark: {
    estimated: '#6b7280',
    actual: '#14b8a6',
    grid: '#2a2f3a',
    axis: '#b4bac6',
    tick: '#868d9a',
    surface: '#171a21',
  },
};

/** Status is a reserved palette and always ships with an icon + label. */
const STATUS = {
  UNDER_BUDGET: {
    label: 'On track',
    icon: CheckCircle2,
    tone: 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 ring-emerald-600/20',
    bar: 'bg-emerald-500',
  },
  NEAR_LIMIT: {
    label: 'Near the limit',
    icon: AlertTriangle,
    tone: 'bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 ring-amber-600/25',
    bar: 'bg-amber-500',
  },
  OVER_BUDGET: {
    label: 'Over budget',
    icon: AlertOctagon,
    tone: 'bg-rose-50 dark:bg-rose-500/10 text-rose-800 dark:text-rose-300 ring-rose-600/20',
    bar: 'bg-rose-600',
  },
} as const;

/** Tooltip card shared by the charts (values in text ink, colour only as a swatch). */
function ChartTooltip({
  active,
  payload,
  label,
  currency,
}: TooltipProps<number, string> & { currency: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl bg-card px-3 py-2 text-xs shadow-lift ring-1 ring-line">
      {label !== undefined && <p className="mb-1 font-bold text-ink">{label}</p>}
      {payload.map((entry) => (
        <p
          key={String(entry.dataKey ?? entry.name)}
          className="flex items-center gap-2 text-ink-soft"
        >
          <span
            className="h-2 w-2 rounded-full"
            style={{ background: entry.color ?? (entry.payload as { color?: string })?.color }}
          />
          {entry.name}:{' '}
          <span className="font-bold text-ink">
            {formatMoney(Number(entry.value), currency, { precise: true })}
          </span>
        </p>
      ))}
    </div>
  );
}

function StatTile({
  label,
  value,
  icon: Icon,
  hint,
}: {
  label: string;
  value: string;
  icon: typeof Target;
  hint?: string;
}) {
  return (
    <div className="rounded-2xl bg-card p-4 shadow-card ring-1 ring-line/70">
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
        <Icon className="h-3.5 w-3.5" aria-hidden /> {label}
      </p>
      <p className="mt-1 text-2xl font-extrabold tracking-tight text-ink">{value}</p>
      {hint && <p className="text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}

function Panel({
  title,
  subtitle,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('rounded-3xl bg-card p-5 shadow-card ring-1 ring-line/70', className)}>
      <h3 className="font-extrabold text-ink">{title}</h3>
      {subtitle && <p className="mb-4 text-sm text-ink-muted">{subtitle}</p>}
      {children}
    </section>
  );
}

/**
 * @description Budget Dashboard: headline tiles, progress against the target,
 * alerts, estimated-vs-actual by category, share donut, per-day spend and a table view.
 * All numbers come from `GET /trips/:id/budget` (computed server-side in cents).
 */
export function BudgetDashboard({ tripId }: { tripId: string }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: queryKeys.budget(tripId),
    queryFn: () => endpoints.budget(tripId),
  });

  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
        <Skeleton className="h-72 rounded-3xl sm:col-span-4" />
      </div>
    );
  }
  if (isError || !data)
    return (
      <EmptyState
        icon={PiggyBank}
        title="Budget unavailable"
        description="Please try again in a moment."
      />
    );
  return <BudgetView budget={data} />;
}

export function BudgetView({ budget }: { budget: BudgetSummary }) {
  const chart = CHART_THEME[useTheme().theme];
  const { currency, totals } = budget;
  const status = STATUS[budget.status];
  const usedPercent = Math.round(totals.usedRatio * 100);
  const categories = budget.byCategory.map((row) => ({
    ...row,
    name: CATEGORY_META[row.category].label,
    color: CATEGORY_META[row.category].color,
  }));
  const withSpend = categories.filter((c) => c.projected > 0);
  const days = budget.byDay.map((d) => ({ ...d, name: `Day ${d.dayNumber}` }));
  const money = (value: number) => formatMoney(value, currency);

  if (totals.estimated === 0 && totals.actual === 0) {
    return (
      <EmptyState
        icon={PiggyBank}
        title="No costs yet"
        description="Add activities with estimated costs and the budget breakdown will appear here."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Target" value={money(budget.targetBudget)} icon={Target} />
        <StatTile
          label="Planned"
          value={money(totals.estimated)}
          icon={Receipt}
          hint="sum of estimates"
        />
        <StatTile
          label="Projected"
          value={money(totals.projected)}
          icon={TrendingUp}
          hint="actual where known, else estimate"
        />
        <StatTile
          label={totals.remaining >= 0 ? 'Remaining' : 'Over by'}
          value={money(Math.abs(totals.remaining))}
          icon={PiggyBank}
        />
      </div>

      <section className="rounded-3xl bg-card p-5 shadow-card ring-1 ring-line/70">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold ring-1 ring-inset',
              status.tone,
            )}
          >
            <status.icon className="h-4 w-4" aria-hidden /> {status.label}
          </span>
          <span className="text-sm font-semibold text-ink-soft">
            {money(totals.projected)} of {money(budget.targetBudget)} · {usedPercent}%
          </span>
        </div>
        <div
          className="h-3 overflow-hidden rounded-full bg-subtle"
          role="progressbar"
          aria-valuenow={usedPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Budget used"
        >
          <div
            className={cn('h-full rounded-full transition-all duration-700', status.bar)}
            style={{ width: `${Math.min(100, usedPercent)}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-ink-muted">Actual spend so far: {money(totals.actual)}</p>
        {budget.alerts.length > 0 && (
          <ul className="mt-4 space-y-2">
            {budget.alerts.map((alert) => (
              <li
                key={`${alert.code}-${alert.category ?? ''}`}
                className={cn(
                  'flex items-start gap-2 rounded-xl px-3 py-2 text-sm font-medium',
                  alert.level === 'danger'
                    ? 'bg-rose-50 dark:bg-rose-500/10 text-rose-800 dark:text-rose-300'
                    : 'bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300',
                )}
              >
                {alert.level === 'danger' ? (
                  <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                )}
                {/* The API names categories by enum (ACTIVITIES); show the human label. */}
                {alert.category
                  ? alert.message.replace(alert.category, CATEGORY_META[alert.category].label)
                  : alert.message}
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel title="Estimated vs actual" subtitle="By category, in the trip currency">
          <div className="mb-2 flex gap-4 text-xs font-semibold text-ink-soft" aria-hidden>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: chart.estimated }} />{' '}
              Estimated
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: chart.actual }} />{' '}
              Actual
            </span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categories}
                barGap={2}
                barCategoryGap="28%"
                margin={{ top: 8, right: 4, left: 0, bottom: 0 }}
              >
                <CartesianGrid vertical={false} stroke={chart.grid} />
                <XAxis
                  dataKey="name"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12, fill: chart.axis }}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={56}
                  tick={{ fontSize: 11, fill: chart.tick }}
                  tickFormatter={money}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(6,126,116,.06)' }}
                  content={<ChartTooltip currency={currency} />}
                />
                <Bar
                  dataKey="estimated"
                  name="Estimated"
                  fill={chart.estimated}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  dataKey="actual"
                  name="Actual"
                  fill={chart.actual}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Where the money goes" subtitle="Share of the projected total">
          <div className="flex items-center gap-4">
            <div className="relative h-44 w-44 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={withSpend}
                    dataKey="projected"
                    nameKey="name"
                    innerRadius="62%"
                    outerRadius="100%"
                    paddingAngle={2}
                    stroke={chart.surface}
                    strokeWidth={2}
                  >
                    {withSpend.map((row) => (
                      <Cell key={row.category} fill={row.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip currency={currency} />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                  Total
                </span>
                <span className="text-lg font-extrabold text-ink">{money(totals.projected)}</span>
              </div>
            </div>
            <ul className="min-w-0 flex-1 space-y-2 text-sm">
              {categories.map((row) => {
                const Icon = CATEGORY_META[row.category].icon;
                return (
                  <li key={row.category} className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ background: row.color }}
                    />
                    <Icon className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden />
                    <span className="flex-1 truncate text-ink-soft">{row.name}</span>
                    <span className="font-bold text-ink">{Math.round(row.share * 100)}%</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </Panel>
      </div>

      {days.length > 0 && (
        <Panel title="Spend per day" subtitle="Projected cost of each day">
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={days} margin={{ top: 16, right: 4, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={chart.grid} />
                <XAxis
                  dataKey="name"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12, fill: chart.axis }}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={56}
                  tick={{ fontSize: 11, fill: chart.tick }}
                  tickFormatter={money}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(6,126,116,.06)' }}
                  content={<ChartTooltip currency={currency} />}
                />
                <Bar
                  dataKey="projected"
                  name="Projected"
                  fill={chart.actual}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={44}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      )}

      <Panel title="Breakdown table">
        <div className="-mx-5 overflow-x-auto px-5">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <th className="py-2 pr-2">Category</th>
                <th className="py-2 text-right">Estimated</th>
                <th className="py-2 text-right">Actual</th>
                <th className="py-2 text-right">Projected</th>
                <th className="py-2 text-right">Share</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((row) => (
                <tr key={row.category} className="border-b border-subtle last:border-0">
                  <td className="py-2 pr-2 font-semibold text-ink">
                    <span
                      className="mr-2 inline-block h-2 w-2 rounded-full"
                      style={{ background: row.color }}
                    />
                    {row.name}
                  </td>
                  <td className="py-2 text-right tabular-nums text-ink-soft">
                    {money(row.estimated)}
                  </td>
                  <td
                    className={cn(
                      'py-2 text-right tabular-nums',
                      row.actual > row.estimated * 1.1
                        ? 'font-bold text-rose-700 dark:text-rose-300'
                        : 'text-ink-soft',
                    )}
                  >
                    {money(row.actual)}
                  </td>
                  <td className="py-2 text-right font-bold tabular-nums text-ink">
                    {money(row.projected)}
                  </td>
                  <td className="py-2 text-right tabular-nums text-ink-soft">
                    {Math.round(row.share * 100)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
