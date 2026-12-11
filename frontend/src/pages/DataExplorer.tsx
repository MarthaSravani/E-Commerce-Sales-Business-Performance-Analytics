import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Code2,
  Database,
  Download,
  Play,
  Search,
} from 'lucide-react';
import { useFilters } from '../context/FiltersContext';
import { useSettings } from '../context/SettingsContext';
import { apiGet, apiPost, buildFilterQuery, getExportUrl } from '../lib/api';
import { formatCurrency, formatNumber, formatPct } from '../lib/formatters';
import { Badge } from '../components/ui/Badge';
import { ErrorBanner } from '../components/ui/StateViews';

interface ExplorerRow {
  row_id: number;
  order_id: string;
  order_date: string;
  ship_mode: string;
  shipping_days: number;
  customer_name: string;
  segment: string;
  region: string;
  state: string;
  city: string;
  category: string;
  sub_category: string;
  product_name: string;
  sales: number;
  quantity: number;
  discount: number;
  profit: number;
  profit_margin_pct: number;
  is_returned: number;
}

interface ExplorerPayload {
  summary: {
    total_rows: number;
    distinct_orders: number;
    total_sales: number;
    total_profit: number;
    avg_margin_pct: number;
  };
  rows: ExplorerRow[];
  pagination: { page: number; page_size: number; total_items: number; total_pages: number };
}

interface SqlPreset {
  id: string;
  filename: string;
  title: string;
  description: string;
  sql: string;
}

interface SqlResult {
  columns: string[];
  rows: Record<string, unknown>[];
  row_count: number;
  truncated: boolean;
  execution_ms: number;
}

