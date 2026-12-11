import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight, Download, FileSpreadsheet } from 'lucide-react';
import { useFilters } from '../context/FiltersContext';
import { useSettings } from '../context/SettingsContext';
import { apiGet, buildFilterQuery, getExportUrl } from '../lib/api';
import { formatCompactCurrency, formatCurrency, formatNumber, formatPct } from '../lib/formatters';
import { Badge } from '../components/ui/Badge';
import { KpiCard } from '../components/ui/KpiCard';
import { EmptyState, ErrorBanner, LoadingGrid } from '../components/ui/StateViews';

interface OverviewPayload {
  kpis: {
    revenue: number;
    profit: number;
    orders: number;
    customers: number;
    units_sold: number;
    profit_margin_pct: number;
    aov: number;
    avg_shipping_days: number;
    returned_orders: number;
    return_rate_pct: number;
  };
  deltas: {
    revenue_pct: number | null;
    profit_pct: number | null;
    orders_pct: number | null;
    aov_pct: number | null;
    margin_pts: number | null;
    prev_revenue: number | null;
    prev_profit: number | null;
  };
  comparison_label: string;
  monthly_trend: { period: string; revenue: number; profit: number; orders: number; margin_pct: number }[];
  categories: { category: string; orders: number; units_sold: number; revenue: number; profit: number; margin_pct: number; share_pct: number }[];
  regions: { region: string; regional_manager: string; orders: number; revenue: number; profit: number; margin_pct: number; avg_shipping_days: number }[];
  top_products: { product_id: string; product_name: string; category: string; sub_category: string; orders: number; units_sold: number; revenue: number; profit: number; margin_pct: number }[];
}

const CAT_COLORS: Record<string, string> = {
  Technology: '#2563EB',
  Furniture: '#001432',
  'Office Supplies': '#74777F',
};

