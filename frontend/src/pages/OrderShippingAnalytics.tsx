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
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useFilters } from '../context/FiltersContext';
import { apiGet, buildFilterQuery } from '../lib/api';
import { formatCurrency, formatNumber, formatPct } from '../lib/formatters';
import { Badge } from '../components/ui/Badge';
import { KpiCard } from '../components/ui/KpiCard';
import { EmptyState, ErrorBanner, LoadingGrid } from '../components/ui/StateViews';

interface ShippingPayload {
  kpis: {
    orders: number;
    avg_shipping_days: number;
    fast_pct: number;
    slow_pct: number;
    return_rate_pct: number;
    returned_orders: number;
  };
  ship_modes: {
    ship_mode: string;
    orders: number;
    line_items: number;
    revenue: number;
    profit: number;
    avg_shipping_days: number;
    min_days: number;
    max_days: number;
    return_rate_pct: number;
  }[];
  distribution: { shipping_days: number; orders: number; line_items: number }[];
  returns_by_category: { category: string; total_orders: number; returned_orders: number; return_rate_pct: number }[];
  orders: {
    order_id: string;
    order_date: string;
    ship_date: string;
    ship_mode: string;
    shipping_days: number;
    customer_name: string;
    region: string;
    state: string;
    line_items: number;
    revenue: number;
    profit: number;
    is_returned: number;
  }[];
  pagination: { page: number; page_size: number; total_items: number; total_pages: number };
}

interface OrderDetailPayload {
  order_id: string;
  header: {
    order_date: string;
    ship_date: string;
    ship_mode: string;
    shipping_days: number;
    customer_name: string;
    segment: string;
    region: string;
    state: string;
    city: string;
    is_returned: number;
    total_sales: number;
    total_profit: number;
  };
  line_items: {
    row_id: number;
    product_id: string;
    product_name: string;
    category: string;
    sub_category: string;
    quantity: number;
    discount: number;
    sales: number;
    profit: number;
  }[];
}