export function DataExplorer() {
  const { filters, options } = useFilters();
  const { settings } = useSettings();

  const [activeTab, setActiveTab] = useState<'table' | 'sql'>('table');

  // Table explorer state
  const [search, setSearch] = useState('');
  const [shipMode, setShipMode] = useState('All');
  const [profitStatus, setProfitStatus] = useState('all');
  const [returnedOnly, setReturnedOnly] = useState(false);
  const [sortBy, setSortBy] = useState('order_date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [explorerData, setExplorerData] = useState<ExplorerPayload | null>(null);
  const [loadingTable, setLoadingTable] = useState(true);
  const [tableError, setTableError] = useState<string | null>(null);

  // SQL workbench state
  const [presets, setPresets] = useState<SqlPreset[]>([]);
  const [selectedPreset, setSelectedPreset] = useState('');
  const [sqlText, setSqlText] = useState(
    'SELECT category, sub_category,\n       COUNT(DISTINCT order_id) AS orders,\n       ROUND(SUM(sales), 2) AS revenue,\n       ROUND(SUM(profit), 2) AS profit\nFROM orders\nGROUP BY category, sub_category\nORDER BY revenue DESC;'
  );
  const [sqlResult, setSqlResult] = useState<SqlResult | null>(null);
  const [sqlError, setSqlError] = useState<string | null>(null);
  const [sqlRunning, setSqlRunning] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [filters, search, shipMode, profitStatus, returnedOnly]);

  useEffect(() => {
    const controller = new AbortController();
    setLoadingTable(true);
    setTableError(null);
    const qs = buildFilterQuery(filters, {
      search,
      ship_mode: shipMode,
      profit_status: profitStatus,
      returned_only: returnedOnly,
      sort_by: sortBy,
      sort_dir: sortDir,
      page,
      page_size: 20,
    });
    apiGet<ExplorerPayload>(`/api/explorer?${qs}`, controller.signal)
      .then(setExplorerData)
      .catch((err) => {
        if (err.name !== 'AbortError') setTableError(err.message);
      })
      .finally(() => setLoadingTable(false));
    return () => controller.abort();
  }, [filters, search, shipMode, profitStatus, returnedOnly, sortBy, sortDir, page]);

  useEffect(() => {
    apiGet<{ presets: SqlPreset[] }>('/api/sql/presets')
      .then((res) => {
        setPresets(res.presets);
        if (res.presets.length > 0) {
          setSelectedPreset(res.presets[0].id);
        }
      })
      .catch(() => {});
  }, []);

  const toggleSort = (col: string) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  const runSql = async (queryToRun?: string) => {
    const sql = queryToRun ?? sqlText;
    setSqlRunning(true);
    setSqlError(null);
    try {
      const res = await apiPost<SqlResult>('/api/sql/execute', {
        sql,
        max_rows: settings.sqlRowLimit,
      });
      setSqlResult(res);
    } catch (err) {
      setSqlError((err as Error).message);
      setSqlResult(null);
    } finally {
      setSqlRunning(false);
    }
  };

  const loadPreset = (presetId: string) => {
    setSelectedPreset(presetId);
    const found = presets.find((p) => p.id === presetId);
    if (found) {
      setSqlText(found.sql);
      runSql(found.sql);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* Mode Switcher */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg shadow-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-xs bg-light-surface-container-low p-1 rounded-sm border border-light-outline-variant">
          <button
            type="button"
            onClick={() => setActiveTab('table')}
            className={`inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-xs font-label text-label-md ${
              activeTab === 'table'
                ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm'
                : 'text-light-on-surface-variant'
            }`}
          >
            <Database className="w-4 h-4" />
            Order Lines Explorer
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sql')}
            className={`inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-xs font-label text-label-md ${
              activeTab === 'sql'
                ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm'
                : 'text-light-on-surface-variant'
            }`}
          >
            <Code2 className="w-4 h-4" />
            Read-Only SQL Workbench
          </button>
        </div>

        {explorerData && activeTab === 'table' && (
          <div className="flex flex-wrap items-center gap-gutter-lg font-body text-body-sm text-light-on-surface-variant tabular-nums">
            <span>
              <strong className="text-light-on-surface">{formatNumber(explorerData.summary.total_rows)}</strong> lines
            </span>
            <span>
              <strong className="text-light-on-surface">{formatNumber(explorerData.summary.distinct_orders)}</strong> orders
            </span>
            <span>
              Sales: <strong className="text-light-on-surface">{formatCurrency(explorerData.summary.total_sales, 2)}</strong>
            </span>
            <span>
              Profit: <strong className="text-light-on-surface">{formatCurrency(explorerData.summary.total_profit, 2)}</strong>
            </span>
          </div>
        )}
      </section>

      {activeTab === 'table' ? (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded shadow-sm flex flex-col overflow-hidden">
          <header className="px-gutter-xl py-gutter-lg border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <div className="relative">
                <Search className="w-4 h-4 text-light-on-surface-variant absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search order ID, customer, product, city..."
                  className="pl-8 pr-3 py-1.5 w-64 rounded-sm border border-light-outline-variant font-body text-body-md"
                />
              </div>

              <select
                aria-label="Ship Mode"
                value={shipMode}
                onChange={(e) => setShipMode(e.target.value)}
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-sm px-gutter-md py-1.5 pr-7 font-label text-label-md"
              >
                <option value="All">All Ship Modes</option>
                {(options?.ship_modes || ['Standard Class', 'Second Class', 'First Class', 'Same Day']).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              <select
                aria-label="Profitability"
                value={profitStatus}
                onChange={(e) => setProfitStatus(e.target.value)}
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-sm px-gutter-md py-1.5 pr-7 font-label text-label-md"
              >
                <option value="all">All Margins</option>
                <option value="profitable">Profitable Only</option>
                <option value="loss">Loss-Making Only</option>
              </select>

              <label className="inline-flex items-center gap-1.5 px-gutter-sm py-1.5 rounded-sm border border-light-outline-variant font-label text-label-md cursor-pointer">
                <input
                  type="checkbox"
                  checked={returnedOnly}
                  onChange={(e) => setReturnedOnly(e.target.checked)}
                  className="rounded-xs text-accent"
                />
                Returned Only
              </label>
            </div>

            <a
              href={getExportUrl('csv', filters, 'orders')}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-md"
            >
              <Download className="w-4 h-4" /> Download Filtered CSV
            </a>
          </header>

          {tableError ? (
            <div className="p-gutter-lg">
              <ErrorBanner message={tableError} />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    {[
                      ['order_id', 'Order ID'],
                      ['order_date', 'Order Date'],
                      ['customer_name', 'Customer'],
                      ['region', 'Region'],
                      ['sub_category', 'Sub-Category'],
                      ['sales', 'Sales'],
                      ['discount', 'Disc'],
                      ['profit', 'Profit'],
                      ['profit_margin_pct', 'Margin %'],
                    ].map(([key, label]) => (
                      <th
                        key={key}
                        className={`px-gutter-md py-gutter-md font-label text-label-md text-light-on-surface-variant ${
                          ['sales', 'discount', 'profit', 'profit_margin_pct'].includes(key) ? 'text-right' : ''
                        }`}
                      >
                        <button type="button" onClick={() => toggleSort(key)} className="hover:text-light-on-surface">
                          {label} {sortBy === key ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {loadingTable && !explorerData ? (
                    <tr>
                      <td colSpan={9} className="p-gutter-xl text-center text-light-on-surface-variant">
                        Loading records...
                      </td>
                    </tr>
                  ) : (
                    (explorerData?.rows || []).map((r) => (
                      <tr key={r.row_id} className="hover:bg-light-surface-container-low">
                        <td className="px-gutter-md py-2.5 font-mono text-mono-sm text-light-on-surface">
                          {r.order_id}
                          {r.is_returned === 1 && (
                            <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-warning-container text-on-warning-container">
                              RET
                            </span>
                          )}
                        </td>
                        <td className="px-gutter-md py-2.5 font-body text-body-sm tabular-nums">{r.order_date}</td>
                        <td className="px-gutter-md py-2.5 font-body text-body-sm max-w-[160px] truncate">{r.customer_name}</td>
                        <td className="px-gutter-md py-2.5 font-body text-body-sm">{r.region} · {r.state}</td>
                        <td className="px-gutter-md py-2.5 font-body text-body-sm max-w-[220px] truncate" title={r.product_name}>
                          {r.sub_category} — {r.product_name}
                        </td>
                        <td className="px-gutter-md py-2.5 font-body text-body-sm text-right tabular-nums">
                          {formatCurrency(r.sales, 2)}
                        </td>
                        <td className="px-gutter-md py-2.5 font-body text-body-sm text-right tabular-nums">
                          {(r.discount * 100).toFixed(0)}%
                        </td>
                        <td className="px-gutter-md py-2.5 font-body text-body-sm text-right tabular-nums">
                          <span className={r.profit >= 0 ? 'text-success' : 'text-light-error'}>
                            {formatCurrency(r.profit, 2)}
                          </span>
                        </td>
                        <td className="px-gutter-md py-2.5 text-right">
                          <Badge tone={r.profit_margin_pct >= 15 ? 'success' : r.profit_margin_pct >= 0 ? 'neutral' : 'error'}>
                            {formatPct(r.profit_margin_pct, 1)}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {explorerData && (
            <footer className="px-gutter-xl py-gutter-md border-t border-light-outline-variant flex items-center justify-between">
              <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                Page {explorerData.pagination.page} of {explorerData.pagination.total_pages} (
                {formatNumber(explorerData.pagination.total_items)} records)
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
                  disabled={page >= explorerData.pagination.total_pages}
                  onClick={() => setPage((p) => p + 1)}
                  className="p-1.5 rounded-sm border border-light-outline-variant disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </footer>
          )}
        </section>
      ) : (
        /* Safe Read-Only SQL Workbench */
        <section className="flex flex-col gap-gutter-lg">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-md">
              <div>
                <h2 className="font-title text-title-lg text-light-on-surface">
                  SQLite Read-Only Analytics Workbench
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Tables: <code className="font-mono">orders</code>, <code className="font-mono">returns</code>,{' '}
                  <code className="font-mono">regional_managers</code>, <code className="font-mono">data_quality_checks</code> ·
                  Enforced read-only <code className="font-mono">SELECT</code> / <code className="font-mono">WITH</code>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-gutter-sm">
                <select
                  aria-label="Saved SQL Presets"
                  value={selectedPreset}
                  onChange={(e) => loadPreset(e.target.value)}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-sm px-gutter-md py-1.5 pr-7 font-label text-label-md max-w-xs"
                >
                  {presets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.filename}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={sqlRunning}
                  onClick={() => runSql()}
                  className="inline-flex items-center gap-gutter-xs px-gutter-lg py-1.5 rounded-sm bg-accent hover:bg-on-accent-container text-on-accent font-label text-label-md disabled:opacity-50"
                >
                  <Play className="w-4 h-4" />
                  {sqlRunning ? 'Executing...' : 'Run Query'}
                </button>
              </div>
            </div>

            <textarea
              aria-label="SQL Query Editor"
              value={sqlText}
              onChange={(e) => setSqlText(e.target.value)}
              rows={8}
              spellCheck={false}
              className="w-full font-mono text-mono-md bg-light-primary text-light-on-primary p-gutter-lg rounded-sm border border-light-primary-container focus:ring-accent"
            />
          </div>

          {sqlError && <ErrorBanner message={sqlError} />}

          {sqlResult && (
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded shadow-sm flex flex-col overflow-hidden">
              <header className="px-gutter-xl py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
                <span className="font-title text-title-md text-light-on-surface tabular-nums">
                  Query Result: {sqlResult.row_count} rows ({sqlResult.execution_ms} ms)
                  {sqlResult.truncated && ' · Truncated at row limit'}
                </span>
              </header>
              <div className="overflow-x-auto max-h-[420px]">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant sticky top-0">
                    <tr>
                      {sqlResult.columns.map((c) => (
                        <th key={c} className="px-gutter-md py-2 font-mono text-mono-sm text-light-on-surface-variant whitespace-nowrap">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {sqlResult.rows.map((row, i) => (
                      <tr key={i} className="hover:bg-light-surface-container-low">
                        {sqlResult.columns.map((c) => (
                          <td key={c} className="px-gutter-md py-2 font-mono text-mono-sm text-light-on-surface whitespace-nowrap">
                            {row[c] === null || row[c] === undefined ? 'NULL' : String(row[c])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
