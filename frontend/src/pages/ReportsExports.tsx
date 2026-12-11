import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Table } from 'lucide-react';
import { useFilters } from '../context/FiltersContext';
import { apiGet, getExportUrl } from '../lib/api';
import { formatNumber } from '../lib/formatters';
import { Badge } from '../components/ui/Badge';
import { ErrorBanner, LoadingGrid } from '../components/ui/StateViews';

interface CatalogPayload {
  generated_files: { name: string; folder: string; size_bytes: number }[];
  templates: { id: string; title: string; format: 'PDF' | 'XLSX' | 'CSV'; description: string }[];
}

export function ReportsExports() {
  const { filters } = useFilters();
  const [catalog, setCatalog] = useState<CatalogPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCatalog = () => {
    setLoading(true);
    setError(null);
    apiGet<CatalogPayload>('/api/reports/catalog')
      .then(setCatalog)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCatalog();
  }, []);

  const getDownloadHref = (id: string) => {
    if (id === 'executive_pdf') return getExportUrl('pdf', filters);
    if (id === 'executive_excel') return getExportUrl('excel', filters);
    const dataset = id.replace('_csv', '');
    return getExportUrl('csv', filters, dataset);
  };

  if (loading && !catalog) return <LoadingGrid cards={3} />;
  if (error) return <ErrorBanner message={error} onRetry={loadCatalog} />;

  return (
    <div className="flex flex-col gap-gutter-xl">
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg shadow-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h2 className="font-title text-title-lg text-light-on-surface">
            Dynamic Report &amp; Export Center
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            All exports dynamically apply your active top-bar filters: Date={filters.dateRange}, Region={filters.region}, Segment={filters.segment}, Category={filters.category}
          </p>
        </div>
        <button
          type="button"
          onClick={loadCatalog}
          className="px-gutter-md py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-md"
        >
          Refresh Workspace Files
        </button>
      </section>

      {/* Templates Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg">
        {(catalog?.templates || []).map((t) => {
          const Icon =
            t.format === 'PDF' ? FileText : t.format === 'XLSX' ? FileSpreadsheet : Table;
          const tone = t.format === 'PDF' ? 'error' : t.format === 'XLSX' ? 'success' : 'accent';
          return (
            <article
              key={t.id}
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl shadow-sm flex flex-col justify-between gap-gutter-lg"
            >
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-sm bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center">
                    <Icon className="w-5 h-5 text-light-primary" />
                  </div>
                  <Badge tone={tone}>{t.format}</Badge>
                </div>
                <h3 className="font-title text-title-md text-light-on-surface">{t.title}</h3>
                <p className="font-body text-body-sm text-light-on-surface-variant">{t.description}</p>
              </div>
              <a
                href={getDownloadHref(t.id)}
                onClick={() => setTimeout(loadCatalog, 1200)}
                className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-2 rounded-sm bg-accent hover:bg-on-accent-container text-on-accent font-label text-label-md"
              >
                <Download className="w-4 h-4" />
                Generate &amp; Download {t.format}
              </a>
            </article>
          );
        })}
      </section>

      {/* Persisted Artifacts in reports/ and excel/ */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded shadow-sm overflow-hidden">
        <header className="px-gutter-xl py-gutter-lg border-b border-light-outline-variant">
          <h2 className="font-title text-title-lg text-light-on-surface">
            Workspace Output Artifacts ({catalog?.generated_files.length || 0})
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Saved inside <code className="font-mono">reports/</code> and <code className="font-mono">excel/</code>
          </p>
        </header>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">File Name</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">Folder</th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">Size</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {(catalog?.generated_files || []).map((f) => (
                <tr key={`${f.folder}-${f.name}`} className="hover:bg-light-surface-container-low">
                  <td className="px-gutter-lg py-gutter-md font-mono text-mono-sm text-light-on-surface">{f.name}</td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-sm text-light-on-surface-variant">{f.folder}/</td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-sm text-right tabular-nums">
                    {formatNumber(Math.round(f.size_bytes / 1024))} KB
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
