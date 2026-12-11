import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Search } from 'lucide-react';
import { useFilters } from '../context/FiltersContext';
import { apiGet, buildFilterQuery, getExportUrl } from '../lib/api';
import { formatCompactCurrency, formatCurrency, formatNumber, formatPct } from '../lib/formatters';
import { Badge } from '../components/ui/Badge';
import { KpiCard } from '../components/ui/KpiCard';
import { EmptyState, ErrorBanner, LoadingGrid } from '../components/ui/StateViews';

interface ProductRow {
  product_id: string;
  product_name: string;
  category: string;
  sub_category: string;
  orders: number;
  units_sold: number;
  revenue: number;
  profit: number;
  margin_pct: number;
  avg_discount_pct: number;
}

interface ProductsPayload {
  kpis: {
    total_skus: number;
    profitable_skus: number;
    loss_skus: number;
    units_sold: number;
    avg_discount_pct: number;
    revenue: number;
    profit: number;
    profit_margin_pct: number;
  };
  subcategories: {
    category: string;
    sub_category: string;
    sku_count: number;
    orders: number;
    units_sold: number;
    revenue: number;
    profit: number;
    margin_pct: number;
    avg_discount_pct: number;
    loss_lines: number;
  }[];
  discount_impact: {
    discount_band: string;
    line_items: number;
    avg_discount_pct: number;
    revenue: number;
    profit: number;
    margin_pct: number;
    loss_rate_pct: number;
  }[];
  products: ProductRow[];
  loss_products: ProductRow[];
}

