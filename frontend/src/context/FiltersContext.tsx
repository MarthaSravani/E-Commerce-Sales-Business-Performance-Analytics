import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { apiGet, buildFilterQuery, GlobalFiltersState } from '../lib/api';

export interface FilterOptions {
  regions: string[];
  segments: string[];
  categories: string[];
  subcategories: { category: string; sub_category: string }[];
  ship_modes: string[];
  years: number[];
  date_bounds: { min_date: string; max_date: string };
}

export interface AlertItem {
  severity: 'warning' | 'info';
  title: string;
  detail: string;
}

interface FiltersContextValue {
  filters: GlobalFiltersState;
  setFilter: <K extends keyof GlobalFiltersState>(key: K, value: GlobalFiltersState[K]) => void;
  resetFilters: () => void;
  hasActiveFilters: boolean;
  options: FilterOptions | null;
  alerts: AlertItem[];
  health: {
    row_count: number;
    order_count: number;
    min_date: string;
    max_date: string;
    dataset_label: string;
  } | null;
}

const DEFAULT_FILTERS: GlobalFiltersState = {
  dateRange: 'all',
  startDate: '2023-01-03',
  endDate: '2026-12-30',
  region: 'All',
  segment: 'All',
  category: 'All',
  subCategory: 'All',
};

const FiltersContext = createContext<FiltersContextValue | undefined>(undefined);

export function FiltersProvider({ children }: { children: React.ReactNode }) {
  const [filters, setFilters] = useState<GlobalFiltersState>(DEFAULT_FILTERS);
  const [options, setOptions] = useState<FilterOptions | null>(null);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [health, setHealth] = useState<FiltersContextValue['health']>(null);

  useEffect(() => {
    apiGet<FilterOptions>('/api/filters/options').then(setOptions).catch(() => {});
    apiGet<FiltersContextValue['health']>('/api/health').then(setHealth).catch(() => {});
  }, []);

  useEffect(() => {
    const qs = buildFilterQuery(filters);
    apiGet<{ alerts: AlertItem[] }>(`/api/overview?${qs}`)
      .then((d) => setAlerts(d.alerts || []))
      .catch(() => {});
  }, [filters]);

  const setFilter = <K extends keyof GlobalFiltersState>(key: K, value: GlobalFiltersState[K]) => {
    setFilters((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'category') {
        next.subCategory = 'All';
      }
      return next;
    });
  };

  const resetFilters = () => setFilters(DEFAULT_FILTERS);

  const hasActiveFilters = useMemo(
    () =>
      filters.dateRange !== 'all' ||
      filters.region !== 'All' ||
      filters.segment !== 'All' ||
      filters.category !== 'All' ||
      filters.subCategory !== 'All',
    [filters]
  );

  return (
    <FiltersContext.Provider
      value={{ filters, setFilter, resetFilters, hasActiveFilters, options, alerts, health }}
    >
      {children}
    </FiltersContext.Provider>
  );
}

export function useFilters(): FiltersContextValue {
  const ctx = useContext(FiltersContext);
  if (!ctx) throw new Error('useFilters must be used inside FiltersProvider');
  return ctx;
}
