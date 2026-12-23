import { useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Bookmark,
  Calculator,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  Info,
  LayoutGrid,
  Moon,
  RefreshCw,
  Search,
  Sun,
  User,
  X,
} from 'lucide-react';
import { APP_CONFIG } from '@/src/config/appConfig';
import { useTheme } from '@/src/contexts/ThemeContext';
import { useAppState } from '@/src/contexts/AppStateContext';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/src/components/ui/tooltip';
import { AccountSyncModal } from '@/src/components/layout/AccountSyncModal';
import { CompareDockAndDrawer } from '@/src/components/compare/CompareDrawer';
import { cn } from '@/src/lib/utils';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', mobileLabel: 'Board', icon: LayoutGrid, exact: true },
  { to: '/calendar', label: 'Calendar', mobileLabel: 'Calendar', icon: CalendarDays },
  { to: '/calculator', label: 'Calculator', mobileLabel: 'Calc', icon: Calculator },
  { to: '/allotment', label: 'Allotment', mobileLabel: 'Allotment', icon: CheckCircle2 },
  { to: '/watchlist', label: 'Watchlist', mobileLabel: 'Watchlist', icon: Bookmark },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { theme, toggleTheme } = useTheme();
  const {
    watchlistSlugs,
    globalSearch,
    setGlobalSearch,
    setAccountModalOpen,
    supabaseUser,
    feedMeta,
    refreshLiveData,
    switchToDemoData,
  } = useAppState();
  const location = useLocation();
  const navigate = useNavigate();
  const [noticeDismissed, setNoticeDismissed] = useState(() => {
    try {
      return localStorage.getItem(APP_CONFIG.storageKeys.noticeDismissed) === 'true';
    } catch {
      return false;
    }
  });
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [showSources, setShowSources] = useState(false);

  const dataMode = feedMeta.mode;

  const handleDismissNotice = () => {
    setNoticeDismissed(true);
    try {
      localStorage.setItem(APP_CONFIG.storageKeys.noticeDismissed, 'true');
    } catch {
      // ignore
    }
  };

  const handleSearchChange = (value: string) => {
    setGlobalSearch(value);
    if (value.trim() && location.pathname !== '/') {
      navigate('/');
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground transition-colors duration-200">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between gap-3 px-4 sm:px-6 lg:gap-8">
          {/* Brand zone */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/"
              className="flex items-center gap-2 text-base font-bold tracking-tight text-foreground whitespace-nowrap shrink-0"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-foreground text-background text-xs font-bold">
                ID
              </span>
              <span>{APP_CONFIG.brandName}</span>
            </Link>
          </div>

          {/* Primary desktop nav links */}
          <nav className="hidden lg:flex items-center gap-6" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.exact}
                className={({ isActive }) =>
                  cn(
                    'relative inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 py-1 text-sm font-medium transition-colors',
                    isActive
                      ? 'text-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span>{item.label}</span>
                    {item.to === '/watchlist' && watchlistSlugs.length > 0 && (
                      <span className="font-mono text-[11px] font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                        {watchlistSlugs.length}
                      </span>
                    )}
                    {isActive && (
                      <span
                        className="absolute -bottom-[17px] left-0 right-0 h-[2px] bg-foreground"
                        aria-hidden="true"
                      />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Right action zone */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Desktop search input */}
            <div className="relative hidden md:block w-52 xl:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Search company, sector…"
                aria-label="Search IPOs by company name, sector, or symbol"
                className="h-8 w-full rounded-lg border border-border bg-card pl-8 pr-7 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              {globalSearch && (
                <button
                  type="button"
                  onClick={() => setGlobalSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            {/* Mobile search toggle */}
            <button
              type="button"
              onClick={() => setShowMobileSearch((v) => !v)}
              aria-label="Toggle search"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-hover hover:text-foreground md:hidden cursor-pointer"
            >
              <Search className="h-4 w-4" />
            </button>

            {/* Live Refresh button */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => void refreshLiveData()}
                  disabled={feedMeta.isSyncing}
                  aria-label="Refresh live IPO data"
                  className="inline-flex h-9 w-9 sm:w-auto items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-card sm:px-3 text-xs font-medium text-foreground transition-colors hover:bg-surface-hover disabled:opacity-60 cursor-pointer"
                >
                  <RefreshCw className={cn('h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400', feedMeta.isSyncing && 'animate-spin')} />
                  <span className="hidden sm:inline">
                    {feedMeta.isSyncing ? 'Syncing…' : 'Refresh'}
                  </span>
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                Fetch latest live Indian IPO &amp; GMP quotes
              </TooltipContent>
            </Tooltip>

            {/* Data mode label (unboxed minimal typography) */}
            {dataMode === 'demo' && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => void refreshLiveData()}
                    className="hidden sm:inline-flex items-center gap-1 whitespace-nowrap px-2 py-1 text-[11px] font-medium text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                  >
                    <Info className="h-3 w-3" />
                    {APP_CONFIG.demoModeLabel}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="max-w-xs leading-relaxed">
                  {APP_CONFIG.demoTooltipText}
                </TooltipContent>
              </Tooltip>
            )}

            {/* Theme toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-surface-hover hover:text-foreground cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Account / Supabase sync button */}
            <button
              type="button"
              onClick={() => setAccountModalOpen(true)}
              aria-label="Account and cloud sync"
              className="flex h-9 w-9 xl:w-auto items-center justify-center gap-1.5 rounded-lg border border-border bg-card xl:px-3 text-xs font-medium text-foreground transition-colors hover:bg-surface-hover cursor-pointer"
            >
              <User className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="hidden xl:inline">
                {supabaseUser ? 'Synced' : 'Account'}
              </span>
            </button>
          </div>
        </div>

        {/* Expandable mobile search bar */}
        {showMobileSearch && (
          <div className="border-t border-border px-4 py-2.5 md:hidden">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                autoFocus
                value={globalSearch}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Search company, sector, or symbol…"
                aria-label="Search IPOs"
                className="h-9 w-full rounded-lg border border-border bg-card pl-9 pr-8 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              {globalSearch && (
                <button
                  type="button"
                  onClick={() => setGlobalSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Live error banner when upstream search fails */}
      {feedMeta.error && (
        <div className="border-b border-rose-500/25 bg-rose-500/10">
          <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs sm:px-6">
            <div className="flex items-start gap-2 text-rose-700 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                <span className="font-semibold">Live sync failed:</span> {feedMeta.error}
                {feedMeta.errorHint && (
                  <span className="ml-1 opacity-90">{feedMeta.errorHint}</span>
                )}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void refreshLiveData()}
                className="rounded-md border border-rose-500/30 bg-background/70 px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-background cursor-pointer"
              >
                Retry Live
              </button>
              <button
                type="button"
                onClick={switchToDemoData}
                className="rounded-md px-2 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
              >
                Use Sample Data
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Notice Strip with Live Timestamp & Clickable Grounded Sources */}
      {!noticeDismissed && (
        <div className="border-b border-border/80 bg-card/60">
          <div className="mx-auto max-w-[1400px] px-4 py-2 sm:px-6">
            <div className="flex items-center justify-between gap-3 text-[11px] sm:text-xs text-muted-foreground">
              <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                {dataMode !== 'demo' && (
                  <>
                    <span className="font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      {dataMode === 'supabase' ? 'Supabase Live' : 'Live'}
                    </span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span className="font-mono tabular-nums text-foreground/90 whitespace-nowrap">
                  {feedMeta.isSyncing
                    ? 'Syncing…'
                    : feedMeta.fetchedAtIst
                    ? feedMeta.fetchedAtIst
                    : APP_CONFIG.lastSyncIst}
                </span>
                <span className="hidden sm:inline" aria-hidden="true">·</span>
                <span className="hidden md:inline truncate">{APP_CONFIG.noticeMessage}</span>
                {feedMeta.sources.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => setShowSources((v) => !v)}
                      className="font-medium text-foreground/80 hover:text-foreground hover:underline whitespace-nowrap cursor-pointer"
                    >
                      {showSources ? 'Hide sources' : `${feedMeta.sources.length} sources`}
                    </button>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={handleDismissNotice}
                aria-label="Dismiss notice"
                className="shrink-0 rounded p-1 text-muted-foreground hover:bg-surface-hover hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {showSources && feedMeta.sources.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-2 border-t border-border/60 pt-2.5">
                {feedMeta.sources.slice(0, 12).map((src) => {
                  let label = src.title?.trim() || '';
                  if (!label) {
                    try {
                      label = new URL(src.url).hostname.replace(/^www\./, '');
                    } catch {
                      label = src.url;
                    }
                  }
                  return (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <span className="max-w-[180px] truncate">{label}</span>
                      <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Content (clears bottom nav on mobile AND tablet up to lg) */}
      <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 pb-24 pt-5 sm:px-6 sm:pt-6 lg:pb-12">
        {children}
      </main>

      {/* Persistent Footer Disclaimer */}
      <footer className="border-t border-border bg-card/40 pb-20 lg:pb-0">
        <div className="mx-auto max-w-[1400px] px-4 py-7 sm:px-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="max-w-3xl space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <span>{APP_CONFIG.brandName}</span>
                <span aria-hidden="true" className="text-muted-foreground">·</span>
                <span className="font-normal text-muted-foreground">Independent Informational Dashboard</span>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {APP_CONFIG.footerDisclaimer}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
              <Link to="/" className="hover:text-foreground transition-colors">Board</Link>
              <Link to="/calendar" className="hover:text-foreground transition-colors">Calendar</Link>
              <Link to="/calculator" className="hover:text-foreground transition-colors">Calculator</Link>
              <Link to="/allotment" className="hover:text-foreground transition-colors">Allotment</Link>
              <Link to="/watchlist" className="hover:text-foreground transition-colors">Watchlist</Link>
            </div>
          </div>
        </div>
      </footer>

      {/* Sticky Mobile & Tablet Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-border bg-background/95 backdrop-blur-md pb-safe lg:hidden"
      >
        <div className="mx-auto grid h-14 max-w-2xl grid-cols-5 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.exact}
                className={({ isActive }) =>
                  cn(
                    'relative flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium tracking-tight transition-colors',
                    isActive
                      ? 'text-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span
                        className="absolute top-0 left-1/2 h-[2px] w-8 -translate-x-1/2 rounded-full bg-foreground"
                        aria-hidden="true"
                      />
                    )}
                    <div className="relative">
                      <Icon className={cn('h-[18px] w-[18px]', isActive && 'text-emerald-600 dark:text-emerald-400')} />
                      {item.to === '/watchlist' && watchlistSlugs.length > 0 && (
                        <span className="absolute -right-2 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-emerald-600 px-1 font-mono text-[9px] font-semibold text-white tabular-nums">
                          {watchlistSlugs.length}
                        </span>
                      )}
                    </div>
                    <span>{item.mobileLabel}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* Global comparison dock + slide-over drawer */}
      <CompareDockAndDrawer />

      {/* Supabase Account / Sync Modal */}
      <AccountSyncModal />
    </div>
  );
}
