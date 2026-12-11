import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChevronLeft, ChevronRight, Download, Search, X } from 'lucide-react';
import { useFilters } from '../context/FiltersContext';
import { apiGet, buildFilterQuery, getExportUrl } from '../lib/api';
import { formatCompactCurrency, formatCurrency, formatNumber } from '../lib/formatters';
import { Badge } from '../components/ui/Badge';
import { KpiCard } from '../components/ui/KpiCard';
import { EmptyState, ErrorBanner, LoadingGrid } from '../components/ui/StateViews';

interface CustomerRow {
  customer_id: string;
  customer_name: string;
  segment: string;
  region: string;
  recency_days: number;
  frequency: number;
  monetary: number;
  total_profit: number;
  r_score: number;
  f_score: number;
  m_score: number;
  rfm_total: number;
  rfm_segment: string;
  last_order_date: string;
}

interface CustomersPayload {
  kpis: {
    customers: number;
    repeat_customers: number;
    repeat_rate_pct: number;
    avg_ltv: number;
    avg_orders_per_customer: number;
  };
  segments: { segment: string; customers: number; orders: number; revenue: number; profit: number; margin_pct: number; ltv: number }[];
  rfm_summary: { rfm_segment: string; customers: number; share_pct: number; revenue: number; profit: number; avg_ltv: number; avg_frequency: number }[];
  customers: CustomerRow[];
  pagination: { page: number; page_size: number; total_items: number; total_pages: number };
}

interface CustomerDetailPayload {
  customer: {
    customer_id: string;
    customer_name: string;
    segment: string;
    orders: number;
    units_sold: number;
    total_revenue: number;
    total_profit: number;
    first_order_date: string;
    last_order_date: string;
  };
  orders: {
    order_id: string;
    order_date: string;
    ship_mode: string;
    region: string;
    state: string;
    line_items: number;
    sales: number;
    profit: number;
    is_returned: number;
  }[];
}

