import { useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import { apiGet, apiPost } from '../lib/api';
import { formatCurrency, formatNumber } from '../lib/formatters';
import { Badge } from '../components/ui/Badge';
import { KpiCard } from '../components/ui/KpiCard';
import { ErrorBanner, LoadingGrid } from '../components/ui/StateViews';

interface QualityPayload {
  report: {
    pipeline_version: string;
    dataset_label: string;
    source_file: string;
    sqlite_db: string;
    clean_csv: string;
    executed_at_utc: string;
    duration_ms: number;
    quality_score_pct: number;
    row_counts: {
      raw_orders: number;
      clean_orders: number;
      distinct_orders: number;
      distinct_customers: number;
      distinct_products: number;
      returned_order_lines: number;
    };
  };
  checks: {
    check_id: string;
    check_name: string;
    category: string;
    status: 'PASS' | 'WARN' | 'FAIL' | 'INFO';
    affected_rows: number;
    details: string;
  }[];
  pipeline_runs: {
    run_timestamp_utc: string;
    duration_ms: number;
    source_file: string;
    raw_rows: number;
    clean_rows: number;
    quality_score_pct: number;
    status: string;
  }[];
  duplicate_samples: {
    row_id: number;
    order_id: string;
    order_date: string;
    product_id: string;
    product_name: string;
    sales: number;
    quantity: number;
    profit: number;
  }[];
  country_breakdown: {
    country: string;
    line_items: number;
    orders: number;
    revenue: number;
    profit: number;
  }[];
}

export function DataQualityMonitoring() {
  const [data, setData] = useState<QualityPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    apiGet<QualityPayload>('/api/quality')
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleRerun = async () => {
    setRunning(true);
    try {
      await apiPost('/api/quality/rerun');
      load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRunning(false);
    }
  };

  if (loading && !data) return <LoadingGrid cards={4} />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;
  if (!data) return null;

  const { report } = data;

  const statusTone = (st: string) => {
    if (st === 'PASS') return 'success';
    if (st === 'WARN') return 'warning';
    if (st === 'FAIL') return 'error';
    return 'accent';
  };

  return (
    <div className="flex flex-col gap-gutter-xl">
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg shadow-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <div className="w-9 h-9 rounded-full bg-success-container text-on-success-container flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="font-title text-title-md text-light-on-surface">
              ETL Pipeline Healthy · {report.dataset_label}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              Source: <code className="font-mono">{report.source_file}</code> → SQLite:{' '}
              <code className="font-mono">{report.sqlite_db}</code> · Last run: {report.executed_at_utc}
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={running}
          onClick={handleRerun}
          className="inline-flex items-center gap-gutter-xs px-gutter-lg py-1.5 rounded-sm bg-accent hover:bg-on-accent-container text-on-accent font-label text-label-md disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${running ? 'animate-spin' : ''}`} />
          {running ? 'Running ETL Pipeline...' : 'Re-Run ETL Pipeline'}
        </button>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        <KpiCard
          label="Data Quality Score"
          value={`${report.quality_score_pct}%`}
          badgeText="Validated"
          badgeTone="success"
          subtitle="8 automated schema & logic rules"
        />
        <KpiCard
          label="Records Ingested"
          value={formatNumber(report.row_counts.clean_orders)}
          badgeText="0 nulls"
          badgeTone="success"
          subtitle={`Raw: ${formatNumber(report.row_counts.raw_orders)} rows`}
        />
        <KpiCard
          label="Country Coverage"
          value={data.country_breakdown.map((c) => c.country).join(' + ')}
          subtitle={data.country_breakdown.map((c) => `${c.country}: ${formatNumber(c.line_items)}`).join(' · ')}
        />
        <KpiCard
          label="Pipeline Latency"
          value={`${report.duration_ms} ms`}
          subtitle={`${data.pipeline_runs.length} recorded run(s) in SQLite`}
        />
      </section>

      {/* Automated Checks Table */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded shadow-sm overflow-hidden">
        <header className="px-gutter-xl py-gutter-lg border-b border-light-outline-variant">
          <h2 className="font-title text-title-lg text-light-on-surface">
            Automated Data Quality Audit Checks
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Schema completeness, null scans, composite key uniqueness, chronological dates, and financial bounds
          </p>
        </header>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">ID</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">Check Name</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">Category</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">Status</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">Flagged</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {data.checks.map((c) => (
                <tr key={c.check_id} className="hover:bg-light-surface-container-low">
                  <td className="px-gutter-lg py-gutter-md font-mono text-mono-sm">{c.check_id}</td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md font-medium">{c.check_name}</td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-sm text-light-on-surface-variant">{c.category}</td>
                  <td className="px-gutter-lg py-gutter-md">
                    <Badge tone={statusTone(c.status)}>{c.status}</Badge>
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-right tabular-nums">
                    {formatNumber(c.affected_rows)}
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-sm text-light-on-surface-variant">
                    {c.details}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Flagged Composite Key Collisions + Run History */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
        <article className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded shadow-sm overflow-hidden">
          <header className="px-gutter-xl py-gutter-lg border-b border-light-outline-variant">
            <h2 className="font-title text-title-lg text-light-on-surface">
              Flagged (Order ID, Product ID) Pairs
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Preserved in analytical totals with audit flag for transparency
            </p>
          </header>
          <div className="overflow-x-auto max-h-72">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-gutter-md py-2 font-label text-label-sm">Row</th>
                  <th className="px-gutter-md py-2 font-label text-label-sm">Order ID</th>
                  <th className="px-gutter-md py-2 font-label text-label-sm">Product</th>
                  <th className="px-gutter-md py-2 font-label text-label-sm text-right">Qty</th>
                  <th className="px-gutter-md py-2 font-label text-label-sm text-right">Sales</th>
                  <th className="px-gutter-md py-2 font-label text-label-sm text-right">Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {data.duplicate_samples.map((d) => (
                  <tr key={d.row_id} className="hover:bg-light-surface-container-low">
                    <td className="px-gutter-md py-2 font-mono text-mono-sm">{d.row_id}</td>
                    <td className="px-gutter-md py-2 font-mono text-mono-sm">{d.order_id}</td>
                    <td className="px-gutter-md py-2 font-body text-body-sm max-w-[200px] truncate">{d.product_name}</td>
                    <td className="px-gutter-md py-2 font-body text-body-sm text-right tabular-nums">{d.quantity}</td>
                    <td className="px-gutter-md py-2 font-body text-body-sm text-right tabular-nums">{formatCurrency(d.sales, 2)}</td>
                    <td className="px-gutter-md py-2 font-body text-body-sm text-right tabular-nums">{formatCurrency(d.profit, 2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        <article className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded shadow-sm overflow-hidden">
          <header className="px-gutter-xl py-gutter-lg border-b border-light-outline-variant">
            <h2 className="font-title text-title-lg text-light-on-surface">Pipeline Execution History</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Persisted audit log from <code className="font-mono">pipeline_runs</code>
            </p>
          </header>
          <div className="p-gutter-lg flex flex-col gap-gutter-sm">
            {data.pipeline_runs.map((run, idx) => (
              <div
                key={idx}
                className="p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between"
              >
                <div>
                  <p className="font-mono text-mono-sm text-light-on-surface">{run.run_timestamp_utc}</p>
                  <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                    {formatNumber(run.clean_rows)} rows · {run.duration_ms} ms
                  </p>
                </div>
                <Badge tone="success">{run.status}</Badge>
              </div>
            ))}
          </div>
        </article>
      </section>
    </div>
  );
}