export function ProductPerformance() {
  const { filters, resetFilters } = useFilters();
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('revenue');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [tab, setTab] = useState<'all' | 'loss'>('all');
  const [data, setData] = useState<ProductsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    const qs = buildFilterQuery(filters, { search, sort_by: sortBy, sort_dir: sortDir });
    apiGet<ProductsPayload>(`/api/products?${qs}`, controller.signal)
      .then(setData)
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err.message);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [filters, search, sortBy, sortDir, reloadTick]);

  const toggleSort = (col: string) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  if (loading && !data) return <LoadingGrid cards={4} />;
  if (error) return <ErrorBanner message={error} onRetry={() => setReloadTick((t) => t + 1)} />;
  if (!data || data.kpis.total_skus === 0) return <EmptyState onReset={resetFilters} />;

  const { kpis } = data;
  const profitableRate = kpis.total_skus ? (kpis.profitable_skus / kpis.total_skus) * 100 : 0;
  const rowsToDisplay = tab === 'loss' ? data.loss_products : data.products;

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* KPI Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        <KpiCard
          label="Active Product SKUs"
          value={formatNumber(kpis.total_skus)}
          badgeText={`${profitableRate.toFixed(1)}% profitable`}
          badgeTone="success"
          subtitle={`${formatNumber(kpis.loss_skus)} loss-making SKUs`}
        />
        <KpiCard
          label="Units Sold"
          value={formatNumber(kpis.units_sold)}
          subtitle={`Total revenue: ${formatCurrency(kpis.revenue, 0)}`}
        />
        <KpiCard
          label="Net Product Margin"
          value={formatPct(kpis.profit_margin_pct, 2)}
          badgeText={kpis.profit >= 0 ? 'Profitable' : 'Net Loss'}
          badgeTone={kpis.profit >= 0 ? 'success' : 'error'}
          subtitle={`Net profit: ${formatCurrency(kpis.profit, 0)}`}
        />
        <KpiCard
          label="Average Discount"
          value={formatPct(kpis.avg_discount_pct, 1)}
          badgeText={kpis.avg_discount_pct > 20 ? 'High Erosion' : 'Controlled'}
          badgeTone={kpis.avg_discount_pct > 20 ? 'warning' : 'neutral'}
          subtitle="Across filtered order lines"
        />
      </section>

      {/* Subcategory Profitability & Discount Impact */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        <article className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
          <header className="flex items-center justify-between">
            <div>
              <h2 className="font-title text-title-lg text-light-on-surface">
                Subcategory Revenue &amp; Profit
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Profitability across all 17 product subcategories (red indicates net loss)
              </p>
            </div>
          </header>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.subcategories} margin={{ top: 8, right: 12, left: 0, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E1E2EB" vertical={false} />
                <XAxis
                  dataKey="sub_category"
                  tick={{ fontSize: 10, fill: '#44474E' }}
                  angle={-30}
                  textAnchor="end"
                  interval={0}
                  height={56}
                />
                <YAxis
                  tickFormatter={(v) => formatCompactCurrency(v)}
                  tick={{ fontSize: 11, fill: '#44474E' }}
                  width={54}
                />
                <Tooltip
                  formatter={(v: number, name: string) => [
                    formatCurrency(v, 2),
                    name === 'revenue' ? 'Revenue' : 'Profit',
                  ]}
                  contentStyle={{ borderRadius: 8, borderColor: '#C4C6CF', fontSize: 12 }}
                />
                <Bar dataKey="revenue" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="profit" radius={[4, 4, 0, 0]}>
                  {data.subcategories.map((s) => (
                    <Cell key={s.sub_category} fill={s.profit >= 0 ? '#0E7C47' : '#BA1A1A'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl shadow-sm flex flex-col justify-between gap-gutter-lg">
          <header>
            <h2 className="font-title text-title-lg text-light-on-surface">
              Discount Impact on Margin
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              How discount tiers drive margin compression and loss rates
            </p>
          </header>

          <div className="flex flex-col gap-gutter-md">
            {data.discount_impact.map((d) => (
              <div
                key={d.discount_band}
                className="p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-title text-title-md text-light-on-surface">{d.discount_band}</span>
                  <Badge tone={d.margin_pct >= 15 ? 'success' : d.margin_pct >= 0 ? 'warning' : 'error'}>
                    {formatPct(d.margin_pct, 1)} margin
                  </Badge>
                </div>
                <div className="flex items-center justify-between font-body text-body-sm text-light-on-surface-variant tabular-nums">
                  <span>{formatNumber(d.line_items)} lines · {formatCurrency(d.revenue, 0)} sales</span>
                  <span className={d.profit >= 0 ? 'text-success font-medium' : 'text-light-error font-medium'}>
                    {formatCurrency(d.profit, 0)} profit ({d.loss_rate_pct}% loss lines)
                  </span>
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>

      {/* Product SKU Table */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded shadow-sm flex flex-col overflow-hidden">
        <header className="px-gutter-xl py-gutter-lg border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md">
            <div className="flex items-center gap-1 bg-light-surface-container-low p-1 rounded-sm border border-light-outline-variant">
              <button
                type="button"
                onClick={() => setTab('all')}
                className={`px-gutter-md py-1 rounded-xs font-label text-label-md ${
                  tab === 'all'
                    ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm'
                    : 'text-light-on-surface-variant'
                }`}
              >
                Top Products ({data.products.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('loss')}
                className={`px-gutter-md py-1 rounded-xs font-label text-label-md ${
                  tab === 'loss'
                    ? 'bg-light-surface-container-lowest text-light-error shadow-sm'
                    : 'text-light-on-surface-variant'
                }`}
              >
                Loss-Making SKUs ({data.loss_products.length})
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            {tab === 'all' && (
              <div className="relative">
                <Search className="w-4 h-4 text-light-on-surface-variant absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search SKU, product, subcategory..."
                  className="pl-8 pr-3 py-1.5 w-64 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md text-light-on-surface"
                />
              </div>
            )}
            <a
              href={getExportUrl('csv', filters, 'products')}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-md text-light-on-surface"
            >
              <Download className="w-4 h-4" /> Export Products CSV
            </a>
          </div>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">
                  <button type="button" onClick={() => toggleSort('product_name')} className="hover:text-light-on-surface">
                    Product Name
                  </button>
                </th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">Category</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">
                  <button type="button" onClick={() => toggleSort('units_sold')} className="hover:text-light-on-surface">
                    Units
                  </button>
                </th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">
                  <button type="button" onClick={() => toggleSort('avg_discount_pct')} className="hover:text-light-on-surface">
                    Avg Disc
                  </button>
                </th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">
                  <button type="button" onClick={() => toggleSort('revenue')} className="hover:text-light-on-surface">
                    Revenue
                  </button>
                </th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">
                  <button type="button" onClick={() => toggleSort('profit')} className="hover:text-light-on-surface">
                    Profit
                  </button>
                </th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">
                  <button type="button" onClick={() => toggleSort('margin_pct')} className="hover:text-light-on-surface">
                    Margin %
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {rowsToDisplay.map((p) => (
                <tr key={p.product_id} className="hover:bg-light-surface-container-low">
                  <td className="px-gutter-lg py-gutter-md">
                    <div className="font-body text-body-md text-light-on-surface max-w-[340px] truncate" title={p.product_name}>
                      {p.product_name}
                    </div>
                    <div className="font-mono text-mono-sm text-light-on-surface-variant">{p.product_id}</div>
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-sm text-light-on-surface-variant">
                    {p.category} · {p.sub_category}
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-right tabular-nums">
                    {formatNumber(p.units_sold)}
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-right tabular-nums">
                    {formatPct(p.avg_discount_pct, 1)}
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-right tabular-nums">
                    {formatCurrency(p.revenue, 2)}
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-right tabular-nums">
                    <span className={p.profit >= 0 ? 'text-success font-medium' : 'text-light-error font-medium'}>
                      {formatCurrency(p.profit, 2)}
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
      </section>
    </div>
  );
}