export function OrderShippingAnalytics() {
  const { filters, resetFilters } = useFilters();
  const [shipMode, setShipMode] = useState('All');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ShippingPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [orderDetail, setOrderDetail] = useState<OrderDetailPayload | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [filters, shipMode]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    const qs = buildFilterQuery(filters, { ship_mode: shipMode, page, page_size: 12 });
    apiGet<ShippingPayload>(`/api/shipping?${qs}`, controller.signal)
      .then(setData)
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err.message);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [filters, shipMode, page, reloadTick]);

  const openOrder = (oid: string) => {
    setSelectedOrderId(oid);
    setDetailLoading(true);
    apiGet<OrderDetailPayload>(`/api/orders/${oid}`)
      .then(setOrderDetail)
      .catch(() => setOrderDetail(null))
      .finally(() => setDetailLoading(false));
  };

  if (loading && !data) return <LoadingGrid cards={4} />;
  if (error) return <ErrorBanner message={error} onRetry={() => setReloadTick((t) => t + 1)} />;
  if (!data || data.kpis.orders === 0) return <EmptyState onReset={resetFilters} />;

  const { kpis, pagination } = data;

  return (
    <div className="flex flex-col gap-gutter-xl">
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        <KpiCard
          label="Avg Shipping Duration"
          value={`${kpis.avg_shipping_days.toFixed(2)} days`}
          subtitle="Ship Date minus Order Date"
        />
        <KpiCard
          label="Fast Fulfillment (≤ 2 Days)"
          value={formatPct(kpis.fast_pct, 1)}
          badgeText="Same Day + First Class"
          badgeTone="success"
          subtitle="Lines shipped within 48 hours"
        />
        <KpiCard
          label="Extended Transit (> 5 Days)"
          value={formatPct(kpis.slow_pct, 1)}
          badgeText={kpis.slow_pct > 25 ? 'Monitor SLA' : 'Normal'}
          badgeTone={kpis.slow_pct > 25 ? 'warning' : 'neutral'}
          subtitle="Order lines taking over 5 days"
        />
        <KpiCard
          label="Order Return Rate"
          value={formatPct(kpis.return_rate_pct, 2)}
          badgeText={`${formatNumber(kpis.returned_orders)} orders`}
          badgeTone={kpis.return_rate_pct > 8 ? 'warning' : 'neutral'}
          subtitle="Joined against Returns sheet"
        />
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        <article className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
          <header>
            <h2 className="font-title text-title-lg text-light-on-surface">
              Shipping Turnaround Distribution (Days)
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Number of unique orders by fulfillment lead time in days
            </p>
          </header>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.distribution} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E1E2EB" vertical={false} />
                <XAxis
                  dataKey="shipping_days"
                  tickFormatter={(v) => `${v}d`}
                  tick={{ fontSize: 12, fill: '#44474E' }}
                />
                <YAxis tick={{ fontSize: 11, fill: '#44474E' }} width={48} />
                <Tooltip
                  formatter={(v: number) => [formatNumber(v), 'Orders']}
                  labelFormatter={(l) => `Shipping Lead Time: ${l} days`}
                  contentStyle={{ borderRadius: 8, borderColor: '#C4C6CF', fontSize: 12 }}
                />
                <Bar dataKey="orders" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl shadow-sm flex flex-col justify-between gap-gutter-lg">
          <header>
            <h2 className="font-title text-title-lg text-light-on-surface">Ship Mode SLA Summary</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Click a ship mode to filter the order ledger below
            </p>
          </header>
          <div className="flex flex-col gap-gutter-sm">
            {data.ship_modes.map((sm) => {
              const active = shipMode === sm.ship_mode;
              return (
                <button
                  key={sm.ship_mode}
                  type="button"
                  onClick={() => setShipMode(active ? 'All' : sm.ship_mode)}
                  className={`p-gutter-md rounded-sm border text-left transition-colors flex items-center justify-between ${
                    active
                      ? 'bg-accent-container/60 border-accent'
                      : 'bg-light-surface-container-low border-light-outline-variant hover:border-accent/50'
                  }`}
                >
                  <div>
                    <p className="font-title text-title-md text-light-on-surface">{sm.ship_mode}</p>
                    <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                      {formatNumber(sm.orders)} orders · {sm.min_days}–{sm.max_days} days range
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="font-title text-title-md text-light-on-surface">
                      {sm.avg_shipping_days.toFixed(2)}d avg
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {sm.return_rate_pct}% return
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </article>
      </section>

      {/* Order Ledger with Drill-Down */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded shadow-sm flex flex-col overflow-hidden">
        <header className="px-gutter-xl py-gutter-lg border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
          <div>
            <h2 className="font-title text-title-lg text-light-on-surface">
              Order Fulfillment Ledger ({formatNumber(pagination.total_items)} orders)
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Click any Order ID to inspect line-item breakdown
            </p>
          </div>
          <select
            aria-label="Ship Mode Filter"
            value={shipMode}
            onChange={(e) => setShipMode(e.target.value)}
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-sm px-gutter-md py-1.5 pr-7 font-label text-label-md"
          >
            <option value="All">All Ship Modes</option>
            {data.ship_modes.map((sm) => (
              <option key={sm.ship_mode} value={sm.ship_mode}>
                {sm.ship_mode}
              </option>
            ))}
          </select>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">Order ID</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">Order Date</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">Ship Mode</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">Lead Time</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">Customer</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">Sales</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">Profit</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {data.orders.map((o) => (
                <tr
                  key={o.order_id}
                  onClick={() => openOrder(o.order_id)}
                  className="hover:bg-accent-container/40 cursor-pointer transition-colors"
                >
                  <td className="px-gutter-lg py-gutter-md font-mono text-mono-sm text-accent font-medium">{o.order_id}</td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-sm tabular-nums">{o.order_date}</td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-sm">{o.ship_mode}</td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-right tabular-nums">{o.shipping_days}d</td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md">{o.customer_name}</td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-right tabular-nums">{formatCurrency(o.revenue, 2)}</td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-right tabular-nums">
                    <span className={o.profit >= 0 ? 'text-success' : 'text-light-error'}>{formatCurrency(o.profit, 2)}</span>
                  </td>
                  <td className="px-gutter-lg py-gutter-md text-center">
                    <Badge tone={o.is_returned ? 'warning' : 'success'}>
                      {o.is_returned ? 'Returned' : 'Fulfilled'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <footer className="px-gutter-xl py-gutter-md border-t border-light-outline-variant flex items-center justify-between">
          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            Page {pagination.page} of {pagination.total_pages}
          </span>
          <div className="flex items-center gap-gutter-xs">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-sm border border-light-outline-variant disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={page >= pagination.total_pages}
              onClick={() => setPage((p) => p + 1)}
              className="p-1.5 rounded-sm border border-light-outline-variant disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </footer>
      </section>

      {/* Order Drill-Down Drawer */}
      {selectedOrderId && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-black/40" onClick={() => setSelectedOrderId(null)} />
          <div className="relative z-10 w-full max-w-xl bg-light-surface-container-lowest h-full shadow-2xl border-l border-light-outline-variant flex flex-col">
            <header className="px-gutter-xl py-gutter-lg border-b border-light-outline-variant flex items-center justify-between">
              <div>
                <h3 className="font-title text-title-lg text-light-on-surface">Order {selectedOrderId}</h3>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {orderDetail?.header.customer_name} · {orderDetail?.header.city}, {orderDetail?.header.state}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderId(null)}
                className="p-1.5 rounded-sm border border-light-outline-variant"
              >
                <X className="w-4 h-4" />
              </button>
            </header>
            <div className="p-gutter-xl overflow-y-auto flex-1 flex flex-col gap-gutter-lg">
              {detailLoading ? (
                <p className="font-body text-body-md text-light-on-surface-variant">Loading order lines...</p>
              ) : orderDetail ? (
                <>
                  <div className="grid grid-cols-3 gap-gutter-sm">
                    <div className="p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant">
                      <span className="font-label text-label-sm text-light-on-surface-variant">Ship Mode</span>
                      <p className="font-title text-title-md">{orderDetail.header.ship_mode}</p>
                    </div>
                    <div className="p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant">
                      <span className="font-label text-label-sm text-light-on-surface-variant">Total Sales</span>
                      <p className="font-title text-title-md tabular-nums">
                        {formatCurrency(orderDetail.header.total_sales, 2)}
                      </p>
                    </div>
                    <div className="p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant">
                      <span className="font-label text-label-sm text-light-on-surface-variant">Net Profit</span>
                      <p className="font-title text-title-md tabular-nums">
                        {formatCurrency(orderDetail.header.total_profit, 2)}
                      </p>
                    </div>
                  </div>
                  <div className="border border-light-outline-variant rounded overflow-hidden">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                        <tr>
                          <th className="px-gutter-md py-2 font-label text-label-sm">Product</th>
                          <th className="px-gutter-md py-2 font-label text-label-sm text-right">Qty</th>
                          <th className="px-gutter-md py-2 font-label text-label-sm text-right">Disc</th>
                          <th className="px-gutter-md py-2 font-label text-label-sm text-right">Sales</th>
                          <th className="px-gutter-md py-2 font-label text-label-sm text-right">Profit</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-light-outline-variant">
                        {orderDetail.line_items.map((item) => (
                          <tr key={item.row_id}>
                            <td className="px-gutter-md py-2">
                              <div className="font-body text-body-sm text-light-on-surface">{item.product_name}</div>
                              <div className="font-label text-label-sm text-light-on-surface-variant">
                                {item.category} · {item.sub_category}
                              </div>
                            </td>
                            <td className="px-gutter-md py-2 text-right font-body text-body-sm tabular-nums">{item.quantity}</td>
                            <td className="px-gutter-md py-2 text-right font-body text-body-sm tabular-nums">
                              {(item.discount * 100).toFixed(0)}%
                            </td>
                            <td className="px-gutter-md py-2 text-right font-body text-body-sm tabular-nums">
                              {formatCurrency(item.sales, 2)}
                            </td>
                            <td className="px-gutter-md py-2 text-right font-body text-body-sm tabular-nums">
                              <span className={item.profit >= 0 ? 'text-success' : 'text-light-error'}>
                                {formatCurrency(item.profit, 2)}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <p className="text-light-error">Unable to load order.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
