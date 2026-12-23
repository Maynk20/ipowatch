import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { ThemeProvider, useTheme } from '@/src/contexts/ThemeContext';
import { AppStateProvider } from '@/src/contexts/AppStateContext';
import { TooltipProvider } from '@/src/components/ui/tooltip';
import { AppShell } from '@/src/components/layout/AppShell';
import { DashboardPage } from '@/src/pages/DashboardPage';
import { IpoDetailPage } from '@/src/pages/IpoDetailPage';
import { CalculatorPage } from '@/src/pages/CalculatorPage';
import { AllotmentPage } from '@/src/pages/AllotmentPage';
import { CalendarPage } from '@/src/pages/CalendarPage';
import { WatchlistPage } from '@/src/pages/WatchlistPage';
import { NotFoundPage } from '@/src/pages/NotFoundPage';

function AppRoutes() {
  const { theme } = useTheme();
  return (
    <TooltipProvider delayDuration={180}>
      <AppStateProvider>
        <BrowserRouter>
          <AppShell>
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/ipo/:slug" element={<IpoDetailPage />} />
              <Route path="/calculator" element={<CalculatorPage />} />
              <Route path="/allotment" element={<AllotmentPage />} />
              <Route path="/calendar" element={<CalendarPage />} />
              <Route path="/watchlist" element={<WatchlistPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </AppShell>
          <Toaster
            theme={theme}
            position="bottom-right"
            toastOptions={{
              className: 'font-sans text-xs border-border',
            }}
          />
        </BrowserRouter>
      </AppStateProvider>
    </TooltipProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppRoutes />
    </ThemeProvider>
  );
}
