import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  ExternalLink,
  RotateCcw,
  Scale,
  SearchX,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import { Card } from '@/src/components/ui/card';
import { Button } from '@/src/components/ui/button';
import { Skeleton } from '@/src/components/ui/skeleton';
import {
  BottomSheetContent,
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/src/components/ui/tooltip';
import {
  CompanyMonogram,
  ConfidenceIndicator,
  SegmentText,
  StatusBadge,
} from '@/src/components/shared/IpoIndicators';
import { IpoSparkline } from '@/src/components/shared/IpoSparkline';
import { useAppState } from '@/src/contexts/AppStateContext';
import { getIpos, getKpiSummary } from '@/src/services/ipoService';
import {
  cn,
  formatInr,
  formatPercent,
  formatShortDate,
  getActualListingGain,
  getEstListingPrice,
  getEstRetailProfit,
  getGmpPercent,
  getMinRetailInvestment,
  getSentimentTone,
} from '@/src/lib/utils';
import type { IpoRecord, IpoStatus, KpiSummary, SortOption } from '@/src/types/ipo';

const STATUS_TABS: Array<'All' | IpoStatus> = ['All', 'Open', 'Upcoming', 'Closed', 'Listed'];
const SEGMENT_OPTIONS: Array<'All' | 'Mainboard' | 'SME'> = ['All', 'Mainboard', 'SME'];

const SORT_LABELS: Record<SortOption, string> = {
  'highest-gmp': 'Highest GMP %',
  'closing-soon': 'Closing Soon',
  'highest-subscription': 'Highest Subscription',
  'issue-size': 'Issue Size',
  'latest-listing': 'Latest Listing',
};

export function DashboardPage() {
  const navigate = useNavigate();
  const {
    globalSearch,
    setGlobalSearch,
    watchlistSlugs,
    isWatchlisted,
    toggleWatchlist,
    isCompared,
    toggleCompare,
    compareSlugs,
    setCompareOpen,
    feedMeta,
    feedVersion,
  } = useAppState();

  const [segment, setSegment] = useState<'All' | 'Mainboard' | 'SME'>('All');
  const [status, setStatus] = useState<'All' | IpoStatus>('All');
  const [sortBy, setSortBy] = useState<SortOption>('highest-gmp');
  const [positiveGmpOnly, setPositiveGmpOnly] = useState(false);
  const [closingTodayOnly, setClosingTodayOnly] = useState(false);
  const [watchlistedOnly, setWatchlistedOnly] = useState(false);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [showArchive, setShowArchive] = useState(false);

  const [ipos, setIpos] = useState<IpoRecord[]>([]);
  const [kpis, setKpis] = useState<KpiSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  useEffect(() => {
    void getKpiSummary().then(setKpis);
  }, [feedVersion]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void getIpos({
      search: globalSearch,
      segment,
      status,
      sortBy,
      positiveGmpOnly,
      closingTodayOnly,
      watchlistedOnly,
      watchlistSlugs,
    }).then((results) => {
      if (!active) return;
      setIpos(results);
      setLoading(false);
      setHasLoadedOnce(true);
    });
    return () => {
      active = false;
    };
  }, [
    globalSearch,
    segment,
    status,
    sortBy,
    positiveGmpOnly,
    closingTodayOnly,
    watchlistedOnly,
    watchlistSlugs,
    feedVersion,
  ]);

  const secondaryFilterCount = useMemo(() => {
    let count = 0;
    if (segment !== 'All') count += 1;
    if (sortBy !== 'highest-gmp') count += 1;
    if (positiveGmpOnly) count += 1;
    if (closingTodayOnly) count += 1;
    if (watchlistedOnly) count += 1;
    return count;
  }, [segment, sortBy, positiveGmpOnly, closingTodayOnly, watchlistedOnly]);

  const hasActiveFilters = useMemo(
    () =>
      Boolean(
        globalSearch.trim() ||
          segment !== 'All' ||
          status !== 'All' ||
          positiveGmpOnly ||
          closingTodayOnly ||
          watchlistedOnly
      ),
    [globalSearch, segment, status, positiveGmpOnly, closingTodayOnly, watchlistedOnly]
  );

  const resetFilters = () => {
    setGlobalSearch('');
    setSegment('All');
    setStatus('All');
    setSortBy('highest-gmp');
    setPositiveGmpOnly(false);
    setClosingTodayOnly(false);
    setWatchlistedOnly(false);
  };

  const resetSecondaryFilters = () => {
    setSegment('All');
    setSortBy('highest-gmp');
    setPositiveGmpOnly(false);
    setClosingTodayOnly(false);
    setWatchlistedOnly(false);
  };

  const splitArchiveView = status === 'All';

  const activeIpos = useMemo(
    () => (splitArchiveView ? ipos.filter((i) => i.status === 'Open' || i.status === 'Upcoming') : ipos),
    [ipos, splitArchiveView]
  );

  const closedIpos = useMemo(
    () => (splitArchiveView ? ipos.filter((i) => i.status === 'Closed') : []),
    [ipos, splitArchiveView]
  );

  const listedIpos = useMemo(
    () => (splitArchiveView ? ipos.filter((i) => i.status === 'Listed') : []),
    [ipos, splitArchiveView]
  );

  const archiveCount = closedIpos.length + listedIpos.length;
  const archiveExpanded =
    showArchive || Boolean(globalSearch.trim()) || watchlistedOnly || activeIpos.length === 0;

  const showInitialSkeleton = !hasLoadedOnce && (loading || feedMeta.isSyncing);
  const showRefreshingBar = hasLoadedOnce && (loading || feedMeta.isSyncing);

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Page Heading */}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-foreground text-balance sm:text-2xl">
            Live GMP Board
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            Active, upcoming, closed, and listed Indian IPOs with live grey market quotes.
          </p>
        </div>
        {compareSlugs.length > 0 && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setCompareOpen(true)}
            className="hidden shrink-0 gap-1.5 sm:inline-flex"
          >
            <Scale className="h-3.5 w-3.5" />
            Compare ({compareSlugs.length}/3)
          </Button>
        )}
      </div>

      {/* Top KPI Summary Strip (compact 2×2 mobile, 4-col desktop) */}
      <section aria-label="Market summary" className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4 lg:gap-4">
        <Card className="p-3.5 sm:p-5">
          <div className="text-[11px] font-medium text-muted-foreground sm:text-xs">Open IPOs</div>
          {kpis ? (
            <>
              <div className="mt-1.5 font-mono text-xl font-semibold tracking-tight tabular-nums text-foreground sm:mt-2 sm:text-2xl">
                {kpis.openCount}
              </div>
              <div className="mt-0.5 text-[11px] text-muted-foreground tabular-nums sm:mt-1 sm:text-xs">
                {kpis.openMainboardCount} Main · {kpis.openSmeCount} SME
              </div>
            </>
          ) : (
            <div className="mt-2 space-y-2">
              <Skeleton className="h-6 w-12 sm:h-7" />
              <Skeleton className="h-3 w-24" />
            </div>
          )}
        </Card>

        <Card className="p-3.5 sm:p-5">
          <div className="text-[11px] font-medium text-muted-foreground sm:text-xs">Upcoming Week</div>
          {kpis ? (
            <>
              <div className="mt-1.5 font-mono text-xl font-semibold tracking-tight tabular-nums text-foreground sm:mt-2 sm:text-2xl">
                {kpis.upcomingThisWeekCount}
              </div>
              <div className="mt-0.5 text-[11px] text-muted-foreground sm:mt-1 sm:text-xs">
                Opening next 7 days
              </div>
            </>
          ) : (
            <div className="mt-2 space-y-2">
              <Skeleton className="h-6 w-12 sm:h-7" />
              <Skeleton className="h-3 w-24" />
            </div>
          )}
        </Card>

        <Card className="p-3.5 sm:p-5">
          <div className="text-[11px] font-medium text-muted-foreground sm:text-xs">Highest Active GMP</div>
          {kpis ? (
            <>
              <div className="mt-1.5 font-mono text-xl font-semibold tracking-tight tabular-nums text-emerald-600 dark:text-emerald-400 sm:mt-2 sm:text-2xl">
                {kpis.highestActiveGmpPercent !== null
                  ? formatPercent(kpis.highestActiveGmpPercent, { signed: true })
                  : '—'}
              </div>
              {kpis.highestActiveGmpSlug && kpis.highestActiveGmpName ? (
                <Link
                  to={`/ipo/${kpis.highestActiveGmpSlug}`}
                  className="mt-0.5 block truncate text-[11px] text-muted-foreground hover:text-foreground hover:underline sm:mt-1 sm:text-xs"
                >
                  {kpis.highestActiveGmpName.replace(' Ltd', '')}
                </Link>
              ) : (
                <div className="mt-0.5 text-[11px] text-muted-foreground sm:mt-1 sm:text-xs">No active quotes</div>
              )}
            </>
          ) : (
            <div className="mt-2 space-y-2">
              <Skeleton className="h-6 w-20 sm:h-7" />
              <Skeleton className="h-3 w-28" />
            </div>
          )}
        </Card>

        <Card className="p-3.5 sm:p-5">
          <div className="text-[11px] font-medium text-muted-foreground sm:text-xs">Listed Avg. Gain</div>
          {kpis ? (
            <>
              <div
                className={cn(
                  'mt-1.5 font-mono text-xl font-semibold tracking-tight tabular-nums sm:mt-2 sm:text-2xl',
                  kpis.recentlyListedAvgGainPercent === null
                    ? 'text-foreground'
                    : kpis.recentlyListedAvgGainPercent >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                )}
              >
                {kpis.recentlyListedAvgGainPercent !== null
                  ? formatPercent(kpis.recentlyListedAvgGainPercent, { signed: true })
                  : '—'}
              </div>
              <div className="mt-0.5 text-[11px] text-muted-foreground tabular-nums sm:mt-1 sm:text-xs">
                {kpis.listedCount} recent listings
              </div>
            </>
          ) : (
            <div className="mt-2 space-y-2">
              <Skeleton className="h-6 w-20 sm:h-7" />
              <Skeleton className="h-3 w-24" />
            </div>
          )}
        </Card>
      </section>

      {/* Mobile Filter Bar (Single swipeable Status row + Filter Bottom Sheet Trigger) */}
      <section aria-label="Mobile filters" className="space-y-2.5 md:hidden">
        <div className="flex items-center gap-2">
          <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto rounded-lg border border-border bg-card p-1">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatus(tab)}
                className={cn(
                  'min-h-[34px] whitespace-nowrap shrink-0 rounded-md px-3 text-xs font-medium transition-colors cursor-pointer',
                  status === tab
                    ? 'bg-secondary text-foreground shadow-sm'
                    : 'text-muted-foreground'
                )}
              >
                {tab}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setFilterSheetOpen(true)}
            aria-label="Open filter and sort options"
            className={cn(
              'inline-flex h-[44px] shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors cursor-pointer',
              secondaryFilterCount > 0
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-border bg-card text-foreground'
            )}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Filters</span>
            {secondaryFilterCount > 0 && (
              <span className="font-mono text-[11px] font-semibold tabular-nums">
                {secondaryFilterCount}
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <div className="flex min-w-0 items-center gap-2 truncate tabular-nums">
            <span>
              {ipos.length} {ipos.length === 1 ? 'issue' : 'issues'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{SORT_LABELS[sortBy]}</span>
            {segment !== 'All' && (
              <>
                <span aria-hidden="true">·</span>
                <span>{segment}</span>
              </>
            )}
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex shrink-0 items-center gap-1 font-medium text-foreground hover:underline cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>
      </section>

      {/* Desktop Control Toolbar */}
      <section aria-label="Filters and sorting" className="hidden space-y-3 md:block">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Status tabs */}
          <div className="subtle-scroll flex items-center gap-1 overflow-x-auto rounded-lg border border-border bg-card p-1">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatus(tab)}
                className={cn(
                  'whitespace-nowrap shrink-0 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                  status === tab
                    ? 'bg-secondary text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Segment toggle */}
            <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-1">
              {SEGMENT_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setSegment(opt)}
                  className={cn(
                    'whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                    segment === opt
                      ? 'bg-secondary text-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {opt}
                </button>
              ))}
            </div>

            {/* Sort dropdown */}
            <div className="relative flex items-center">
              <ArrowUpDown className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-muted-foreground" />
              <select
                aria-label="Sort IPOs"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="h-9 rounded-lg border border-border bg-card pl-8 pr-8 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
              >
                {(Object.keys(SORT_LABELS) as SortOption[]).map((key) => (
                  <option key={key} value={key}>
                    {SORT_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Quick filter toggles */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <FilterToggle
              active={positiveGmpOnly}
              onClick={() => setPositiveGmpOnly((v) => !v)}
              label="Positive GMP Only"
            />
            <FilterToggle
              active={closingTodayOnly}
              onClick={() => setClosingTodayOnly((v) => !v)}
              label="Closing Today"
            />
            <FilterToggle
              active={watchlistedOnly}
              onClick={() => setWatchlistedOnly((v) => !v)}
              label={`Watchlisted (${watchlistSlugs.length})`}
            />
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            )}
          </div>
          <div className="text-xs text-muted-foreground tabular-nums">
            Showing {ipos.length} {ipos.length === 1 ? 'issue' : 'issues'}
          </div>
        </div>
      </section>

      {/* Non-destructive live refresh indicator */}
      {showRefreshingBar && (
        <div className="flex items-center justify-between rounded-lg border border-border bg-card/80 px-3.5 py-2 text-xs text-muted-foreground">
          <span>Updating live quotes…</span>
          <span className="font-mono text-[11px] tabular-nums">Syncing</span>
        </div>
      )}

      {/* Main Content: Skeleton / Empty / Desktop Table / Mobile Compact Cards */}
      {showInitialSkeleton ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-2.5 text-xs text-muted-foreground">
            <span>Loading real-time Indian IPO &amp; GMP data…</span>
            <span className="font-mono text-[11px] tabular-nums">Live feed</span>
          </div>
          <BoardSkeleton />
        </div>
      ) : ipos.length === 0 ? (
        <Card className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <SearchX className="mb-3 h-8 w-8 text-muted-foreground/60" />
          <h2 className="text-base font-semibold text-foreground">No IPOs match your filters</h2>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            Try clearing your search or adjusting the segment, status, or filter options.
          </p>
          <Button variant="secondary" size="sm" onClick={resetFilters} className="mt-5 gap-1.5">
            <RotateCcw className="h-3.5 w-3.5" />
            Reset all filters
          </Button>
        </Card>
      ) : (
        <div className={cn('space-y-5 transition-opacity duration-200', showRefreshingBar && 'opacity-70')}>
          {/* Primary list: Active (Open & Upcoming) on All tab, or full list on specific tabs */}
          {activeIpos.length > 0 && (
            <IpoListView
              items={activeIpos}
              navigate={navigate}
              isWatchlisted={isWatchlisted}
              toggleWatchlist={toggleWatchlist}
              isCompared={isCompared}
              toggleCompare={toggleCompare}
            />
          )}

          {/* Closed & Listed section placed neatly below & collapsed by default on All tab */}
          {splitArchiveView && archiveCount > 0 && (
            <section aria-label="Closed and listed IPOs" className="space-y-3 pt-1">
              <button
                type="button"
                onClick={() => setShowArchive((v) => !v)}
                aria-expanded={archiveExpanded}
                className="flex min-h-[48px] w-full items-center justify-between rounded-xl border border-border bg-card px-4 py-3 text-left transition-colors hover:bg-surface-hover/60 cursor-pointer sm:px-5"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-foreground">
                    Closed &amp; Listed IPOs
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                    {closedIpos.length} Closed · {listedIpos.length} Listed
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <span>{archiveExpanded ? 'Hide' : 'Show'}</span>
                  <ChevronDown
                    className={cn(
                      'h-4 w-4 transition-transform duration-200',
                      archiveExpanded && 'rotate-180'
                    )}
                  />
                </span>
              </button>

              {archiveExpanded && (
                <div className="space-y-4">
                  {closedIpos.length > 0 && (
                    <div className="space-y-2">
                      <h2 className="text-xs font-semibold text-muted-foreground">
                        Closed ({closedIpos.length})
                      </h2>
                      <IpoListView
                        items={closedIpos}
                        navigate={navigate}
                        isWatchlisted={isWatchlisted}
                        toggleWatchlist={toggleWatchlist}
                        isCompared={isCompared}
                        toggleCompare={toggleCompare}
                      />
                    </div>
                  )}
                  {listedIpos.length > 0 && (
                    <div className="space-y-2">
                      <h2 className="text-xs font-semibold text-muted-foreground">
                        Listed ({listedIpos.length})
                      </h2>
                      <IpoListView
                        items={listedIpos}
                        navigate={navigate}
                        isWatchlisted={isWatchlisted}
                        toggleWatchlist={toggleWatchlist}
                        isCompared={isCompared}
                        toggleCompare={toggleCompare}
                      />
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Grounded Web Sources footer */}
          {feedMeta.sources.length > 0 && (
            <Card className="p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-foreground">
                  Live Data Sources ({feedMeta.sources.length})
                </div>
                {feedMeta.fetchedAtIst && (
                  <div className="font-mono text-[11px] text-muted-foreground tabular-nums">
                    Synced {feedMeta.fetchedAtIst}
                  </div>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {feedMeta.sources.map((src) => {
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
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <span className="max-w-[210px] truncate">{label}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  );
                })}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Mobile Sticky Filter & Sort Bottom Sheet */}
      <Dialog open={filterSheetOpen} onOpenChange={setFilterSheetOpen}>
        <BottomSheetContent className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
            <DialogHeader className="gap-0.5 pr-0">
              <DialogTitle className="text-base">Filters &amp; Sort</DialogTitle>
              <DialogDescription className="text-xs">
                Refine the live IPO board
              </DialogDescription>
            </DialogHeader>
            <button
              type="button"
              onClick={() => setFilterSheetOpen(false)}
              aria-label="Close filters"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-hover hover:text-foreground cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="subtle-scroll flex-1 space-y-5 overflow-y-auto px-5 py-4">
            {/* Segment */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-muted-foreground">Segment</div>
              <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-border bg-background p-1">
                {SEGMENT_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setSegment(opt)}
                    className={cn(
                      'min-h-[40px] rounded-md text-xs font-medium transition-colors cursor-pointer',
                      segment === opt
                        ? 'bg-secondary text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            {/* Sort By */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-muted-foreground">Sort By</div>
              <div className="divide-y divide-border/70 rounded-lg border border-border bg-background">
                {(Object.keys(SORT_LABELS) as SortOption[]).map((key) => {
                  const active = sortBy === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSortBy(key)}
                      className="flex min-h-[44px] w-full items-center justify-between px-3.5 text-left text-sm transition-colors active:bg-surface-hover cursor-pointer"
                    >
                      <span className={cn(active ? 'font-semibold text-foreground' : 'text-foreground/85')}>
                        {SORT_LABELS[key]}
                      </span>
                      {active && <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Filters */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-muted-foreground">Quick Filters</div>
              <div className="divide-y divide-border/70 rounded-lg border border-border bg-background">
                <SheetToggleRow
                  label="Positive GMP Only"
                  checked={positiveGmpOnly}
                  onToggle={() => setPositiveGmpOnly((v) => !v)}
                />
                <SheetToggleRow
                  label="Closing Today"
                  checked={closingTodayOnly}
                  onToggle={() => setClosingTodayOnly((v) => !v)}
                />
                <SheetToggleRow
                  label={`Watchlisted (${watchlistSlugs.length})`}
                  checked={watchlistedOnly}
                  onToggle={() => setWatchlistedOnly((v) => !v)}
                />
              </div>
            </div>
          </div>

          {/* Sticky sheet bottom bar */}
          <div className="flex items-center gap-3 border-t border-border bg-card px-5 py-3.5">
            <Button
              variant="outline"
              onClick={resetSecondaryFilters}
              className="h-11 shrink-0 px-4"
              disabled={secondaryFilterCount === 0}
            >
              Reset
            </Button>
            <Button
              onClick={() => setFilterSheetOpen(false)}
              className="h-11 flex-1"
            >
              Show {ipos.length} {ipos.length === 1 ? 'IPO' : 'IPOs'}
            </Button>
          </div>
        </BottomSheetContent>
      </Dialog>
    </div>
  );
}

function SheetToggleRow({
  label,
  checked,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      role="switch"
      aria-checked={checked}
      className="flex min-h-[46px] w-full items-center justify-between px-3.5 text-left text-sm transition-colors active:bg-surface-hover cursor-pointer"
    >
      <span className={cn(checked ? 'font-medium text-foreground' : 'text-foreground/85')}>
        {label}
      </span>
      <span
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors',
          checked ? 'bg-emerald-600' : 'bg-border'
        )}
      >
        <span
          className={cn(
            'inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform',
            checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
          )}
        />
      </span>
    </button>
  );
}

function FilterToggle({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'whitespace-nowrap shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
        active
          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
          : 'border-border bg-card text-muted-foreground hover:bg-surface-hover hover:text-foreground'
      )}
    >
      {label}
    </button>
  );
}

function BoardSkeleton() {
  return (
    <Card className="overflow-hidden">
      <div className="divide-y divide-border/70">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4 p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <Skeleton className="h-9 w-9 rounded-lg sm:h-10 sm:w-10" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-40 sm:w-44" />
                <Skeleton className="h-3 w-28 sm:w-32" />
              </div>
            </div>
            <div className="hidden items-center gap-8 md:flex">
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-6 w-16" />
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-16" />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function IpoListView({
  items,
  navigate,
  isWatchlisted,
  toggleWatchlist,
  isCompared,
  toggleCompare,
}: {
  items: IpoRecord[];
  navigate: (to: string) => void;
  isWatchlisted: (slug: string) => boolean;
  toggleWatchlist: (slug: string, name: string) => void;
  isCompared: (slug: string) => boolean;
  toggleCompare: (slug: string, name: string) => void;
}) {
  return (
    <>
      {/* Desktop Table (Ultra-clean fintech minimal) */}
      <Card className="hidden overflow-hidden md:block">
        <div className="subtle-scroll overflow-x-auto">
          <table className="w-full min-w-[1040px] border-collapse text-left">
            <thead>
              <tr className="border-b border-border text-[11px] font-medium text-muted-foreground">
                <th className="py-3.5 pl-5 pr-3">Company</th>
                <th className="px-3 py-3.5">Status</th>
                <th className="px-3 py-3.5 text-right">Price Band &amp; Lot</th>
                <th className="px-3 py-3.5 text-right">Live GMP</th>
                <th className="px-3 py-3.5 text-right">Est. / Actual</th>
                <th className="px-3 py-3.5 text-right">Profit / Lot</th>
                <th className="px-3 py-3.5 text-right">Subscription</th>
                <th className="px-3 py-3.5">Key Dates</th>
                <th className="py-3.5 pl-3 pr-5 text-right">Confidence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {items.map((ipo) => {
                const gmpPct = getGmpPercent(ipo);
                const estListing = getEstListingPrice(ipo);
                const estProfit = getEstRetailProfit(ipo);
                const minInv = getMinRetailInvestment(ipo);
                const tone = getSentimentTone(ipo.gmp);
                const actualGain = getActualListingGain(ipo);
                const isListed =
                  ipo.status === 'Listed' && ipo.actualListingPrice !== undefined && actualGain !== null;
                const actualLotProfit = isListed && actualGain ? actualGain.gainInr * ipo.lotSize : null;
                const starred = isWatchlisted(ipo.slug);
                const compared = isCompared(ipo.slug);

                return (
                  <tr
                    key={ipo.slug}
                    onClick={() => navigate(`/ipo/${ipo.slug}`)}
                    className="group cursor-pointer transition-colors hover:bg-surface-hover/65"
                  >
                    {/* Company */}
                    <td className="py-4 pl-5 pr-3">
                      <div className="flex items-center gap-3">
                        <CompanyMonogram
                          monogram={ipo.monogram}
                          accentHue={ipo.accentHue}
                          size="md"
                        />
                        <div className="min-w-0 max-w-[235px]">
                          <div className="truncate text-sm font-semibold text-foreground transition-colors group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                            {ipo.name.replace(' Ltd', '')}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                            <SegmentText segment={ipo.segment} />
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{ipo.sector}</span>
                          </div>
                          <div
                            className="mt-1.5 flex items-center gap-3"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => toggleWatchlist(ipo.slug, ipo.name)}
                              aria-label={starred ? `Remove ${ipo.name} from watchlist` : `Add ${ipo.name} to watchlist`}
                              className={cn(
                                'inline-flex items-center gap-1 text-[11px] font-medium transition-colors cursor-pointer',
                                starred
                                  ? 'text-amber-500'
                                  : 'text-muted-foreground hover:text-foreground'
                              )}
                            >
                              <Star className={cn('h-3 w-3', starred && 'fill-amber-500')} />
                              {starred ? 'Saved' : 'Save'}
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleCompare(ipo.slug, ipo.name)}
                              aria-label={compared ? `Remove ${ipo.name} from comparison` : `Compare ${ipo.name}`}
                              className={cn(
                                'inline-flex items-center gap-1 text-[11px] font-medium transition-colors cursor-pointer',
                                compared
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-muted-foreground hover:text-foreground'
                              )}
                            >
                              <Scale className="h-3 w-3" />
                              {compared ? 'Comparing' : 'Compare'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Status */}
                    <td className="px-3 py-4 align-middle">
                      <StatusBadge status={ipo.status} />
                    </td>

                    {/* Price Band & Lot */}
                    <td className="px-3 py-4 text-right align-middle font-mono tabular-nums">
                      <div className="text-sm font-medium text-foreground">
                        {formatInr(ipo.priceBandLow)}–{formatInr(ipo.priceBandHigh)}
                      </div>
                      <div className="mt-0.5 text-[11px] text-muted-foreground">
                        {ipo.lotSize.toLocaleString('en-IN')} sh · {formatInr(minInv)}
                      </div>
                    </td>

                    {/* Live GMP + Sparkline */}
                    <td className="px-3 py-4 text-right align-middle">
                      <div className="flex items-center justify-end gap-3">
                        <IpoSparkline data={ipo.gmpHistory} tone={tone} />
                        <div className="min-w-[76px] font-mono tabular-nums">
                          {ipo.gmp === null || gmpPct === null ? (
                            <div className="font-sans text-xs text-muted-foreground">
                              Not Verified
                            </div>
                          ) : (
                            <>
                              <div
                                className={cn(
                                  'text-sm font-semibold',
                                  tone === 'positive'
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : tone === 'negative'
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-foreground'
                                )}
                              >
                                {formatInr(ipo.gmp, { signed: true })}
                              </div>
                              <div
                                className={cn(
                                  'mt-0.5 text-[11px]',
                                  tone === 'positive'
                                    ? 'text-emerald-600/90 dark:text-emerald-400/90'
                                    : tone === 'negative'
                                    ? 'text-rose-600/90 dark:text-rose-400/90'
                                    : 'text-muted-foreground'
                                )}
                              >
                                {formatPercent(gmpPct, { signed: true })}
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Est. Listing Price (or Actual if Listed) */}
                    <td className="px-3 py-4 text-right align-middle font-mono tabular-nums">
                      {isListed && ipo.actualListingPrice !== undefined && actualGain ? (
                        <>
                          <div className="text-sm font-medium text-foreground">
                            {formatInr(ipo.actualListingPrice)}
                          </div>
                          <div
                            className={cn(
                              'mt-0.5 text-[11px]',
                              actualGain.gainPercent >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            )}
                          >
                            Listed {formatPercent(actualGain.gainPercent, { signed: true })}
                          </div>
                        </>
                      ) : estListing === null ? (
                        <span className="text-xs text-muted-foreground">—</span>
                      ) : (
                        <>
                          <div className="text-sm font-medium text-foreground">
                            {formatInr(estListing)}
                          </div>
                          <div className="mt-0.5 font-sans text-[11px] text-muted-foreground">
                            Est. listing
                          </div>
                        </>
                      )}
                    </td>

                    {/* Profit / Lot (Actual for Listed, Est. otherwise) */}
                    <td className="px-3 py-4 text-right align-middle font-mono tabular-nums">
                      {(() => {
                        const displayProfit = isListed ? actualLotProfit : estProfit;
                        if (displayProfit === null) {
                          return <span className="text-xs text-muted-foreground">—</span>;
                        }
                        return (
                          <>
                            <div
                              className={cn(
                                'text-sm font-medium',
                                displayProfit > 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : displayProfit < 0
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-foreground'
                              )}
                            >
                              {formatInr(displayProfit, { signed: true })}
                            </div>
                            <div className="mt-0.5 font-sans text-[11px] text-muted-foreground">
                              {isListed ? 'actual / lot' : 'est. / lot'}
                            </div>
                          </>
                        );
                      })()}
                    </td>

                    {/* Subscription */}
                    <td className="px-3 py-4 text-right align-middle">
                      {ipo.subscription ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span
                              onClick={(e) => e.stopPropagation()}
                              className="inline-block cursor-help font-mono text-sm font-medium tabular-nums text-foreground underline decoration-border decoration-dotted underline-offset-4"
                            >
                              {ipo.subscription.total.toFixed(1)}x
                            </span>
                          </TooltipTrigger>
                          <TooltipContent side="left" className="w-48 p-3">
                            <div className="mb-1.5 text-[11px] font-semibold text-foreground">
                              Category Breakdown
                            </div>
                            <div className="space-y-1 font-mono text-[11px] tabular-nums">
                              <div className="flex justify-between">
                                <span className="font-sans text-muted-foreground">QIB</span>
                                <span>{ipo.subscription.qib.toFixed(1)}x</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="font-sans text-muted-foreground">NII</span>
                                <span>{ipo.subscription.niiTotal.toFixed(1)}x</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="font-sans text-muted-foreground">Retail (RII)</span>
                                <span>{ipo.subscription.rii.toFixed(1)}x</span>
                              </div>
                              <div className="mt-1 flex justify-between border-t border-border pt-1 font-semibold">
                                <span className="font-sans">Total</span>
                                <span>{ipo.subscription.total.toFixed(1)}x</span>
                              </div>
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>

                    {/* Key Dates */}
                    <td className="px-3 py-4 align-middle font-mono text-xs tabular-nums">
                      <div className="whitespace-nowrap text-foreground">
                        {formatShortDate(ipo.milestones.openDate)} – {formatShortDate(ipo.milestones.closeDate)}
                      </div>
                      <div className="mt-0.5 whitespace-nowrap font-sans text-[11px] text-muted-foreground">
                        Lists {formatShortDate(ipo.milestones.listingDate)}
                      </div>
                    </td>

                    {/* Data Confidence */}
                    <td className="py-4 pl-3 pr-5 text-right align-middle">
                      <ConfidenceIndicator level={ipo.confidence} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Mobile Compact Scannable Cards */}
      <div className="grid gap-2.5 md:hidden">
        {items.map((ipo) => {
          const gmpPct = getGmpPercent(ipo);
          const estListing = getEstListingPrice(ipo);
          const estProfit = getEstRetailProfit(ipo);
          const tone = getSentimentTone(ipo.gmp);
          const actualGain = getActualListingGain(ipo);
          const isListed =
            ipo.status === 'Listed' && ipo.actualListingPrice !== undefined && actualGain !== null;
          const starred = isWatchlisted(ipo.slug);
          const compared = isCompared(ipo.slug);

          return (
            <Card
              key={ipo.slug}
              onClick={() => navigate(`/ipo/${ipo.slug}`)}
              className="p-3.5 transition-colors active:bg-surface-hover cursor-pointer"
            >
              {/* Row 1: Monogram + Title + Unboxed Status */}
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <CompanyMonogram
                    monogram={ipo.monogram}
                    accentHue={ipo.accentHue}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <h3 className="truncate text-[14px] font-semibold leading-snug text-foreground">
                      {ipo.name.replace(' Ltd', '')}
                    </h3>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <SegmentText segment={ipo.segment} />
                      <span aria-hidden="true">·</span>
                      <span className="truncate font-mono tabular-nums">
                        {formatShortDate(ipo.milestones.openDate)}–{formatShortDate(ipo.milestones.closeDate)}
                      </span>
                    </div>
                  </div>
                </div>
                <StatusBadge status={ipo.status} className="shrink-0 pt-0.5" />
              </div>

              {/* Row 2: 3 Key Numbers (Switches cleanly for Listed IPOs) */}
              {isListed && ipo.actualListingPrice !== undefined && actualGain ? (
                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-border/60 pt-2.5 font-mono tabular-nums">
                  <div>
                    <div className="font-sans text-[10px] text-muted-foreground">Listing Gain</div>
                    <div
                      className={cn(
                        'mt-0.5 text-sm font-semibold',
                        actualGain.gainPercent >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      )}
                    >
                      {formatPercent(actualGain.gainPercent, { signed: true })}
                    </div>
                  </div>
                  <div>
                    <div className="font-sans text-[10px] text-muted-foreground">Listed @</div>
                    <div className="mt-0.5 text-sm font-medium text-foreground">
                      {formatInr(ipo.actualListingPrice)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-sans text-[10px] text-muted-foreground">Issue / Sub</div>
                    <div className="mt-0.5 text-sm font-medium text-foreground">
                      {formatInr(ipo.priceBandHigh)}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-border/60 pt-2.5 font-mono tabular-nums">
                  <div>
                    <div className="font-sans text-[10px] text-muted-foreground">Live GMP</div>
                    {ipo.gmp === null || gmpPct === null ? (
                      <div className="mt-0.5 font-sans text-xs text-muted-foreground">
                        N/A
                      </div>
                    ) : (
                      <div
                        className={cn(
                          'mt-0.5 text-sm font-semibold leading-tight',
                          tone === 'positive'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : tone === 'negative'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-foreground'
                        )}
                      >
                        {formatInr(ipo.gmp, { signed: true })}
                        <span className="ml-1 text-[11px] font-normal">
                          {formatPercent(gmpPct, { signed: true })}
                        </span>
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="font-sans text-[10px] text-muted-foreground">Est. Profit</div>
                    <div
                      className={cn(
                        'mt-0.5 text-sm font-medium leading-tight',
                        estProfit === null
                          ? 'text-muted-foreground'
                          : estProfit > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : estProfit < 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-foreground'
                      )}
                    >
                      {estProfit === null ? '—' : formatInr(estProfit, { signed: true })}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-sans text-[10px] text-muted-foreground">
                      {ipo.subscription ? 'Sub / Band' : 'Band / Est.'}
                    </div>
                    <div className="mt-0.5 text-sm font-medium leading-tight text-foreground">
                      {ipo.subscription
                        ? `${ipo.subscription.total.toFixed(1)}x`
                        : estListing !== null
                        ? formatInr(estListing)
                        : formatInr(ipo.priceBandHigh)}
                    </div>
                  </div>
                </div>
              )}

              {/* Row 3: Compact metadata + ≥40px touch actions */}
              <div className="mt-2 flex items-center justify-between border-t border-border/50 pt-1.5">
                <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground font-mono tabular-nums">
                  <span>{formatInr(ipo.priceBandHigh)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{ipo.lotSize.toLocaleString('en-IN')} sh</span>
                  <span aria-hidden="true">·</span>
                  <ConfidenceIndicator level={ipo.confidence} className="text-[11px]" />
                </div>
                <div
                  className="-mr-1.5 flex items-center"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => toggleCompare(ipo.slug, ipo.name)}
                    aria-label={compared ? 'Remove from comparison' : 'Compare IPO'}
                    className={cn(
                      'flex h-10 w-10 items-center justify-center rounded-lg transition-colors cursor-pointer',
                      compared
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-muted-foreground hover:bg-surface-hover'
                    )}
                  >
                    <Scale className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWatchlist(ipo.slug, ipo.name)}
                    aria-label={starred ? 'Remove from watchlist' : 'Add to watchlist'}
                    className={cn(
                      'flex h-10 w-10 items-center justify-center rounded-lg transition-colors cursor-pointer',
                      starred
                        ? 'text-amber-500'
                        : 'text-muted-foreground hover:bg-surface-hover'
                    )}
                  >
                    <Star className={cn('h-4 w-4', starred && 'fill-amber-500')} />
                  </button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}