export function CustomerIntelligence() {
  const { filters, resetFilters } = useFilters();
  const [search, setSearch] = useState('');
  const [rfmFilter, setRfmFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<CustomersPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CustomerDetailPayload | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [filters, search, rfmFilter]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    const qs = buildFilterQuery(filters, { search, rfm_segment: rfmFilter, page, page_size: 15 });
    apiGet<CustomersPayload>(`/api/customers?${qs}`, controller.signal)
      .then(setData)
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err.message);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [filters, search, rfmFilter, page, reloadTick]);

  const openCustomerDrilldown = (cid: string) => {
    setSelectedCustomerId(cid);
    setDetailLoading(true);
    apiGet<CustomerDetailPayload>(`/api/customers/${cid}`)
      .then(setDetail)
      .catch(() => setDetail(null))
      .finally(() => setDetailLoading(false));
  };

  if (loading && !data) return <LoadingGrid cards={4} />;
  if (error) return <ErrorBanner message={error} onRetry={() => setReloadTick((t) => t + 1)} />;
  if (!data || data.kpis.customers === 0) return <EmptyState onReset={resetFilters} />;

  const { kpis, pagination } = data;

  const rfmTone = (seg: string) => {
    if (seg === 'Champions') return 'success';
    if (seg === 'Loyal Customers') return 'accent';
    if (seg === 'At Risk' || seg === 'Hibernating') return 'error';
    return 'warning';
  };

  return (
    <div className="flex flex-col gap-gutter-xl">
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        <KpiCard
          label="Active Customers"
          value={formatNumber(kpis.customers)}
          badgeText={`${kpis.repeat_rate_pct.toFixed(1)}% repeat`}
          badgeTone="success"
          subtitle={`${formatNumber(kpis.repeat_customers)} repeat buyers`}
        />
        <KpiCard
          label="Avg Customer LTV"
          value={formatCurrency(kpis.avg_ltv, 2)}
          subtitle="Cumulative spend per unique customer"
        />
        <KpiCard
          label="Orders / Customer"
          value={kpis.avg_orders_per_customer.toFixed(2)}
          subtitle="Distinct orders per buyer"
        />
        <KpiCard
          label="Top RFM Cohort"
          value={data.rfm_summary[0]?.rfm_segment || '—'}
          badgeText={`${data.rfm_summary[0]?.customers || 0} buyers`}
          badgeTone="accent"
          subtitle={`Revenue: ${formatCurrency(data.rfm_summary[0]?.revenue || 0, 0)}`}
        />
      </section>

      {/* RFM Cohort Bar Chart & Segment LTV */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        <article className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
          <header>
            <h2 className="font-title text-title-lg text-light-on-surface">
              RFM Customer Cohort Revenue
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Recency, Frequency &amp; Monetary NTILE(5) segmentation across active filters
            </p>
          </header>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.rfm_summary} margin={{ top: 8, right: 12, left: 0, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E1E2EB" vertical={false} />
                <XAxis dataKey="rfm_segment" tick={{ fontSize: 11, fill: '#44474E' }} interval={0} />
                <YAxis tickFormatter={(v) => formatCompactCurrency(v)} tick={{ fontSize: 11, fill: '#44474E' }} width={54} />
                <Tooltip
                  formatter={(val: number) => [formatCurrency(val, 2), 'Revenue']}
                  contentStyle={{ borderRadius: 8, borderColor: '#C4C6CF', fontSize: 12 }}
                />
                <Bar dataKey="revenue" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl shadow-sm flex flex-col justify-between gap-gutter-lg">
          <header>
            <h2 className="font-title text-title-lg text-light-on-surface">Segment Lifetime Value</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Buyer count, average LTV, and net margin by business segment
            </p>
          </header>
          <div className="flex flex-col gap-gutter-md">
            {data.segments.map((s) => (
              <div
                key={s.segment}
                className="p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between"
              >
                <div>
                  <p className="font-title text-title-md text-light-on-surface">{s.segment}</p>
                  <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                    {formatNumber(s.customers)} customers · {formatNumber(s.orders)} orders
                  </p>
                </div>
                <div className="text-right tabular-nums">
                  <p className="font-title text-title-md text-light-on-surface">
                    {formatCurrency(s.ltv, 0)} LTV
                  </p>
                  <p className="font-body text-body-sm text-success">{s.margin_pct.toFixed(1)}% margin</p>
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>

      {/* Customer Directory with Drill-down */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded shadow-sm flex flex-col overflow-hidden">
        <header className="px-gutter-xl py-gutter-lg border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
          <div>
            <h2 className="font-title text-title-lg text-light-on-surface">
              Customer RFM Directory ({formatNumber(pagination.total_items)})
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Click any customer row to inspect complete order history
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <select
              aria-label="RFM Segment Filter"
              value={rfmFilter}
              onChange={(e) => setRfmFilter(e.target.value)}
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-sm px-gutter-md py-1.5 pr-7 font-label text-label-md"
            >
              <option value="All">All RFM Cohorts</option>
              {data.rfm_summary.map((r) => (
                <option key={r.rfm_segment} value={r.rfm_segment}>
                  {r.rfm_segment} ({r.customers})
                </option>
              ))}
            </select>
            <div className="relative">
              <Search className="w-4 h-4 text-light-on-surface-variant absolute left-2.5 top-2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customer name or ID..."
                className="pl-8 pr-3 py-1.5 w-56 rounded-sm border border-light-outline-variant font-body text-body-md"
              />
            </div>
            <a
              href={getExportUrl('csv', filters, 'customers')}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-md"
            >
              <Download className="w-4 h-4" /> Export CSV
            </a>
          </div>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">Customer</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">Segment</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">RFM Cohort</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">Recency</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">Orders</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">Monetary</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">Profit</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-center">RFM Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {data.customers.map((c) => (
                <tr
                  key={c.customer_id}
                  onClick={() => openCustomerDrilldown(c.customer_id)}
                  className="hover:bg-accent-container/40 cursor-pointer transition-colors"
                >
                  <td className="px-gutter-lg py-gutter-md">
                    <div className="font-body text-body-md text-light-on-surface font-medium">{c.customer_name}</div>
                    <div className="font-mono text-mono-sm text-light-on-surface-variant">{c.customer_id}</div>
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-sm text-light-on-surface-variant">{c.segment}</td>
                  <td className="px-gutter-lg py-gutter-md">
                    <Badge tone={rfmTone(c.rfm_segment)}>{c.rfm_segment}</Badge>
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-right tabular-nums">{c.recency_days}d</td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-right tabular-nums">{c.frequency}</td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-right tabular-nums">{formatCurrency(c.monetary, 2)}</td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-right tabular-nums">
                    <span className={c.total_profit >= 0 ? 'text-success' : 'text-light-error'}>
                      {formatCurrency(c.total_profit, 2)}
                    </span>
                  </td>
                  <td className="px-gutter-lg py-gutter-md text-center font-mono text-mono-sm">
                    {c.r_score}-{c.f_score}-{c.m_score} ({c.rfm_total})
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <footer className="px-gutter-xl py-gutter-md border-t border-light-outline-variant flex items-center justify-between">
          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            Page {pagination.page} of {pagination.total_pages} ({formatNumber(pagination.total_items)} customers)
          </span>
          <div className="flex items-center gap-gutter-xs">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-sm border border-light-outline-variant disabled:opacity-40 hover:bg-light-surface-container-low"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={page >= pagination.total_pages}
              onClick={() => setPage((p) => p + 1)}
              className="p-1.5 rounded-sm border border-light-outline-variant disabled:opacity-40 hover:bg-light-surface-container-low"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </footer>
      </section>

      {/* Customer Drill-Down Drawer */}
      {selectedCustomerId && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-black/40" onClick={() => setSelectedCustomerId(null)} />
          <div className="relative z-10 w-full max-w-xl bg-light-surface-container-lowest h-full shadow-2xl border-l border-light-outline-variant flex flex-col">
            <header className="px-gutter-xl py-gutter-lg border-b border-light-outline-variant flex items-center justify-between">
              <div>
                <h3 className="font-title text-title-lg text-light-on-surface">
                  {detail?.customer.customer_name || selectedCustomerId}
                </h3>
                <p className="font-mono text-mono-sm text-light-on-surface-variant">
                  {selectedCustomerId} · {detail?.customer.segment || 'Customer Drill-Down'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomerId(null)}
                className="p-1.5 rounded-sm border border-light-outline-variant hover:bg-light-surface-container-low"
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            <div className="p-gutter-xl overflow-y-auto flex-1 flex flex-col gap-gutter-lg">
              {detailLoading ? (
                <p className="font-body text-body-md text-light-on-surface-variant">Loading order history...</p>
              ) : detail ? (
                <>
                  <div className="grid grid-cols-2 gap-gutter-md">
                    <div className="p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant">
                      <span className="font-label text-label-sm text-light-on-surface-variant">Lifetime Revenue</span>
                      <p className="font-headline text-headline-md text-light-on-surface tabular-nums">
                        {formatCurrency(detail.customer.total_revenue, 2)}
                      </p>
                    </div>
                    <div className="p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant">
                      <span className="font-label text-label-sm text-light-on-surface-variant">Lifetime Profit</span>
                      <p className="font-headline text-headline-md tabular-nums">
                        {formatCurrency(detail.customer.total_profit, 2)}
                      </p>
                    </div>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {detail.customer.orders} orders · {detail.customer.units_sold} units · Active from{' '}
                    {detail.customer.first_order_date} to {detail.customer.last_order_date}
                  </p>
                  <div className="border border-light-outline-variant rounded overflow-hidden">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                        <tr>
                          <th className="px-gutter-md py-2 font-label text-label-sm">Order ID</th>
                          <th className="px-gutter-md py-2 font-label text-label-sm">Date</th>
                          <th className="px-gutter-md py-2 font-label text-label-sm">State</th>
                          <th className="px-gutter-md py-2 font-label text-label-sm text-right">Sales</th>
                          <th className="px-gutter-md py-2 font-label text-label-sm text-right">Profit</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-light-outline-variant">
                        {detail.orders.map((o) => (
                          <tr key={o.order_id} className="hover:bg-light-surface-container-low">
                            <td className="px-gutter-md py-2 font-mono text-mono-sm">{o.order_id}</td>
                            <td className="px-gutter-md py-2 font-body text-body-sm">{o.order_date}</td>
                            <td className="px-gutter-md py-2 font-body text-body-sm">{o.state}</td>
                            <td className="px-gutter-md py-2 font-body text-body-sm text-right tabular-nums">
                              {formatCurrency(o.sales, 2)}
                            </td>
                            <td className="px-gutter-md py-2 font-body text-body-sm text-right tabular-nums">
                              <span className={o.profit >= 0 ? 'text-success' : 'text-light-error'}>
                                {formatCurrency(o.profit, 2)}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <p className="font-body text-body-md text-light-error">Failed to load customer details.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
