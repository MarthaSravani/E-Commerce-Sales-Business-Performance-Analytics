import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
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

interface RegionalPayload {
  kpis: {
    revenue: number;
    profit: number;
    orders: number;
    avg_shipping_days: number;
    return_rate_pct: number;
  };
  regions: {
    region: string;
    regional_manager: string;
    states_count: number;
    cities_count: number;
    orders: number;
    customers: number;
    revenue: number;
    profit: number;
    margin_pct: number;
    aov: number;
    avg_shipping_days: number;
    return_rate_pct: number;
  }[];
  states: {
    state: string;
    country: string;
    region: string;
    orders: number;
    customers: number;
    revenue: number;
    profit: number;
    margin_pct: number;
    avg_shipping_days: number;
    return_rate_pct: number;
  }[];
  top_cities: {
    city: string;
    state: string;
    region: string;
    orders: number;
    revenue: number;
    profit: number;
    margin_pct: number;
  }[];
}

export function RegionalAnalysis() {
  const { filters, setFilter, resetFilters } = useFilters();
  const [stateSearch, setStateSearch] = useState('');
  const [data, setData] = useState<RegionalPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    const qs = buildFilterQuery(filters);
    apiGet<RegionalPayload>(`/api/regional?${qs}`, controller.signal)
      .then(setData)
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err.message);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [filters, reloadTick]);

  if (loading && !data) return <LoadingGrid cards={4} />;
  if (error) return <ErrorBanner message={error} onRetry={() => setReloadTick((t) => t + 1)} />;
  if (!data || data.regions.length === 0) return <EmptyState onReset={resetFilters} />;

  const topRegion = data.regions[0];
  const filteredStates = data.states.filter(
    (s) =>
      !stateSearch.trim() ||
      s.state.toLowerCase().includes(stateSearch.toLowerCase()) ||
      s.region.toLowerCase().includes(stateSearch.toLowerCase())
  );

  return (
    <div className="flex flex-col gap-gutter-xl">
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        <KpiCard
          label="Leading Region"
          value={topRegion.region}
          badgeText={`${topRegion.margin_pct.toFixed(1)}% margin`}
          badgeTone="success"
          subtitle={`Mgr: ${topRegion.regional_manager} · ${formatCurrency(topRegion.revenue, 0)}`}
        />
        <KpiCard
          label="States / Provinces Covered"
          value={formatNumber(data.states.length)}
          subtitle={`Across ${data.regions.length} active regions`}
        />
        <KpiCard
          label="Avg Regional Shipping"
          value={`${data.kpis.avg_shipping_days.toFixed(2)} days`}
          subtitle="Order-to-ship turnaround"
        />
        <KpiCard
          label="Overall Return Rate"
          value={formatPct(data.kpis.return_rate_pct, 2)}
          badgeTone={data.kpis.return_rate_pct > 8 ? 'warning' : 'neutral'}
          badgeText={data.kpis.return_rate_pct > 8 ? 'Elevated' : 'Nominal'}
          subtitle="Matched against Returns sheet"
        />
      </section>

      {/* Regional Scorecards (click to filter global region!) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        {data.regions.map((r) => {
          const selected = filters.region === r.region;
          return (
            <button
              key={r.region}
              type="button"
              onClick={() => setFilter('region', selected ? 'All' : r.region)}
              className={`text-left bg-light-surface-container-lowest border rounded p-gutter-lg shadow-sm transition-colors flex flex-col gap-gutter-sm ${
                selected
                  ? 'border-accent ring-1 ring-accent'
                  : 'border-light-outline-variant hover:border-accent/60'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-title text-title-lg text-light-on-surface">{r.region}</span>
                <Badge tone={r.margin_pct >= 12 ? 'success' : 'warning'}>{formatPct(r.margin_pct, 1)}</Badge>
              </div>
              <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
                {formatCurrency(r.revenue, 0)}
              </span>
              <div className="text-body-sm text-light-on-surface-variant flex flex-col gap-0.5 tabular-nums">
                <span>Manager: {r.regional_manager}</span>
                <span>{formatNumber(r.orders)} orders · {r.states_count} states · {r.return_rate_pct}% returns</span>
              </div>
            </button>
          );
        })}
      </section>

      {/* Charts: Regional Revenue vs Profit + Top Cities */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        <article className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
          <header>
            <h2 className="font-title text-title-lg text-light-on-surface">
              Regional Revenue vs Net Profit
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Click any region card above to cross-filter the entire workspace
            </p>
          </header>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.regions} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E1E2EB" vertical={false} />
                <XAxis dataKey="region" tick={{ fontSize: 12, fill: '#44474E' }} />
                <YAxis tickFormatter={(v) => formatCompactCurrency(v)} tick={{ fontSize: 11, fill: '#44474E' }} width={54} />
                <Tooltip
                  formatter={(val: number, name: string) => [formatCurrency(val, 2), name === 'revenue' ? 'Revenue' : 'Profit']}
                  contentStyle={{ borderRadius: 8, borderColor: '#C4C6CF', fontSize: 12 }}
                />
                <Legend />
                <Bar dataKey="revenue" name="Revenue" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="profit" name="Profit" fill="#0E7C47" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded shadow-sm flex flex-col overflow-hidden">
          <header className="px-gutter-xl py-gutter-lg border-b border-light-outline-variant">
            <h2 className="font-title text-title-lg text-light-on-surface">Top 10 Cities by Revenue</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Metropolitan revenue concentration &amp; margin performance
            </p>
          </header>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-light-on-surface-variant">City</th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-light-on-surface-variant">State</th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-light-on-surface-variant text-right">Revenue</th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-light-on-surface-variant text-right">Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {data.top_cities.slice(0, 8).map((c) => (
                  <tr key={`${c.city}-${c.state}`} className="hover:bg-light-surface-container-low">
                    <td className="px-gutter-lg py-gutter-sm font-body text-body-md text-light-on-surface">{c.city}</td>
                    <td className="px-gutter-lg py-gutter-sm font-body text-body-sm text-light-on-surface-variant">
                      {c.state} ({c.region})
                    </td>
                    <td className="px-gutter-lg py-gutter-sm font-body text-body-md text-right tabular-nums">
                      {formatCurrency(c.revenue, 0)}
                    </td>
                    <td className="px-gutter-lg py-gutter-sm font-body text-body-md text-right tabular-nums">
                      <span className={c.profit >= 0 ? 'text-success' : 'text-light-error'}>
                        {formatCurrency(c.profit, 0)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      </section>

      {/* State & Province Breakdown Table */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded shadow-sm flex flex-col overflow-hidden">
        <header className="px-gutter-xl py-gutter-lg border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
          <div>
            <h2 className="font-title text-title-lg text-light-on-surface">
              State &amp; Province Performance ({filteredStates.length})
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Complete geographic breakdown with profit margin, shipping turnaround, and return rates
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <div className="relative">
              <Search className="w-4 h-4 text-light-on-surface-variant absolute left-2.5 top-2" />
              <input
                type="text"
                value={stateSearch}
                onChange={(e) => setStateSearch(e.target.value)}
                placeholder="Filter state or region..."
                className="pl-8 pr-3 py-1.5 w-56 rounded-sm border border-light-outline-variant font-body text-body-md"
              />
            </div>
            <a
              href={getExportUrl('csv', filters, 'regional')}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-md text-light-on-surface"
            >
              <Download className="w-4 h-4" /> Export Regional CSV
            </a>
          </div>
        </header>
        <div className="overflow-x-auto max-h-[420px]">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant sticky top-0">
              <tr>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">State / Province</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">Region</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">Orders</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">Revenue</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">Profit</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">Margin %</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">Avg Ship</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">Return %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {filteredStates.map((s) => (
                <tr key={`${s.state}-${s.country}`} className="hover:bg-light-surface-container-low">
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-light-on-surface font-medium">
                    {s.state} <span className="text-body-sm text-light-on-surface-variant">({s.country})</span>
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-sm text-light-on-surface-variant">{s.region}</td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-right tabular-nums">{formatNumber(s.orders)}</td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-right tabular-nums">{formatCurrency(s.revenue, 2)}</td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-right tabular-nums">
                    <span className={s.profit >= 0 ? 'text-success' : 'text-light-error'}>{formatCurrency(s.profit, 2)}</span>
                  </td>
                  <td className="px-gutter-lg py-gutter-md text-right">
                    <Badge tone={s.margin_pct >= 15 ? 'success' : s.margin_pct >= 0 ? 'neutral' : 'error'}>
                      {formatPct(s.margin_pct, 1)}
                    </Badge>
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-right tabular-nums">{s.avg_shipping_days.toFixed(1)}d</td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-right tabular-nums">{s.return_rate_pct.toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
