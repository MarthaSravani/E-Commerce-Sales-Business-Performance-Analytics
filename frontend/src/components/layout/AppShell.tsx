import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BadgeCheck,
  Bell,
  Calendar,
  ChevronDown,
  Database,
  FileText,
  Globe,
  LayoutDashboard,
  Menu,
  Package,
  RotateCcw,
  Settings as SettingsIcon,
  TrendingUp,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useFilters } from '../../context/FiltersContext';
import { useSettings } from '../../context/SettingsContext';
import { formatNumber } from '../../lib/formatters';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/sales', label: 'Sales Analytics', icon: TrendingUp },
  { to: '/products', label: 'Product Performance', icon: Package },
  { to: '/regional', label: 'Regional Analysis', icon: Globe },
  { to: '/customers', label: 'Customer Intelligence', icon: Users },
  { to: '/shipping', label: 'Order & Shipping Analytics', icon: Truck },
  { to: '/explorer', label: 'Data Explorer', icon: Database },
  { to: '/quality', label: 'Data Quality', icon: BadgeCheck },
  { to: '/reports', label: 'Reports & Exports', icon: FileText },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Executive Overview',
  '/sales': 'Sales Analytics',
  '/products': 'Product Performance',
  '/regional': 'Regional Analysis',
  '/customers': 'Customer Intelligence',
  '/shipping': 'Order & Shipping Analytics',
  '/explorer': 'Data Explorer',
  '/quality': 'Data Quality & Pipeline Monitoring',
  '/reports': 'Reports & Exports',
  '/settings': 'Settings',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { filters, setFilter, resetFilters, hasActiveFilters, options, alerts, health } = useFilters();
  const { settings } = useSettings();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const pageTitle = ROUTE_TITLES[location.pathname] || 'NEXUS BI';
  const showGlobalFilters = !['/quality', '/settings'].includes(location.pathname);

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full">
      <div className="flex flex-col">
        <div className="h-16 px-gutter-lg flex items-center justify-between border-b border-light-primary-container">
          <div className="flex items-center gap-gutter-md">
            <div className="w-8 h-8 rounded-sm bg-accent flex items-center justify-center shrink-0">
              <svg
                className="w-5 h-5 text-on-accent"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M3 3v18h18" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M7 15l4-4 4 3 5-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div className="flex flex-col">
              <span className="font-title text-title-md text-light-on-primary tracking-tight">
                NEXUS BI
              </span>
              <span className="font-label text-label-sm text-light-on-primary-container">
                E-Commerce Intelligence
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="lg:hidden p-1 rounded-sm text-light-on-primary-container hover:bg-light-primary-container"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav aria-label="Primary Navigation" className="p-gutter-md flex flex-col gap-gutter-xs">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-gutter-md px-gutter-md py-gutter-sm rounded-sm font-label text-label-lg transition-colors duration-state-change ${
                  isActive
                    ? 'bg-accent text-on-accent'
                    : 'text-light-on-primary-container hover:bg-light-primary-container hover:text-light-on-primary'
                }`
              }
            >
              <Icon className="w-[18px] h-[18px] shrink-0" />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="p-gutter-lg border-t border-light-primary-container">
        <div className="p-gutter-md rounded-sm bg-light-primary-container flex flex-col gap-gutter-xs">
          <div className="flex items-center gap-gutter-sm">
            <span className="w-2 h-2 rounded-full bg-success shrink-0" aria-hidden="true" />
            <span className="font-label text-label-sm text-light-on-primary">
              Sample Superstore
            </span>
          </div>
          <span className="font-body text-body-sm text-light-on-primary-container tabular-nums">
            {health ? `${formatNumber(health.row_count)} records · 2023–2026` : '10,194 records · 2023–2026'}
          </span>
          <span className="font-label text-[10px] text-light-inverse-primary">
            Fictional sample retail data
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-light-background text-light-on-surface">
      {/* Desktop Persistent Left Sidebar */}
      <aside className="w-60 shrink-0 bg-light-primary text-light-on-primary hidden lg:flex flex-col border-r border-light-primary-container sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[85vw] bg-light-primary text-light-on-primary h-full z-10 shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Workspace Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-xl py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Toggle navigation"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-sm border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-gutter-sm">
              <h1 className="font-headline text-headline-md text-light-on-surface">{pageTitle}</h1>
              {settings.showDatasetBanner && (
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full bg-accent-container text-on-accent-container font-label text-label-sm">
                  Fictional Sample Retail Data
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            {showGlobalFilters && (
              <>
                <div className="flex items-center gap-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-sm px-gutter-md py-1.5">
                  <Calendar className="w-4 h-4 text-light-on-surface-variant shrink-0" />
                  <select
                    aria-label="Global Date Range"
                    value={filters.dateRange}
                    onChange={(e) => setFilter('dateRange', e.target.value)}
                    className="bg-transparent border-0 p-0 pr-6 font-label text-label-md text-light-on-surface focus:ring-0"
                  >
                    <option value="all">All Years (2023–2026)</option>
                    <option value="fy2026">FY 2026 (Jan–Dec)</option>
                    <option value="fy2025">FY 2025 (Jan–Dec)</option>
                    <option value="fy2024">FY 2024 (Jan–Dec)</option>
                    <option value="fy2023">FY 2023 (Jan–Dec)</option>
                    <option value="q4_2026">Q4 2026 (Oct–Dec)</option>
                    <option value="custom">Custom Range</option>
                  </select>
                </div>

                {filters.dateRange === 'custom' && (
                  <div className="flex items-center gap-gutter-xs">
                    <input
                      type="date"
                      aria-label="Start Date"
                      value={filters.startDate}
                      min={options?.date_bounds.min_date || '2023-01-03'}
                      max={options?.date_bounds.max_date || '2026-12-30'}
                      onChange={(e) => setFilter('startDate', e.target.value)}
                      className="bg-light-surface-container-lowest border border-light-outline-variant rounded-sm px-2 py-1 font-label text-label-sm text-light-on-surface"
                    />
                    <span className="text-light-on-surface-variant text-body-sm">to</span>
                    <input
                      type="date"
                      aria-label="End Date"
                      value={filters.endDate}
                      min={options?.date_bounds.min_date || '2023-01-03'}
                      max={options?.date_bounds.max_date || '2026-12-30'}
                      onChange={(e) => setFilter('endDate', e.target.value)}
                      className="bg-light-surface-container-lowest border border-light-outline-variant rounded-sm px-2 py-1 font-label text-label-sm text-light-on-surface"
                    />
                  </div>
                )}

                <select
                  aria-label="Region Filter"
                  value={filters.region}
                  onChange={(e) => setFilter('region', e.target.value)}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-sm px-gutter-md py-1.5 pr-7 font-label text-label-md text-light-on-surface"
                >
                  <option value="All">All Regions</option>
                  {(options?.regions || ['Central', 'East', 'South', 'West']).map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Customer Segment Filter"
                  value={filters.segment}
                  onChange={(e) => setFilter('segment', e.target.value)}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-sm px-gutter-md py-1.5 pr-7 font-label text-label-md text-light-on-surface"
                >
                  <option value="All">All Segments</option>
                  {(options?.segments || ['Consumer', 'Corporate', 'Home Office']).map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Product Category Filter"
                  value={filters.category}
                  onChange={(e) => setFilter('category', e.target.value)}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-sm px-gutter-md py-1.5 pr-7 font-label text-label-md text-light-on-surface"
                >
                  <option value="All">All Categories</option>
                  {(options?.categories || ['Furniture', 'Office Supplies', 'Technology']).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    title="Reset all global filters"
                    className="inline-flex items-center gap-1 px-gutter-sm py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container text-light-on-surface font-label text-label-sm"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset
                  </button>
                )}

                <div className="h-6 w-px bg-light-outline-variant mx-gutter-xs hidden sm:block" />
              </>
            )}

            {/* Notifications Popover */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative inline-flex items-center justify-center w-9 h-9 rounded-sm text-light-on-surface-variant bg-light-surface-container-lowest border border-light-outline-variant hover:bg-light-surface-container-low"
              >
                <Bell className="w-5 h-5" />
                {alerts.length > 0 && (
                  <span
                    role="status"
                    aria-label="Unread alerts"
                    className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-accent"
                  />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-light-surface-container-lowest border border-light-outline-variant rounded shadow-lg p-gutter-md z-40">
                  <div className="flex items-center justify-between pb-gutter-sm border-b border-light-outline-variant">
                    <span className="font-title text-title-md text-light-on-surface">
                      Dataset Alerts ({alerts.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('/products');
                      }}
                      className="font-label text-label-sm text-accent hover:underline"
                    >
                      Inspect Margins
                    </button>
                  </div>
                  <div className="mt-gutter-sm flex flex-col gap-gutter-sm max-h-72 overflow-y-auto">
                    {alerts.length === 0 ? (
                      <p className="font-body text-body-sm text-light-on-surface-variant py-2">
                        No active alerts for current filters.
                      </p>
                    ) : (
                      alerts.map((a, idx) => (
                        <div
                          key={idx}
                          className="p-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant"
                        >
                          <p className="font-label text-label-md text-light-on-surface">{a.title}</p>
                          <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                            {a.detail}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Analyst Profile Menu */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                className="inline-flex items-center gap-gutter-sm pl-gutter-xs pr-gutter-sm py-1 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low"
              >
                <span className="w-7 h-7 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm flex items-center justify-center">
                  {settings.analystInitials}
                </span>
                <span className="hidden xl:inline font-label text-label-md text-light-on-surface">
                  {settings.analystName}
                </span>
                <ChevronDown className="w-4 h-4 text-light-on-surface-variant" />
              </button>
              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-light-surface-container-lowest border border-light-outline-variant rounded shadow-lg py-gutter-xs z-40">
                  <div className="px-gutter-md py-gutter-sm border-b border-light-outline-variant">
                    <p className="font-title text-title-md text-light-on-surface">{settings.analystName}</p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">{settings.analystRole}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/reports');
                    }}
                    className="w-full text-left px-gutter-md py-2 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
                  >
                    Reports &amp; Exports
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/quality');
                    }}
                    className="w-full text-left px-gutter-md py-2 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
                  >
                    Pipeline Monitoring
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/settings');
                    }}
                    className="w-full text-left px-gutter-md py-2 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
                  >
                    Workspace Settings
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-page-margin flex flex-col gap-gutter-xl">{children}</main>
      </div>
    </div>
  );
}
