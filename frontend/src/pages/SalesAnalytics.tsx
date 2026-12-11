import { useEffect, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { useFilters } from '../context/FiltersContext';
import { useSettings } from '../context/SettingsContext';
import { apiGet, buildFilterQuery, getExportUrl } from '../lib/api';
import { formatCompactCurrency, formatCurrency, formatNumber } from '../lib/formatters';
import { Badge } from '../components/ui/Badge';
import { KpiCard } from '../components/ui/KpiCard';
import { EmptyState, ErrorBanner, LoadingGrid } from '../components/ui/StateViews';

interface SalesPayload {
  kpis: {
    revenue: number;
    profit: number;
    orders: number;
    line_items: number;
    aov: number;
    median_aov: number;
  };
  deltas: {
    revenue_pct: number | null;
    orders_pct: number | null;
    aov_pct: number | null;
    prev_revenue: number | null;
  };
  comparison_label: string;
  peak_month: {
    year_month?: string;
    revenue?: number;
    prev_year_month?: string | null;
    prev_revenue?: number | null;
    mom_growth_pct?: number | null;
  };
  granularity: 'monthly' | 'quarterly' | 'yearly';
  time_series: { period: string; revenue: number; profit: number; orders: number; aov: number }[];
  yoy_years: { current: number; prior: number };
  yoy_comparison: { month: string; current_revenue: number; prior_revenue: number }[];
  segments: { segment: string; orders: number; revenue: number; profit: number; share_pct: number }[];
  subcategories: { sub_category: string; category: string; revenue: number; profit: number; margin_pct: number }[];
  quarterly_table: { year_quarter: string; revenue: number; orders: number; aov: number; yoy_pct: number | null }[];
}

export function SalesAnalytics() {
  const { filters, setFilter, options, resetFilters } = useFilters();
  const { settings } = useSettings();
  const [granularity, setGranularity] = useState<'monthly' | 'quarterly' | 'yearly'>('monthly');
  const [chartMode, setChartMode] = useState<'yoy' | 'series'>('yoy');
  const [data, setData] = useState<SalesPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    const qs = buildFilterQuery(filters, { granularity });
    apiGet<SalesPayload>(`/api/sales?${qs}`, controller.signal)
      .then(setData)
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err.message);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [filters, granularity, reloadTick]);

  const filteredSubcats = (options?.subcategories || []).filter(
    (s) => filters.category === 'All' || s.category === filters.category
  );

  if (loading && !data) return <LoadingGrid cards={4} />;
  if (error) return <ErrorBanner message={error} onRetry={() => setReloadTick((t) => t + 1)} />;
  if (!data || data.kpis.orders === 0) return <EmptyState onReset={resetFilters} />;

  const { kpis, deltas, comparison_label, peak_month } = data;
  const maxSubRev = Math.max(...data.subcategories.map((s) => s.revenue), 1);

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* Screen-Level Filter & Granularity Bar (Matches Stitch SalesAnalytics.html) */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg shadow-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-md">
          <div
            className="flex items-center gap-gutter-xs bg-light-surface-container-low p-1 rounded-sm border border-light-outline-variant"
            role="tablist"
            aria-label="Time Granularity"
          >
            {(['monthly', 'quarterly', 'yearly'] as const).map((g) => {
              const active = granularity === g;
              return (
                <button
                  key={g}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setGranularity(g);
                    if (g !== 'monthly') setChartMode('series');
                  }}
                  className={`px-gutter-md py-1 rounded-xs font-label text-label-md capitalize transition-colors ${
                    active
                      ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {g}
                </button>
              );
            })}
          </div>

          <select
            aria-label="Subcategory Filter"
            value={filters.subCategory}
            onChange={(e) => setFilter('subCategory', e.target.value)}
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-sm px-gutter-md py-1.5 pr-7 font-label text-label-md text-light-on-surface"
          >
            <option value="All">All Subcategories ({filteredSubcats.length || 17})</option>
            {filteredSubcats.map((s) => (
              <option key={s.sub_category} value={s.sub_category}>
                {s.sub_category}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 bg-light-surface-container-low p-1 rounded-sm border border-light-outline-variant">
            <button
              type="button"
              onClick={() => setChartMode('yoy')}
              className={`px-gutter-sm py-1 rounded-xs font-label text-label-sm ${
                chartMode === 'yoy'
                  ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm'
                  : 'text-light-on-surface-variant'
              }`}
            >
              YoY Overlay
            </button>
            <button
              type="button"
              onClick={() => setChartMode('series')}
              className={`px-gutter-sm py-1 rounded-xs font-label text-label-sm ${
                chartMode === 'series'
                  ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm'
                  : 'text-light-on-surface-variant'
              }`}
            >
              Full Timeline
            </button>
          </div>
        </div>

        <a
          href={getExportUrl('csv', filters, 'sales')}
          className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md"
        >
          <Download className="w-4 h-4" />
          Export Sales CSV
        </a>
      </section>

      {/* 4 Focused Sales KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
        <KpiCard
          label="Filtered Revenue"
          value={formatCurrency(kpis.revenue, settings.currencyDecimals)}
          delta={deltas.revenue_pct}
          deltaSuffix={comparison_label.includes('YoY') ? 'YoY' : ''}
          subtitle={
            deltas.prev_revenue !== null
              ? `${comparison_label}: ${formatCurrency(deltas.prev_revenue, 0)}`
              : 'All selected periods'
          }
        />
        <KpiCard
          label="Peak Month Revenue"
          value={
            peak_month.year_month
              ? `${peak_month.year_month} (${formatCompactCurrency(peak_month.revenue)})`
              : '—'
          }
          delta={peak_month.mom_growth_pct ?? null}
          subtitle={
            peak_month.prev_year_month
              ? `Up from ${formatCurrency(peak_month.prev_revenue, 0)} in ${peak_month.prev_year_month}`
              : 'Highest monthly revenue'
          }
        />
        <KpiCard
          label="Average Order Value"
          value={formatCurrency(kpis.aov, 2)}
          delta={deltas.aov_pct}
          subtitle={`Median order: ${formatCurrency(kpis.median_aov, 2)}`}
        />
        <KpiCard
          label="Order Volume"
          value={`${formatNumber(kpis.orders)} Orders`}
          delta={deltas.orders_pct}
          deltaSuffix={comparison_label.includes('YoY') ? 'YoY' : ''}
          subtitle={`${formatNumber(kpis.line_items)} line items shipped`}
        />
      </section>

      {/* Revenue Trend + Sales by Customer Segment */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        <article className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
          <header className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-title text-title-lg text-light-on-surface">
                {chartMode === 'yoy'
                  ? 'Revenue Trend & Year-over-Year Comparison'
                  : `Revenue Trajectory (${granularity})`}
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {chartMode === 'yoy'
                  ? `FY ${data.yoy_years.current} vs FY ${data.yoy_years.prior} monthly revenue trajectory`
                  : `Aggregated ${granularity} revenue and profit`}
              </p>
            </div>
            {chartMode === 'yoy' && (
              <div className="flex items-center gap-gutter-lg">
                <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-on-surface">
                  <span className="w-3 h-0.5 bg-accent" /> FY {data.yoy_years.current}
                </span>
                <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-on-surface-variant">
                  <span className="w-3 h-0.5 bg-light-outline" /> FY {data.yoy_years.prior}
                </span>
              </div>
            )}
          </header>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartMode === 'yoy' ? (
                <LineChart data={data.yoy_comparison} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E1E2EB" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#44474E' }} tickLine={false} />
                  <YAxis
                    tickFormatter={(v) => formatCompactCurrency(v)}
                    tick={{ fontSize: 11, fill: '#44474E' }}
                    tickLine={false}
                    axisLine={false}
                    width={54}
                  />
                  <Tooltip
                    formatter={(val: number, name: string) => [
                      formatCurrency(val, 2),
                      name === 'current_revenue'
                        ? `FY ${data.yoy_years.current}`
                        : `FY ${data.yoy_years.prior}`,
                    ]}
                    contentStyle={{ borderRadius: 8, borderColor: '#C4C6CF', fontSize: 12 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="prior_revenue"
                    stroke="#74777F"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="current_revenue"
                    stroke="#2563EB"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: '#2563EB' }}
                  />
                </LineChart>
              ) : (
                <LineChart data={data.time_series} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E1E2EB" vertical={false} />
                  <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#44474E' }} tickLine={false} minTickGap={20} />
                  <YAxis
                    tickFormatter={(v) => formatCompactCurrency(v)}
                    tick={{ fontSize: 11, fill: '#44474E' }}
                    tickLine={false}
                    axisLine={false}
                    width={54}
                  />
                  <Tooltip
                    formatter={(val: number, name: string) => [
                      formatCurrency(val, 2),
                      name === 'revenue' ? 'Revenue' : 'Profit',
                    ]}
                    contentStyle={{ borderRadius: 8, borderColor: '#C4C6CF', fontSize: 12 }}
                  />
                  <Line type="monotone" dataKey="revenue" stroke="#2563EB" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="profit" stroke="#0E7C47" strokeWidth={2} dot={false} />
                </LineChart>
              )}
            </ResponsiveContainer>
          </div>
        </article>

        {/* Sales by Customer Segment */}
        <article className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl shadow-sm flex flex-col justify-between gap-gutter-lg">
          <header>
            <h2 className="font-title text-title-lg text-light-on-surface">Sales by Customer Segment</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Revenue contribution in current scope
            </p>
          </header>

          <div className="flex flex-col gap-gutter-lg">
            {data.segments.map((seg, idx) => (
              <div key={seg.segment} className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between">
                  <span className="font-title text-title-md text-light-on-surface">{seg.segment}</span>
                  <span className="font-label text-label-md text-light-on-surface tabular-nums">
                    {formatCurrency(seg.revenue, 0)} ({seg.share_pct}%)
                  </span>
                </div>
                <div className="w-full h-3 bg-light-surface-container rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      idx === 0 ? 'bg-accent' : idx === 1 ? 'bg-light-primary' : 'bg-light-outline'
                    }`}
                    style={{ width: `${Math.min(100, seg.share_pct)}%` }}
                  />
                </div>
                <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                  {formatNumber(seg.orders)} orders · {formatCurrency(seg.profit, 0)} profit
                </span>
              </div>
            ))}
          </div>
        </article>
      </section>

      {/* Bottom Row: Sales by Subcategory + Quarterly AOV Breakdown */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        <article className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
          <header>
            <h2 className="font-title text-title-lg text-light-on-surface">
              Sales by Category &amp; Subcategory
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Top revenue-generating subcategories
            </p>
          </header>
          <div className="flex flex-col gap-gutter-md">
            {data.subcategories.slice(0, 6).map((sub) => {
              const pct = Math.round((sub.revenue / maxSubRev) * 100);
              const barColor =
                sub.profit < 0
                  ? 'bg-light-error'
                  : sub.category === 'Technology'
                    ? 'bg-accent'
                    : sub.category === 'Furniture'
                      ? 'bg-light-primary'
                      : 'bg-light-outline';
              return (
                <div key={sub.sub_category} className="grid grid-cols-12 items-center gap-gutter-sm">
                  <span className="col-span-4 font-body text-body-md text-light-on-surface truncate">
                    {sub.sub_category} ({sub.category === 'Office Supplies' ? 'Office' : sub.category === 'Technology' ? 'Tech' : 'Furn'})
                  </span>
                  <div className="col-span-6 h-2.5 bg-light-surface-container rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                  </div>
                  <span className="col-span-2 font-label text-label-md text-light-on-surface text-right tabular-nums">
                    {formatCompactCurrency(sub.revenue)}
                  </span>
                </div>
              );
            })}
          </div>
        </article>

        <article className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded shadow-sm flex flex-col overflow-hidden">
          <header className="px-gutter-xl py-gutter-lg border-b border-light-outline-variant">
            <h2 className="font-title text-title-lg text-light-on-surface">
              Quarterly Sales, Orders &amp; AOV Analysis
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Quarter-over-quarter progression with YoY delta
            </p>
          </header>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">Quarter</th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">Revenue</th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">Orders</th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">AOV</th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">YoY %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {data.quarterly_table.map((q) => (
                  <tr key={q.year_quarter} className="hover:bg-light-surface-container-low">
                    <td className="px-gutter-lg py-gutter-md font-body text-body-md text-light-on-surface font-medium">
                      {q.year_quarter}
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-body text-body-md text-light-on-surface text-right tabular-nums">
                      {formatCurrency(q.revenue, 0)}
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-body text-body-md text-light-on-surface text-right tabular-nums">
                      {formatNumber(q.orders)}
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-body text-body-md text-light-on-surface text-right tabular-nums">
                      {formatCurrency(q.aov, 2)}
                    </td>
                    <td className="px-gutter-lg py-gutter-md text-right">
                      {q.yoy_pct === null ? (
                        <Badge tone="neutral">—</Badge>
                      ) : (
                        <Badge tone={q.yoy_pct >= 0 ? 'success' : 'error'}>
                          {q.yoy_pct > 0 ? `+${q.yoy_pct.toFixed(1)}%` : `${q.yoy_pct.toFixed(1)}%`}
                        </Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      </section>
    </div>
  );
}
