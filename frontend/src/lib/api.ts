export interface GlobalFiltersState {
  dateRange: string;
  startDate: string;
  endDate: string;
  region: string;
  segment: string;
  category: string;
  subCategory: string;
}

export function buildFilterQuery(
  filters: GlobalFiltersState,
  extra?: Record<string, string | number | boolean | undefined>
): string {
  const params = new URLSearchParams();
  params.set('date_range', filters.dateRange || 'all');
  if (filters.dateRange === 'custom') {
    if (filters.startDate) params.set('start_date', filters.startDate);
    if (filters.endDate) params.set('end_date', filters.endDate);
  }
  if (filters.region && filters.region !== 'All') params.set('region', filters.region);
  if (filters.segment && filters.segment !== 'All') params.set('segment', filters.segment);
  if (filters.category && filters.category !== 'All') params.set('category', filters.category);
  if (filters.subCategory && filters.subCategory !== 'All') params.set('sub_category', filters.subCategory);

  if (extra) {
    Object.entries(extra).forEach(([k, v]) => {
      if (v !== undefined && v !== '') {
        params.set(k, String(v));
      }
    });
  }
  return params.toString();
}

export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, { signal });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      if (body?.detail) detail = body.detail;
    } catch {
      // ignore json parse error
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export async function apiPost<T>(path: string, payload?: unknown): Promise<T> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload !== undefined ? JSON.stringify(payload) : undefined,
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      if (body?.detail) detail = body.detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export function getExportUrl(
  kind: 'csv' | 'excel' | 'pdf',
  filters: GlobalFiltersState,
  dataset = 'orders'
): string {
  const extra = kind === 'csv' ? { dataset } : { save_copy: 'true' };
  const qs = buildFilterQuery(filters, extra);
  return `/api/exports/${kind}?${qs}`;
}