export function ExecutiveOverview() {
  const { filters, resetFilters } = useFilters();
  const { settings } = useSettings();
  const navigate = useNavigate();

  const [data, setData] = useState<OverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    const qs = buildFilterQuery(filters);
    apiGet<OverviewPayload>(`/api/overview?${qs}`, controller.signal)
      .then((res) => setData(res))
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err.message);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [filters, reloadTick]);

  if (loading && !data) return <LoadingGrid cards={4} />;
  if (error) return <ErrorBanner message={error} onRetry={() => setReloadTick((t) => t + 1)} />;
  if (!data || data.kpis.orders === 0) return <EmptyState onReset={resetFilters} />;

  const { kpis, deltas, comparison_label } = data;
  const dec = settings.currencyDecimals;

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* Action & Summary Strip */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg shadow-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <p className="font-title text-title-md text-light-on-surface">
            Portfolio Performance Summary
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {formatNumber(kpis.orders)} unique orders · {formatNumber(kpis.customers)} customers ·{' '}
            {formatNumber(kpis.units_sold)} units sold · Comparison baseline: {comparison_label}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <a
            href={getExportUrl('excel', filters)}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low text-light-on-surface font-label text-label-md"
          >
            <FileSpreadsheet className="w-4 h-4 text-success" />
            Export Excel
          </a>
          <a
            href={getExportUrl('pdf', filters)}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-sm bg-accent hover:bg-on-accent-container text-on-accent font-label text-label-md"
          >
            <Download className="w-4 h-4" />
            Executive PDF
          </a>
        </div>
      </section>

      {/* Primary KPI Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
        <KpiCard
          label="Total Revenue"
          value={formatCurrency(kpis.revenue, dec)}
          delta={deltas.revenue_pct}
          deltaSuffix={comparison_label.includes('YoY') ? 'YoY' : ''}
          subtitle={
            deltas.prev_revenue !== null
              ? `Prior period: ${formatCurrency(deltas.prev_revenue, 0)}`
              : `${formatNumber(kpis.units_sold)} units sold`
          }
        />
        <KpiCard
          label="Total Profit"
          value={formatCurrency(kpis.profit, dec)}
          delta={deltas.profit_pct}
          deltaSuffix={comparison_label.includes('YoY') ? 'YoY' : ''}
          subtitle={`Profit margin: ${kpis.profit_margin_pct.toFixed(2)}%`}
        />
        <KpiCard
          label="Distinct Orders"
          value={formatNumber(kpis.orders)}
          delta={deltas.orders_pct}
          subtitle={`AOV: ${formatCurrency(kpis.aov, 2)} · ${formatNumber(kpis.customers)} customers`}
        />
        <KpiCard
          label="Avg Shipping & Returns"
          value={`${kpis.avg_shipping_days.toFixed(2)} days`}
          badgeText={`${kpis.return_rate_pct.toFixed(1)}% return rate`}
          badgeTone={kpis.return_rate_pct > 8 ? 'warning' : 'neutral'}
          subtitle={`${formatNumber(kpis.returned_orders)} returned orders`}
        />
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        <article className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
          <header className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-title text-title-lg text-light-on-surface">
                Revenue &amp; Profit Trajectory
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Monthly net sales vs net profit across active filters
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/sales')}
              className="inline-flex items-center gap-1 font-label text-label-md text-accent hover:underline"
            >
              Deep Dive <ArrowUpRight className="w-4 h-4" />
            </button>
          </header>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.monthly_trend} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="profGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0E7C47" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#0E7C47" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E1E2EB" vertical={false} />
                <XAxis
                  dataKey="period"
                  tick={{ fontSize: 11, fill: '#44474E' }}
                  tickLine={false}
                  axisLine={{ stroke: '#C4C6CF' }}
                  minTickGap={24}
                />
                <YAxis
                  tickFormatter={(v) => formatCompactCurrency(v)}
                  tick={{ fontSize: 11, fill: '#44474E' }}
                  tickLine={false}
                  axisLine={false}
                  width={56}
                />
                <Tooltip
                  formatter={(value: number, name: string) => [
                    formatCurrency(value, 2),
                    name === 'revenue' ? 'Revenue' : 'Profit',
                  ]}
                  contentStyle={{
                    borderRadius: 8,
                    borderColor: '#C4C6CF',
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#2563EB"
                  strokeWidth={2.2}
                  fill="url(#revGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="profit"
                  stroke="#0E7C47"
                  strokeWidth={2}
                  fill="url(#profGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* Category Mix */}
        <article className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl shadow-sm flex flex-col justify-between gap-gutter-lg">
          <header className="flex items-center justify-between">
            <div>
              <h2 className="font-title text-title-lg text-light-on-surface">Category Mix</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Revenue share &amp; margin by category
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/products')}
              className="font-label text-label-sm text-accent hover:underline"
            >
              View SKUs
            </button>
          </header>

          <div className="flex flex-col gap-gutter-lg">
            {data.categories.map((cat) => (
              <div key={cat.category} className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between">
                  <span className="font-title text-title-md text-light-on-surface">{cat.category}</span>
                  <span className="font-label text-label-md text-light-on-surface tabular-nums">
                    {formatCurrency(cat.revenue, 0)} ({cat.share_pct}%)
                  </span>
                </div>
                <div className="w-full h-2.5 bg-light-surface-container rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, cat.share_pct)}%`,
                      backgroundColor: CAT_COLORS[cat.category] || '#2563EB',
                    }}
                  />
                </div>
                <div className="flex items-center justify-between font-body text-body-sm text-light-on-surface-variant tabular-nums">
                  <span>{formatNumber(cat.orders)} orders · {formatNumber(cat.units_sold)} units</span>
                  <span className={cat.margin_pct >= 12 ? 'text-success font-medium' : 'text-warning font-medium'}>
                    {cat.margin_pct.toFixed(1)}% margin
                  </span>
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>

      {/* Bottom Row: Regional Bar Chart + Top Products Table */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        <article className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
          <header className="flex items-center justify-between">
            <div>
              <h2 className="font-title text-title-lg text-light-on-surface">Regional Revenue</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Sales &amp; profit across U.S. &amp; Canada regions
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/regional')}
              className="font-label text-label-sm text-accent hover:underline"
            >
              Details
            </button>
          </header>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.regions} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E1E2EB" vertical={false} />
                <XAxis dataKey="region" tick={{ fontSize: 12, fill: '#44474E' }} tickLine={false} />
                <YAxis
                  tickFormatter={(v) => formatCompactCurrency(v)}
                  tick={{ fontSize: 11, fill: '#44474E' }}
                  tickLine={false}
                  axisLine={false}
                  width={54}
                />
                <Tooltip
                  formatter={(value: number, name: string) => [
                    formatCurrency(value, 2),
                    name === 'revenue' ? 'Revenue' : 'Profit',
                  ]}
                  contentStyle={{ borderRadius: 8, borderColor: '#C4C6CF', fontSize: 12 }}
                />
                <Bar dataKey="revenue" radius={[4, 4, 0, 0]}>
                  {data.regions.map((r) => (
                    <Cell
                      key={r.region}
                      fill={r.region === 'West' ? '#2563EB' : r.region === 'East' ? '#001432' : '#74777F'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
            {data.regions.map((r) => (
              <div key={r.region} className="flex items-center justify-between text-body-sm">
                <span className="text-light-on-surface-variant">{r.region} ({r.regional_manager.split(' ')[0]})</span>
                <span className="font-label tabular-nums text-light-on-surface">{r.margin_pct.toFixed(1)}%</span>
              </div>
            ))}
          </div>
        </article>

        <article className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded shadow-sm flex flex-col overflow-hidden">
          <header className="px-gutter-xl py-gutter-lg border-b border-light-outline-variant flex items-center justify-between">
            <div>
              <h2 className="font-title text-title-lg text-light-on-surface">Top Revenue Products</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Leading SKUs by cumulative sales in current filter scope
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/products')}
              className="font-label text-label-md text-accent hover:underline"
            >
              All Products
            </button>
          </header>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">Product</th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">Sub-Category</th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">Revenue</th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">Profit</th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {data.top_products.map((p) => (
                  <tr key={p.product_id} className="hover:bg-light-surface-container-low">
                    <td className="px-gutter-lg py-gutter-md font-body text-body-md text-light-on-surface max-w-[260px] truncate" title={p.product_name}>
                      {p.product_name}
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-body text-body-sm text-light-on-surface-variant">
                      {p.sub_category}
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-body text-body-md text-light-on-surface text-right tabular-nums">
                      {formatCurrency(p.revenue, 0)}
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-body text-body-md text-right tabular-nums">
                      <span className={p.profit >= 0 ? 'text-success' : 'text-light-error'}>
                        {formatCurrency(p.profit, 0)}
                      </span>
                    </td>
                    <td className="px-gutter-lg py-gutter-md text-right">
                      <Badge tone={p.margin_pct >= 15 ? 'success' : p.margin_pct >= 0 ? 'neutral' : 'error'}>
                        {formatPct(p.margin_pct, 1)}
                      </Badge>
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
