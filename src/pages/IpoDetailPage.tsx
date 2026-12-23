import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Calculator,
  Check,
  CheckCircle2,
  ExternalLink,
  FileText,
  Scale,
  Share2,
  Star,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Button } from '@/src/components/ui/button';
import { Skeleton } from '@/src/components/ui/skeleton';
import {
  CompanyMonogram,
  ConfidenceIndicator,
  SegmentText,
  StatusBadge,
} from '@/src/components/shared/IpoIndicators';
import { APP_CONFIG, REGISTRARS } from '@/src/config/appConfig';
import { useAppState } from '@/src/contexts/AppStateContext';
import { getIpoBySlug } from '@/src/services/ipoService';
import {
  cn,
  formatCrore,
  formatFullDate,
  formatInr,
  formatPercent,
  formatShortDate,
  getActualListingGain,
  getEstListingPrice,
  getEstRetailProfit,
  getGmpPercent,
  getMinRetailInvestment,
} from '@/src/lib/utils';
import type { IpoRecord } from '@/src/types/ipo';

export function IpoDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { isWatchlisted, toggleWatchlist, isCompared, toggleCompare, feedVersion, feedMeta } = useAppState();

  const [ipo, setIpo] = useState<IpoRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [chartMode, setChartMode] = useState<'inr' | 'pct'>('inr');

  useEffect(() => {
    let active = true;
    setLoading(true);
    void getIpoBySlug(slug ?? '').then((res) => {
      if (!active) return;
      setIpo(res);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [slug, feedVersion]);

  const chartData = useMemo(() => {
    if (!ipo) return [];
    return ipo.gmpHistory.map((pt) => ({
      ...pt,
      gmpPct: Number(((pt.gmp / ipo.priceBandHigh) * 100).toFixed(2)),
      estListing: ipo.priceBandHigh + pt.gmp,
    }));
  }, [ipo]);

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('IPO page link copied to clipboard');
    } catch {
      toast.info('Copy the URL from your browser address bar to share.');
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-14 w-full rounded-xl" />
        <Skeleton className="h-44 w-full rounded-xl" />
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-72 lg:col-span-2 rounded-xl" />
          <Skeleton className="h-72 rounded-xl" />
        </div>
      </div>
    );
  }

  if (!ipo) {
    return (
      <Card className="mx-auto max-w-lg px-6 py-16 text-center">
        <h1 className="text-lg font-semibold text-foreground">IPO not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The requested issue could not be found in the current dataset.
        </p>
        <Button variant="secondary" className="mt-6" onClick={() => navigate('/')}>
          <ArrowLeft className="h-4 w-4" />
          Back to Live GMP Board
        </Button>
      </Card>
    );
  }

  const gmpPct = getGmpPercent(ipo);
  const estListing = getEstListingPrice(ipo);
  const estProfit = getEstRetailProfit(ipo);
  const minInv = getMinRetailInvestment(ipo);
  const actualGain = getActualListingGain(ipo);
  const registrar = REGISTRARS[ipo.registrarId];
  const starred = isWatchlisted(ipo.slug);
  const compared = isCompared(ipo.slug);

  const freshPct = ipo.issueSizeCr > 0 ? (ipo.freshIssueCr / ipo.issueSizeCr) * 100 : 0;
  const ofsPct = 100 - freshPct;

  // Timeline step evaluation against live IST date
  const todayIso = feedMeta.todayIstIso || APP_CONFIG.referenceTodayIso;
  const steps = [
    { label: 'Opening Date', date: ipo.milestones.openDate },
    { label: 'Closing Date', date: ipo.milestones.closeDate },
    { label: 'Basis of Allotment', date: ipo.milestones.allotmentDate },
    { label: 'Refund Initiation', date: ipo.milestones.refundDate },
    { label: 'Demat Credit', date: ipo.milestones.dematCreditDate },
    { label: 'Listing Date', date: ipo.milestones.listingDate },
  ];

  const getStepState = (dateIso: string, idx: number): 'completed' | 'current' | 'upcoming' => {
    if (dateIso < todayIso) return 'completed';
    if (dateIso === todayIso) return 'current';
    const prevCompleted = idx > 0 && steps[idx - 1].date < todayIso;
    if (prevCompleted) return 'current';
    return 'upcoming';
  };

  // Max subscription multiple for horizontal progress bars
  const maxSubValue = ipo.subscription
    ? Math.max(
        ipo.subscription.qib,
        ipo.subscription.niiTotal,
        ipo.subscription.bNii,
        ipo.subscription.sNii,
        ipo.subscription.rii,
        ipo.subscription.employee ?? 0,
        ipo.subscription.shareholder ?? 0,
        1
      )
    : 1;

  return (
    <div className="space-y-6">
      {/* Detail Header (non-sticky on mobile to preserve reading viewport; sticky on md+) */}
      <div className="border-b border-border pb-3.5 md:sticky md:top-14 md:z-20 md:-mx-6 md:bg-background/95 md:px-6 md:py-3 md:backdrop-blur-md">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => navigate(-1)}
              aria-label="Go back"
              className="h-10 w-10 shrink-0 md:h-8 md:w-8"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <CompanyMonogram monogram={ipo.monogram} accentHue={ipo.accentHue} size="md" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-base font-semibold tracking-tight text-foreground sm:text-lg">
                  {ipo.name.replace(' Ltd', '')}
                </h1>
                <StatusBadge status={ipo.status} className="shrink-0" />
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground sm:text-xs">
                <SegmentText segment={ipo.segment} />
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-foreground">
                  {formatInr(ipo.priceBandLow)}–{formatInr(ipo.priceBandHigh)}
                </span>
                <span className="hidden sm:inline" aria-hidden="true">·</span>
                <span className="hidden sm:inline">{ipo.sector}</span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Button
              variant={compared ? 'secondary' : 'outline'}
              size="sm"
              onClick={() => toggleCompare(ipo.slug, ipo.name)}
              aria-label={compared ? 'Remove from comparison' : 'Compare IPO'}
              className={cn(
                'h-9 w-9 px-0 sm:w-auto sm:px-3',
                compared && 'border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
              )}
            >
              <Scale className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{compared ? 'Comparing' : 'Compare'}</span>
            </Button>
            <Button
              variant={starred ? 'secondary' : 'outline'}
              size="sm"
              onClick={() => toggleWatchlist(ipo.slug, ipo.name)}
              aria-label={starred ? 'Remove from watchlist' : 'Add to watchlist'}
              className={cn(
                'h-9 w-9 px-0 sm:w-auto sm:px-3',
                starred && 'border-amber-500/40 text-amber-600 dark:text-amber-400'
              )}
            >
              <Star className={cn('h-3.5 w-3.5', starred && 'fill-amber-500 text-amber-500')} />
              <span className="hidden sm:inline">{starred ? 'Saved' : 'Watchlist'}</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleShare()}
              aria-label="Share IPO link"
              className="h-9 w-9 px-0 sm:w-auto sm:px-3"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Share</span>
            </Button>
          </div>
        </div>
      </div>

      {/* GMP Hero Card — switches automatically to Post-Listing Performance Mode or Unverified */}
      <Card className="p-5 sm:p-6">
        {ipo.status === 'Listed' && ipo.actualListingPrice !== undefined && actualGain ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-medium text-sky-600 dark:text-sky-400">
                  Post-Listing Performance Mode
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Listed on {formatFullDate(ipo.milestones.listingDate)} · {ipo.exchanges.join(' / ')}
                </p>
              </div>
              <ConfidenceIndicator level={ipo.confidence} />
            </div>

            <div className="grid grid-cols-2 gap-4 border-t border-border/70 pt-4 sm:gap-5 sm:pt-5 lg:grid-cols-4">
              <div>
                <div className="text-[11px] text-muted-foreground sm:text-xs">Issue Price</div>
                <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-foreground sm:text-2xl">
                  {formatInr(ipo.priceBandHigh)}
                </div>
                <div className="mt-1 text-[11px] text-muted-foreground font-mono tabular-nums sm:text-xs">
                  Lot: {ipo.lotSize.toLocaleString('en-IN')} sh
                </div>
              </div>
              <div>
                <div className="text-[11px] text-muted-foreground sm:text-xs">Actual Listing</div>
                <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-foreground sm:text-2xl">
                  {formatInr(ipo.actualListingPrice)}
                </div>
                {ipo.listingClosePrice !== undefined && (
                  <div className="mt-1 text-xs text-muted-foreground font-mono tabular-nums">
                    Day 1 Close: {formatInr(ipo.listingClosePrice)}
                  </div>
                )}
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Actual Listing Gain</div>
                <div
                  className={cn(
                    'mt-1 font-mono text-2xl font-semibold tabular-nums',
                    actualGain.gainInr >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  )}
                >
                  {formatPercent(actualGain.gainPercent, { signed: true })}
                </div>
                <div
                  className={cn(
                    'mt-1 font-mono text-xs tabular-nums',
                    actualGain.gainInr >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  )}
                >
                  {formatInr(actualGain.gainInr, { signed: true })} / share ({formatInr(actualGain.gainInr * ipo.lotSize, { signed: true })} / lot)
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">GMP vs Actual Variance</div>
                {ipo.gmp !== null && gmpPct !== null ? (
                  (() => {
                    const diffPct = actualGain.gainPercent - gmpPct;
                    const diffInr = actualGain.gainInr - ipo.gmp;
                    return (
                      <>
                        <div
                          className={cn(
                            'mt-1 font-mono text-2xl font-semibold tabular-nums',
                            diffPct >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          )}
                        >
                          {formatPercent(diffPct, { signed: true })}
                        </div>
                        <div className="mt-1 text-xs text-muted-foreground font-mono tabular-nums">
                          Final GMP: {formatInr(ipo.gmp, { signed: true })} ({diffInr >= 0 ? 'Beat by ' : 'Missed by '}
                          {formatInr(Math.abs(diffInr))})
                        </div>
                      </>
                    );
                  })()
                ) : (
                  <div className="mt-1 text-sm text-muted-foreground">No pre-listing GMP</div>
                )}
              </div>
            </div>
          </div>
        ) : ipo.gmp === null || gmpPct === null || estListing === null || estProfit === null ? (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="h-4 w-4" />
                <span className="text-sm font-semibold">GMP Not Verified Yet</span>
              </div>
              <p className="max-w-xl text-xs leading-relaxed text-muted-foreground">
                No reliable grey market observations have been confirmed for this issue yet. Instead of inventing an estimate, IPO Desk displays this status until verified quotes appear.
              </p>
              <div className="pt-1 font-mono text-[11px] text-muted-foreground tabular-nums">
                Last checked: {ipo.lastCheckedIst}
              </div>
            </div>
            <div className="flex shrink-0 flex-col gap-2 text-right font-mono tabular-nums">
              <div className="text-xs text-muted-foreground font-sans">Min. Retail Investment</div>
              <div className="text-xl font-semibold text-foreground">{formatInr(minInv)}</div>
              <div className="text-[11px] text-muted-foreground">
                {ipo.lotSize.toLocaleString('en-IN')} shares × {formatInr(ipo.priceBandHigh)}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span>Observed Grey Market Sentiment</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">Last checked: {ipo.lastCheckedIst}</span>
              </div>
              <ConfidenceIndicator level={ipo.confidence} />
            </div>

            <div className="grid grid-cols-2 gap-4 border-t border-border/70 pt-4 sm:gap-5 sm:pt-5 lg:grid-cols-4">
              <div>
                <div className="text-xs text-muted-foreground">Observed GMP</div>
                <div
                  className={cn(
                    'mt-1 font-mono text-2xl font-semibold tabular-nums sm:text-3xl',
                    ipo.gmp > 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : ipo.gmp < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-foreground'
                  )}
                >
                  {formatInr(ipo.gmp, { signed: true })}
                </div>
                <div
                  className={cn(
                    'mt-1 font-mono text-xs font-medium tabular-nums',
                    ipo.gmp > 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : ipo.gmp < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-muted-foreground'
                  )}
                >
                  {formatPercent(gmpPct, { signed: true })} of upper band
                </div>
              </div>

              <div>
                <div className="text-xs text-muted-foreground">Est. Listing Price</div>
                <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-foreground sm:text-3xl">
                  {formatInr(estListing)}
                </div>
                <div className="mt-1 text-xs text-muted-foreground font-mono tabular-nums">
                  {formatInr(ipo.priceBandHigh)} {ipo.gmp >= 0 ? '+' : '−'} {formatInr(Math.abs(ipo.gmp))}
                </div>
              </div>

              <div>
                <div className="text-xs text-muted-foreground">Est. Profit / Lot</div>
                <div
                  className={cn(
                    'mt-1 font-mono text-2xl font-semibold tabular-nums sm:text-3xl',
                    estProfit > 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : estProfit < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-foreground'
                  )}
                >
                  {formatInr(estProfit, { signed: true })}
                </div>
                <div className="mt-1 text-xs text-muted-foreground font-mono tabular-nums">
                  Lot size: {ipo.lotSize.toLocaleString('en-IN')} shares ({formatInr(minInv)})
                </div>
              </div>

              <div>
                <div className="text-xs text-muted-foreground">Observed Reference Range</div>
                <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-foreground sm:text-2xl">
                  {ipo.gmpRangeLow !== null && ipo.gmpRangeHigh !== null
                    ? `${formatInr(ipo.gmpRangeLow)} – ${formatInr(ipo.gmpRangeHigh)}`
                    : '—'}
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <Link
                    to={`/calculator?ipo=${ipo.slug}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    <Calculator className="h-3.5 w-3.5" />
                    Open in Calculator
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Chart + Subscription Row */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Interactive GMP Trend Chart */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
            <div>
              <CardTitle>GMP Trend</CardTitle>
              <CardDescription>
                {ipo.status === 'Listed'
                  ? 'Pre-listing daily grey market progression prior to debut'
                  : 'Daily observed grey market premium movement'}
              </CardDescription>
            </div>
            {chartData.length > 0 && (
              <div className="flex items-center gap-1 rounded-lg border border-border bg-background p-0.5">
                <button
                  type="button"
                  onClick={() => setChartMode('inr')}
                  className={cn(
                    'rounded-md px-2.5 py-1 font-mono text-xs font-medium transition-colors cursor-pointer',
                    chartMode === 'inr'
                      ? 'bg-secondary text-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  ₹
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode('pct')}
                  className={cn(
                    'rounded-md px-2.5 py-1 font-mono text-xs font-medium transition-colors cursor-pointer',
                    chartMode === 'pct'
                      ? 'bg-secondary text-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  %
                </button>
              </div>
            )}
          </CardHeader>
          <CardContent>
            {chartData.length === 0 ? (
              <div className="flex h-56 flex-col items-center justify-center rounded-lg border border-dashed border-border text-center px-4 sm:h-64">
                <p className="text-sm font-medium text-muted-foreground">No verified GMP trend data</p>
                <p className="mt-1 text-xs text-muted-foreground/80">
                  Daily trend points will appear here once grey market quotes are verified.
                </p>
              </div>
            ) : chartData.length === 1 ? (
              <div className="flex h-56 flex-col items-center justify-center rounded-lg border border-dashed border-border bg-secondary/20 text-center px-6 sm:h-64">
                <div className="text-xs text-muted-foreground">Initial live snapshot recorded</div>
                <div
                  className={cn(
                    'mt-2 font-mono text-2xl font-semibold tabular-nums',
                    chartData[0].gmp > 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : chartData[0].gmp < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-foreground'
                  )}
                >
                  {chartMode === 'inr'
                    ? formatInr(chartData[0].gmp, { signed: true })
                    : formatPercent(chartData[0].gmpPct, { signed: true })}
                </div>
                <div className="mt-1 font-mono text-xs text-muted-foreground tabular-nums">
                  {chartData[0].label} · Est. Listing {formatInr(chartData[0].estListing)}
                </div>
                <p className="mt-3 max-w-md text-xs text-muted-foreground/80">
                  Trend line builds automatically as subsequent live snapshots are captured during market hours.
                </p>
              </div>
            ) : (
              <div className="h-56 w-full sm:h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gmpAreaFill" x1="0" y1="0" x2="0" y2="1">
                        <stop
                          offset="5%"
                          stopColor={ipo.gmp !== null && ipo.gmp < 0 ? '#F43F5E' : '#10B981'}
                          stopOpacity={0.22}
                        />
                        <stop
                          offset="95%"
                          stopColor={ipo.gmp !== null && ipo.gmp < 0 ? '#F43F5E' : '#10B981'}
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,160,178,0.14)" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                      axisLine={false}
                      tickLine={false}
                      width={48}
                      tickFormatter={(v) => (chartMode === 'inr' ? `₹${v}` : `${v}%`)}
                    />
                    <ReferenceLine y={0} stroke="rgba(148,160,178,0.4)" strokeDasharray="3 3" />
                    <RechartsTooltip
                      content={({ active, payload }) => {
                        if (!active || !payload || !payload[0]) return null;
                        const pt = payload[0].payload as (typeof chartData)[number];
                        return (
                          <div className="rounded-lg border border-border bg-popover p-3 text-xs shadow-lg">
                            <div className="font-medium text-foreground">{pt.label}</div>
                            <div className="mt-1.5 space-y-1 font-mono tabular-nums">
                              <div className="flex justify-between gap-4">
                                <span className="font-sans text-muted-foreground">GMP (₹)</span>
                                <span className={pt.gmp >= 0 ? 'text-emerald-500' : 'text-rose-500'}>
                                  {formatInr(pt.gmp, { signed: true })}
                                </span>
                              </div>
                              <div className="flex justify-between gap-4">
                                <span className="font-sans text-muted-foreground">GMP (%)</span>
                                <span>{formatPercent(pt.gmpPct, { signed: true })}</span>
                              </div>
                              <div className="flex justify-between gap-4 border-t border-border pt-1">
                                <span className="font-sans text-muted-foreground">Est. Listing</span>
                                <span className="font-semibold text-foreground">{formatInr(pt.estListing)}</span>
                              </div>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey={chartMode === 'inr' ? 'gmp' : 'gmpPct'}
                      stroke={ipo.gmp !== null && ipo.gmp < 0 ? '#F43F5E' : '#10B981'}
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#gmpAreaFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Category-Wise Live Subscription Card */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle>Subscription Demand</CardTitle>
            <CardDescription>
              {ipo.subscription
                ? `Updated ${ipo.subscription.updatedAtIst}`
                : `Bidding opens ${formatFullDate(ipo.milestones.openDate)}`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!ipo.subscription ? (
              <div className="flex h-56 flex-col items-center justify-center rounded-lg border border-dashed border-border text-center px-4">
                <p className="text-sm font-medium text-muted-foreground">Bidding not started yet</p>
                <p className="mt-1 text-xs text-muted-foreground/80">
                  Live QIB, NII, and Retail demand figures will populate once the issue opens.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <SubscriptionBar label="QIB (Institutional)" value={ipo.subscription.qib} max={maxSubValue} />
                <div className="space-y-2.5">
                  <SubscriptionBar label="NII Total" value={ipo.subscription.niiTotal} max={maxSubValue} />
                  <div className="space-y-2 pl-3 border-l border-border">
                    <SubscriptionBar label="bNII (> ₹10 Lakh)" value={ipo.subscription.bNii} max={maxSubValue} subtle />
                    <SubscriptionBar label="sNII (₹2–10 Lakh)" value={ipo.subscription.sNii} max={maxSubValue} subtle />
                  </div>
                </div>
                <SubscriptionBar label="RII (Retail)" value={ipo.subscription.rii} max={maxSubValue} />
                {ipo.subscription.employee !== undefined && (
                  <SubscriptionBar label="Employee Quota" value={ipo.subscription.employee} max={maxSubValue} subtle />
                )}
                {ipo.subscription.shareholder !== undefined && (
                  <SubscriptionBar label="Shareholder Quota" value={ipo.subscription.shareholder} max={maxSubValue} subtle />
                )}

                <div className="flex items-center justify-between border-t border-border pt-3">
                  <span className="text-xs font-semibold text-foreground">Total Subscription</span>
                  <span className="font-mono text-lg font-semibold tabular-nums text-foreground">
                    {ipo.subscription.total.toFixed(1)}x
                  </span>
                </div>
                <p className="rounded-lg bg-secondary/50 p-3 text-xs leading-relaxed text-muted-foreground">
                  {ipo.subscription.retailAllotmentOddsNote}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 6-Step Visual IPO Timeline */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle>IPO Timeline</CardTitle>
          <CardDescription>Tentative schedule from opening through exchange listing</CardDescription>
        </CardHeader>
        <CardContent>
          {/* Desktop horizontal stepper */}
          <div className="hidden md:grid md:grid-cols-6 gap-2">
            {steps.map((step, idx) => {
              const state = getStepState(step.date, idx);
              return (
                <div key={step.label} className="relative flex flex-col">
                  <div className="flex items-center">
                    <div
                      className={cn(
                        'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold',
                        state === 'completed'
                          ? 'border-emerald-500 bg-emerald-500 text-white'
                          : state === 'current'
                          ? 'border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          : 'border-border bg-background text-muted-foreground'
                      )}
                    >
                      {state === 'completed' ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                    </div>
                    {idx < steps.length - 1 && (
                      <div
                        className={cn(
                          'h-[2px] flex-1 mx-2',
                          state === 'completed' ? 'bg-emerald-500/70' : 'bg-border'
                        )}
                      />
                    )}
                  </div>
                  <div className="mt-3 pr-2">
                    <div className="text-xs font-medium text-foreground">{step.label}</div>
                    <div className="mt-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
                      {formatShortDate(step.date)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Mobile vertical stepper */}
          <div className="space-y-4 md:hidden">
            {steps.map((step, idx) => {
              const state = getStepState(step.date, idx);
              return (
                <div key={step.label} className="flex items-start gap-3">
                  <div className="flex flex-col items-center">
                    <div
                      className={cn(
                        'flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-semibold',
                        state === 'completed'
                          ? 'border-emerald-500 bg-emerald-500 text-white'
                          : state === 'current'
                          ? 'border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          : 'border-border bg-background text-muted-foreground'
                      )}
                    >
                      {state === 'completed' ? <Check className="h-3 w-3" /> : idx + 1}
                    </div>
                  </div>
                  <div className="flex flex-1 items-center justify-between pt-0.5">
                    <span className="text-xs font-medium text-foreground">{step.label}</span>
                    <span className="font-mono text-xs tabular-nums text-muted-foreground">
                      {formatFullDate(step.date)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Company Overview & Issue Structure + Valuation Snapshot */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-4">
            <CardTitle>Company Overview &amp; Issue Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <p className="text-sm leading-relaxed text-muted-foreground">{ipo.summary}</p>

            {/* Fresh vs OFS visual split */}
            <div className="space-y-2 rounded-lg border border-border bg-background/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-foreground">
                  Total Issue Size: <span className="font-mono tabular-nums">{formatCrore(ipo.issueSizeCr)}</span>
                </span>
                <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums text-muted-foreground">
                  <span>Fresh: {formatCrore(ipo.freshIssueCr)} ({freshPct.toFixed(0)}%)</span>
                  <span>OFS: {formatCrore(ipo.ofsCr)} ({ofsPct.toFixed(0)}%)</span>
                </div>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-secondary">
                <div className="h-full bg-emerald-500" style={{ width: `${freshPct}%` }} />
                <div className="h-full bg-slate-400/70 dark:bg-slate-600" style={{ width: `${ofsPct}%` }} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 text-xs">
              <MetaPair label="Face Value" value={`₹${ipo.faceValue} / share`} mono />
              <MetaPair label="Exchanges" value={ipo.exchanges.join(', ')} />
              <MetaPair
                label="Registrar"
                value={ipo.isIllustrative ? registrar.shortName : 'Verify in RHP'}
              />
              <MetaPair label="Lot Size" value={`${ipo.lotSize.toLocaleString('en-IN')} shares`} mono />
            </div>

            <div className="border-t border-border/70 pt-4 text-xs">
              <span className="text-muted-foreground">Book Running Lead Managers: </span>
              <span className="text-foreground">{ipo.brlms.join(' · ')}</span>
            </div>
          </CardContent>
        </Card>

        {/* Valuation Snapshot Grid */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle>Valuation Snapshot</CardTitle>
            <CardDescription>Computed at upper price band ({formatInr(ipo.priceBandHigh)})</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4">
            <MetaPair
              label="EPS (Pre-IPO)"
              value={ipo.valuation.epsPreIpo ? `₹${ipo.valuation.epsPreIpo.toFixed(1)}` : '—'}
              mono
            />
            <MetaPair
              label="EPS (Post-IPO)"
              value={ipo.valuation.epsPostIpo ? `₹${ipo.valuation.epsPostIpo.toFixed(1)}` : '—'}
              mono
            />
            <MetaPair
              label="P/E (Pre-IPO)"
              value={ipo.valuation.pePreIpo ? `${ipo.valuation.pePreIpo.toFixed(1)}x` : '—'}
              mono
            />
            <MetaPair
              label="P/E (Post-IPO)"
              value={ipo.valuation.pePostIpo ? `${ipo.valuation.pePostIpo.toFixed(1)}x` : '—'}
              mono
            />
            <MetaPair
              label="RoNW %"
              value={ipo.valuation.ronwPercent ? `${ipo.valuation.ronwPercent.toFixed(1)}%` : '—'}
              mono
            />
            <MetaPair
              label="Debt / Equity"
              value={ipo.valuation.debtToEquity ? ipo.valuation.debtToEquity.toFixed(2) : '—'}
              mono
            />
            <MetaPair
              label="Market Cap"
              value={ipo.valuation.marketCapCr ? formatCrore(ipo.valuation.marketCapCr) : '—'}
              mono
            />
            <MetaPair label="Min Retail" value={formatInr(minInv)} mono />
          </CardContent>
        </Card>
      </div>

      {/* 3-Year Financial Highlights Table */}
      <Card className="overflow-hidden">
        <CardHeader className="pb-3">
          <CardTitle>Financial Highlights</CardTitle>
          <CardDescription>Restated consolidated figures (in ₹ Crores)</CardDescription>
        </CardHeader>
        {ipo.financials.length === 0 ? (
          <CardContent className="pt-0">
            <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-dashed border-border bg-secondary/20 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center">
              <span>
                Multi-year restated financials are not included in the live summary feed. Check the official RHP or linked issue page for audited statements.
              </span>
              {ipo.documents.drhpUrl && ipo.documents.drhpUrl.startsWith('http') && (
                <a
                  href={ipo.documents.drhpUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 font-medium text-foreground hover:underline"
                >
                  Open issue page
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </CardContent>
        ) : (
          <div className="subtle-scroll overflow-x-auto">
            <table className="w-full min-w-[580px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-y border-border text-[11px] font-medium text-muted-foreground">
                  <th className="py-3 pl-5 pr-3">Particulars (₹ Cr)</th>
                  {ipo.financials.map((row) => (
                    <th key={row.fiscalYear} className="px-4 py-3 text-right font-mono tabular-nums">
                      {row.fiscalYear}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70 font-mono text-xs tabular-nums">
                <FinancialLine label="Total Revenue" values={ipo.financials.map((f) => f.revenueCr)} />
                <FinancialLine label="Total Assets" values={ipo.financials.map((f) => f.totalAssetsCr)} />
                <FinancialLine label="Profit After Tax (PAT)" values={ipo.financials.map((f) => f.patCr)} highlight />
                <FinancialLine label="Net Worth" values={ipo.financials.map((f) => f.netWorthCr)} />
                <FinancialLine label="Reserves & Surplus" values={ipo.financials.map((f) => f.reservesCr)} />
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Strengths, Risks & Objectives */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              Key Strengths &amp; Objectives
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-xs leading-relaxed">
            <ul className="space-y-2 text-foreground/90">
              {ipo.strengths.map((item, idx) => (
                <li key={idx} className="flex gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-emerald-500" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="border-t border-border/70 pt-3">
              <div className="mb-2 text-[11px] font-semibold text-muted-foreground">
                Issue Objectives
              </div>
              <ul className="space-y-1.5 text-muted-foreground">
                {ipo.objectives.map((item, idx) => (
                  <li key={idx} className="flex gap-2">
                    <span className="font-mono text-foreground">{idx + 1}.</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="h-4 w-4" />
              Key Risks
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-xs leading-relaxed">
            <ul className="space-y-2 text-foreground/90">
              {ipo.risks.map((item, idx) => (
                <li key={idx} className="flex gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-rose-500" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="border-t border-border/70 pt-4">
              <div className="mb-2.5 text-[11px] font-semibold text-muted-foreground">
                Documents &amp; Allotment
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {ipo.documents.drhpUrl &&
                  (ipo.documents.drhpUrl.startsWith('http') ? (
                    <a
                      href={ipo.documents.drhpUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-surface-hover"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      {ipo.isIllustrative ? 'DRHP' : 'Issue Page'}
                      <ExternalLink className="h-3 w-3 text-muted-foreground" />
                    </a>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toast.info('DRHP link slot ready for live prospectus URL.')}
                    >
                      <FileText className="h-3.5 w-3.5" />
                      DRHP
                    </Button>
                  ))}
                {ipo.documents.rhpUrl &&
                  (ipo.documents.rhpUrl.startsWith('http') ? (
                    <a
                      href={ipo.documents.rhpUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-surface-hover"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      {ipo.isIllustrative ? 'RHP' : 'GMP Source'}
                      <ExternalLink className="h-3 w-3 text-muted-foreground" />
                    </a>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toast.info('RHP link slot ready for live prospectus URL.')}
                    >
                      <FileText className="h-3.5 w-3.5" />
                      RHP
                    </Button>
                  ))}
                {ipo.documents.anchorSheetUrl && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => toast.info('Anchor sheet slot ready for live allocation PDF.')}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Anchor Sheet
                  </Button>
                )}
                {ipo.isIllustrative ? (
                  <a
                    href={registrar.portalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
                  >
                    Check Allotment ({registrar.shortName})
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : (
                  <Link
                    to="/allotment"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
                  >
                    Allotment Portals
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function SubscriptionBar({
  label,
  value,
  max,
  subtle,
}: {
  label: string;
  value: number;
  max: number;
  subtle?: boolean;
}) {
  const widthPct = Math.min(100, Math.max(2, (value / max) * 100));
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className={cn(subtle ? 'text-muted-foreground' : 'font-medium text-foreground')}>
          {label}
        </span>
        <span className="font-mono tabular-nums text-foreground">{value.toFixed(2)}x</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
        <div
          className={cn(
            'h-full rounded-full transition-all',
            subtle ? 'bg-slate-400 dark:bg-slate-500' : 'bg-emerald-500'
          )}
          style={{ width: `${widthPct}%` }}
        />
      </div>
    </div>
  );
}

function MetaPair({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className={cn('mt-0.5 text-sm font-medium text-foreground', mono && 'font-mono tabular-nums')}>
        {value}
      </div>
    </div>
  );
}

function FinancialLine({
  label,
  values,
  highlight,
}: {
  label: string;
  values: number[];
  highlight?: boolean;
}) {
  return (
    <tr className="hover:bg-surface-hover/40 transition-colors">
      <td className={cn('py-3 pl-5 pr-3 font-sans', highlight ? 'font-semibold text-foreground' : 'text-muted-foreground')}>
        {label}
      </td>
      {values.map((val, idx) => (
        <td
          key={idx}
          className={cn('px-4 py-3 text-right', highlight ? 'font-semibold text-foreground' : 'text-foreground/90')}
        >
          ₹{val.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
        </td>
      ))}
    </tr>
  );
}
