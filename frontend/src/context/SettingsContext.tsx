import React, { createContext, useContext, useEffect, useState } from 'react';

export interface AppSettings {
  analystName: string;
  analystInitials: string;
  analystRole: string;
  currencyDecimals: 0 | 2;
  tableDensity: 'comfortable' | 'compact';
  showDatasetBanner: boolean;
  sqlRowLimit: number;
}

const DEFAULT_SETTINGS: AppSettings = {
  analystName: 'Alex Morgan',
  analystInitials: 'AM',
  analystRole: 'Lead BI Analyst',
  currencyDecimals: 0,
  tableDensity: 'comfortable',
  showDatasetBanner: true,
  sqlRowLimit: 200,
};

interface SettingsContextValue {
  settings: AppSettings;
  updateSettings: (partial: Partial<AppSettings>) => void;
  resetSettings: () => void;
}

const STORAGE_KEY = 'nexus_bi_settings_v1';
const SettingsContext = createContext<SettingsContextValue | undefined>(undefined);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      // ignore storage errors
    }
    return DEFAULT_SETTINGS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  const updateSettings = (partial: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      if (partial.analystName !== undefined) {
        const parts = partial.analystName.trim().split(/\s+/).filter(Boolean);
        next.analystInitials =
          parts.length >= 2
            ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
            : (parts[0]?.slice(0, 2) || 'NB').toUpperCase();
      }
      return next;
    });
  };

  const resetSettings = () => setSettings(DEFAULT_SETTINGS);

  return (
    <SettingsContext.Provider value={{ settings, updateSettings, resetSettings }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}
