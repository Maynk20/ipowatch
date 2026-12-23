import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpDown,
  ExternalLink,
  RotateCcw,
  Scale,
  SearchX,
  Star,
} from 'lucide-react';
import { Card } from '@/src/components/ui/card';
import { Button } from '@/src/components/ui/button';
import { Skeleton } from '@/src/components/ui/skeleton';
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

  const [ipos, setIpos] = useState<IpoRecord[]>([]);
  const [kpis, setKpis] = useState<KpiSummary | null>(null);
  const [loading, setLoading] = useState(true);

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

  return (
    <div className="space-y-6">
      {/* Page Heading */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground text-balance">
            Live GMP Board
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track active, upcoming, closed, and recently listed Indian IPOs with grey market estimates.
          </p>
        </div>
        {compareSlugs.length > 0 && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setCompareOpen(true)}
            className="w-fit gap-1.5"
          >
            <Scale className="h-3.5 w-3.5" />
            Compare ({compareSlugs.length}/3)
          </Button>
        )}
      </div>

      {/* Top KPI Summary Strip (4 compact cards) */}
      <section aria-label="Market summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Card className="p-4 sm:p-5">
          <div className="text-xs font-medium text-muted-foreground">Open IPOs</div>
          {kpis ? (
            <>
              <div className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-foreground">
                {kpis.openCount}
              </div>
              <div className="mt-1 text-xs text-muted-foreground tabular-nums">
                {kpis.openMainboardCount} Mainboard · {kpis.openSmeCount} SME
              </div>
            </>
          ) : (
            <div className="mt-2 space-y-2">
              <Skeleton className="h-7 w-12" />
              <Skeleton className="h-3.5 w-28" />
            </div>
          )}
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="text-xs font-medium text-muted-foreground">Upcoming This Week</div>
          {kpis ? (
            <>
              <div className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-foreground">
                {kpis.upcomingThisWeekCount}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                Opening next 7 days
              </div>
            </>
          ) : (
            <div className="mt-2 space-y-2">
              <Skeleton className="h-7 w-12" />
              <Skeleton className="h-3.5 w-28" />
            </div>
          )}
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="text-xs font-medium text-muted-foreground">Highest Active GMP</div>
          {kpis ? (
            <>
              <div className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-emerald-600 dark:text-emerald-400">
                {kpis.highestActiveGmpPercent !== null
                  ? formatPercent(kpis.highestActiveGmpPercent, { signed: true })
                  : '—'}
              </div>
              {kpis.highestActiveGmpSlug && kpis.highestActiveGmpName ? (
                <Link
                  to={`/ipo/${kpis.highestActiveGmpSlug}`}
                  className="mt-1 block truncate text-xs text-muted-foreground hover:text-foreground hover:underline"
                >
                  {kpis.highestActiveGmpName.replace(' Ltd', '')}
                </Link>
              ) : (
                <div className="mt-1 text-xs text-muted-foreground">No active quotes</div>
              )}
            </>
          ) : (
            <div className="mt-2 space-y-2">
              <Skeleton className="h-7 w-20" />
              <Skeleton className="h-3.5 w-32" />
            </div>
          )}
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="text-xs font-medium text-muted-foreground">Recently Listed Avg.</div>
          {kpis ? (
            <>
              <div
                className={cn(
                  'mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums',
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
              <div className="mt-1 text-xs text-muted-foreground tabular-nums">
                Across {kpis.listedCount} recent listings
              </div>
            </>
          ) : (
            <div className="mt-2 space-y-2">
              <Skeleton className="h-7 w-20" />
              <Skeleton className="h-3.5 w-28" />
            </div>
          )}
        </Card>
      </section>

      {/* Control Toolbar */}
      <section aria-label="Filters and sorting" className="space-y-3">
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

        {/* Quick filter chips */}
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

      {/* Main Content: Skeleton / Empty / Desktop Table / Mobile Cards */}
      {loading || feedMeta.isSyncing ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-2.5 text-xs text-muted-foreground">
            <span>
              Fetching real-time Indian IPO &amp; GMP figures from live web sources…
            </span>
            <span className="font-mono tabular-nums text-[11px]">Live search</span>
          </div>
          <BoardSkeleton />
        </div>
      ) : ipos.length === 0 ? (
        <Card className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <SearchX className="mb-3 h-8 w-8 text-muted-foreground/60" />
          <h2 className="text-base font-semibold text-foreground">No IPOs match your filters</h2>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            Try clearing your search query or adjusting the segment, status, or quick filter selection.
          </p>
          <Button variant="secondary" size="sm" onClick={resetFilters} className="mt-5 gap-1.5">
            <RotateCcw className="h-3.5 w-3.5" />
            Reset all filters
          </Button>
        </Card>
      ) : (
        <>
          {/* Desktop Table (Relaxed modern fintech layout) */}
          <Card className="hidden overflow-hidden md:block">
            <div className="subtle-scroll overflow-x-auto">
              <table className="w-full min-w-[1060px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-border text-[11px] font-medium text-muted-foreground">
                    <th className="py-3.5 pl-5 pr-3">Company</th>
                    <th className="px-3 py-3.5">Status</th>
                    <th className="px-3 py-3.5 text-right">Price Band &amp; Lot</th>
                    <th className="px-3 py-3.5 text-right">Live GMP</th>
                    <th className="px-3 py-3.5 text-right">Est. Listing</th>
                    <th className="px-3 py-3.5 text-right">Est. Profit / Lot</th>
                    <th className="px-3 py-3.5 text-right">Subscription</th>
                    <th className="px-3 py-3.5">Key Dates</th>
                    <th className="py-3.5 pl-3 pr-5 text-right">Confidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {ipos.map((ipo) => {
                    const gmpPct = getGmpPercent(ipo);
                    const estListing = getEstListingPrice(ipo);
                    const estProfit = getEstRetailProfit(ipo);
                    const minInv = getMinRetailInvestment(ipo);
                    const tone = getSentimentTone(ipo.gmp);
                    const actualGain = getActualListingGain(ipo);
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
                            <div className="min-w-0 max-w-[230px]">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-sm font-semibold text-foreground group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                                  {ipo.name.replace(' Ltd', '')}
                                </span>
                              </div>
                              <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                                <span className="truncate">{ipo.sector}</span>
                                <span aria-hidden="true">·</span>
                                <SegmentText segment={ipo.segment} />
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
                          {ipo.status === 'Listed' && ipo.actualListingPrice !== undefined && actualGain ? (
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
                                Actual {formatPercent(actualGain.gainPercent, { signed: true })}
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

                        {/* Est. Retail Profit / Lot */}
                        <td className="px-3 py-4 text-right align-middle font-mono tabular-nums">
                          {estProfit === null ? (
                            <span className="text-xs text-muted-foreground">—</span>
                          ) : (
                            <>
                              <div
                                className={cn(
                                  'text-sm font-medium',
                                  estProfit > 0
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : estProfit < 0
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-foreground'
                                )}
                              >
                                {formatInr(estProfit, { signed: true })}
                              </div>
                              <div className="mt-0.5 font-sans text-[11px] text-muted-foreground">
                                per lot
                              </div>
                            </>
                          )}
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
                                  <div className="mt-1 border-t border-border pt-1 flex justify-between font-semibold">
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
                          <div className="text-foreground whitespace-nowrap">
                            {formatShortDate(ipo.milestones.openDate)} – {formatShortDate(ipo.milestones.closeDate)}
                          </div>
                          <div className="mt-0.5 font-sans text-[11px] text-muted-foreground whitespace-nowrap">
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

          {/* Mobile Stacked Summary Cards */}
          <div className="grid gap-3 md:hidden">
            {ipos.map((ipo) => {
              const gmpPct = getGmpPercent(ipo);
              const estListing = getEstListingPrice(ipo);
              const estProfit = getEstRetailProfit(ipo);
              const tone = getSentimentTone(ipo.gmp);
              const starred = isWatchlisted(ipo.slug);
              const compared = isCompared(ipo.slug);

              return (
                <Card
                  key={ipo.slug}
                  onClick={() => navigate(`/ipo/${ipo.slug}`)}
                  className="p-4 transition-colors active:bg-surface-hover cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <CompanyMonogram
                        monogram={ipo.monogram}
                        accentHue={ipo.accentHue}
                        size="md"
                      />
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-foreground">
                          {ipo.name.replace(' Ltd', '')}
                        </h3>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <span className="truncate">{ipo.sector}</span>
                          <span>·</span>
                          <SegmentText segment={ipo.segment} />
                        </div>
                      </div>
                    </div>
                    <StatusBadge status={ipo.status} />
                  </div>

                  {/* Key metrics grid */}
                  <div className="mt-4 grid grid-cols-3 gap-3 border-t border-border/70 pt-3 font-mono tabular-nums">
                    <div>
                      <div className="font-sans text-[11px] text-muted-foreground">GMP</div>
                      {ipo.gmp === null || gmpPct === null ? (
                        <div className="mt-0.5 font-sans text-xs text-muted-foreground">
                          Not Verified
                        </div>
                      ) : (
                        <div
                          className={cn(
                            'mt-0.5 text-sm font-semibold',
                            tone === 'positive'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : tone === 'negative'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-foreground'
                          )}
                        >
                          {formatInr(ipo.gmp, { signed: true })}
                          <span className="block text-[11px] font-normal">
                            {formatPercent(gmpPct, { signed: true })}
                          </span>
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="font-sans text-[11px] text-muted-foreground">Est. Profit</div>
                      <div
                        className={cn(
                          'mt-0.5 text-sm font-medium',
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
                      <div className="font-sans text-[11px] text-muted-foreground">
                        {estListing === null ? '—' : `Est. ${formatInr(estListing)}`}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-sans text-[11px] text-muted-foreground">Price Band</div>
                      <div className="mt-0.5 text-sm font-medium text-foreground">
                        {formatInr(ipo.priceBandHigh)}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {ipo.subscription ? `${ipo.subscription.total.toFixed(1)}x sub` : `${ipo.lotSize} sh`}
                      </div>
                    </div>
                  </div>

                  {/* Card footer actions */}
                  <div className="mt-3 flex items-center justify-between border-t border-border/70 pt-3">
                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground font-mono tabular-nums">
                      <span>
                        {formatShortDate(ipo.milestones.openDate)}–{formatShortDate(ipo.milestones.closeDate)}
                      </span>
                      <span>·</span>
                      <ConfidenceIndicator level={ipo.confidence} />
                    </div>
                    <div
                      className="flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => toggleCompare(ipo.slug, ipo.name)}
                        aria-label={compared ? 'Remove from comparison' : 'Compare IPO'}
                        className={cn(
                          'flex h-9 w-9 items-center justify-center rounded-lg transition-colors cursor-pointer',
                          compared
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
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
                          'flex h-9 w-9 items-center justify-center rounded-lg transition-colors cursor-pointer',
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

          {/* Grounded Web Sources footer */}
          {feedMeta.sources.length > 0 && (
            <Card className="p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-foreground">
                  Grounded Web Sources ({feedMeta.sources.length})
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
                      className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <span className="max-w-[220px] truncate">{label}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  );
                })}
              </div>
            </Card>
          )}
        </>
      )}
    </div>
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
          <div key={idx} className="flex items-center justify-between gap-4 p-5">
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-lg" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-44" />
                <Skeleton className="h-3 w-32" />
              </div>
            </div>
            <div className="hidden md:flex items-center gap-8">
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
