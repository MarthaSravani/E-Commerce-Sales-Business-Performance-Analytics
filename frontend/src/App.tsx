import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { FiltersProvider } from './context/FiltersContext';
import { SettingsProvider } from './context/SettingsContext';
import { CustomerIntelligence } from './pages/CustomerIntelligence';
import { DataExplorer } from './pages/DataExplorer';
import { DataQualityMonitoring } from './pages/DataQualityMonitoring';
import { ExecutiveOverview } from './pages/ExecutiveOverview';
import { OrderShippingAnalytics } from './pages/OrderShippingAnalytics';
import { ProductPerformance } from './pages/ProductPerformance';
import { RegionalAnalysis } from './pages/RegionalAnalysis';
import { ReportsExports } from './pages/ReportsExports';
import { SalesAnalytics } from './pages/SalesAnalytics';
import { Settings } from './pages/Settings';

export function App() {
  return (
    <SettingsProvider>
      <FiltersProvider>
        <BrowserRouter>
          <AppShell>
            <Routes>
              <Route path="/" element={<ExecutiveOverview />} />
              <Route path="/sales" element={<SalesAnalytics />} />
              <Route path="/products" element={<ProductPerformance />} />
              <Route path="/regional" element={<RegionalAnalysis />} />
              <Route path="/customers" element={<CustomerIntelligence />} />
              <Route path="/shipping" element={<OrderShippingAnalytics />} />
              <Route path="/explorer" element={<DataExplorer />} />
              <Route path="/quality" element={<DataQualityMonitoring />} />
              <Route path="/reports" element={<ReportsExports />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AppShell>
        </BrowserRouter>
      </FiltersProvider>
    </SettingsProvider>
  );
}

export default App;
