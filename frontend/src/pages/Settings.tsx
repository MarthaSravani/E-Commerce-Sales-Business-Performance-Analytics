import { useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { useFilters } from '../context/FiltersContext';
import { useSettings } from '../context/SettingsContext';
import { formatNumber } from '../lib/formatters';

export function Settings() {
  const { settings, updateSettings, resetSettings } = useSettings();
  const { health } = useFilters();
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSaveToast = () => {
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="max-w-4xl flex flex-col gap-gutter-xl">
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
        <header className="border-b border-light-outline-variant pb-gutter-md flex items-center justify-between">
          <div>
            <h2 className="font-title text-title-lg text-light-on-surface">Analyst &amp; Display Preferences</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Persisted in browser storage across NEXUS BI sessions
            </p>
          </div>
          {savedNotice && (
            <span className="px-3 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
              Preferences Saved
            </span>
          )}
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-lg">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">Analyst Display Name</span>
            <input
              type="text"
              value={settings.analystName}
              onChange={(e) => updateSettings({ analystName: e.target.value })}
              className="rounded-sm border border-light-outline-variant px-gutter-md py-2 font-body text-body-md"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">Role Title</span>
            <input
              type="text"
              value={settings.analystRole}
              onChange={(e) => updateSettings({ analystRole: e.target.value })}
              className="rounded-sm border border-light-outline-variant px-gutter-md py-2 font-body text-body-md"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">KPI Currency Precision</span>
            <select
              value={settings.currencyDecimals}
              onChange={(e) => updateSettings({ currencyDecimals: Number(e.target.value) as 0 | 2 })}
              className="rounded-sm border border-light-outline-variant px-gutter-md py-2 font-body text-body-md"
            >
              <option value={0}>Whole Dollars ($2,326,534)</option>
              <option value={2}>Cents Precision ($2,326,534.35)</option>
            </select>
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">SQL Workbench Max Rows</span>
            <select
              value={settings.sqlRowLimit}
              onChange={(e) => updateSettings({ sqlRowLimit: Number(e.target.value) })}
              className="rounded-sm border border-light-outline-variant px-gutter-md py-2 font-body text-body-md"
            >
              <option value={100}>100 rows</option>
              <option value={200}>200 rows (Default)</option>
              <option value={500}>500 rows</option>
              <option value={1000}>1,000 rows</option>
            </select>
          </label>
        </div>

        <div className="pt-gutter-sm border-t border-light-outline-variant flex items-center justify-between">
          <label className="inline-flex items-center gap-gutter-sm font-body text-body-md text-light-on-surface cursor-pointer">
            <input
              type="checkbox"
              checked={settings.showDatasetBanner}
              onChange={(e) => updateSettings({ showDatasetBanner: e.target.checked })}
              className="rounded-xs text-accent"
            />
            Show "Fictional Sample Retail Data" disclosure badge in top header
          </label>

          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={resetSettings}
              className="inline-flex items-center gap-1 px-gutter-md py-1.5 rounded-sm border border-light-outline-variant hover:bg-light-surface-container-low font-label text-label-md"
            >
              <RotateCcw className="w-4 h-4" /> Restore Defaults
            </button>
            <button
              type="button"
              onClick={handleSaveToast}
              className="inline-flex items-center gap-1 px-gutter-lg py-1.5 rounded-sm bg-accent text-on-accent hover:bg-on-accent-container font-label text-label-md"
            >
              <Save className="w-4 h-4" /> Apply
            </button>
          </div>
        </div>
      </section>

      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
        <h2 className="font-title text-title-lg text-light-on-surface">System &amp; Dataset Metadata</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md font-body text-body-md">
          <div className="p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant">Active Dataset</span>
            <p className="font-title text-title-md mt-0.5">
              {health?.dataset_label || 'Sample Superstore (Fictional Sample Retail Data)'}
            </p>
          </div>
          <div className="p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant">SQLite Warehouse</span>
            <p className="font-mono text-mono-sm mt-0.5">
              data/nexus_bi.db ({health ? `${formatNumber(health.row_count)} rows` : '10,194 rows'})
            </p>
          </div>
          <div className="p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant">Date Coverage</span>
            <p className="font-body text-body-md mt-0.5 tabular-nums">
              {health ? `${health.min_date} to ${health.max_date}` : '2023-01-03 to 2026-12-30'}
            </p>
          </div>
          <div className="p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant">API Documentation</span>
            <p className="font-mono text-mono-sm mt-0.5">http://127.0.0.1:8000/docs</p>
          </div>
        </div>
      </section>
    </div>
  );
}
