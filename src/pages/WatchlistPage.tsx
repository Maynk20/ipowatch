import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bookmark, Scale, Trash2 } from 'lucide-react';
import { Card } from '@/src/components/ui/card';
import { Button } from '@/src/components/ui/button';
import {
  CompanyMonogram,
  ConfidenceIndicator,
  SegmentText,
  StatusBadge,
} from '@/src/components/shared/IpoIndicators';
import { useAppState } from '@/src/contexts/AppStateContext';
import { getIpos } from '@/src/services/ipoService';
import {
  cn,
  formatInr,
  formatPercent,
  formatShortDate,
  getEstListingPrice,
  getEstRetailProfit,
  getGmpPercent,
  getMinRetailInvestment,
} from '@/src/lib/utils';
import type { IpoRecord } from '@/src/types/ipo';

export function WatchlistPage() {
  const {
    watchlistSlugs,
    toggleWatchlist,
    clearWatchlist,
    isCompared,
    toggleCompare,
    setCompareOpen,
    compareSlugs,
    feedVersion,
  } = useAppState();
  const [allIpos, setAllIpos] = useState<IpoRecord[]>([]);

  useEffect(() => {
    void getIpos().then(setAllIpos);
  }, [feedVersion]);

  const savedIpos = useMemo(
    () =>
      watchlistSlugs
        .map((slug) => allIpos.find((i) => i.slug === slug))
        .filter((i): i is IpoRecord => Boolean(i)),
    [watchlistSlugs, allIpos]
  );

  const totalRetailCapital = useMemo(
    () => savedIpos.reduce((sum, ipo) => sum + getMinRetailInvestment(ipo), 0),
    [savedIpos]
  );

  const totalEstProfit = useMemo(
    () => savedIpos.reduce((sum, ipo) => sum + (getEstRetailProfit(ipo) ?? 0), 0),
    [savedIpos]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground text-balance">
            Watchlist
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Saved locally in your browser with zero login required. Syncs automatically when Supabase Auth is connected.
          </p>
        </div>

        {savedIpos.length > 0 && (
          <div className="flex items-center gap-2">
            {compareSlugs.length > 0 && (
              <Button variant="secondary" size="sm" onClick={() => setCompareOpen(true)} className="gap-1.5">
                <Scale className="h-3.5 w-3.5" />
                Open Comparison ({compareSlugs.length})
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={clearWatchlist} className="gap-1.5 text-muted-foreground">
              <Trash2 className="h-3.5 w-3.5" />
              Clear all
            </Button>
          </div>
        )}
      </div>

      {/* Summary Bar */}
      {savedIpos.length > 0 && (
        <Card className="grid grid-cols-1 divide-y divide-border/70 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="p-5">
            <div className="text-xs text-muted-foreground">Saved IPOs</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-foreground">
              {savedIpos.length}
            </div>
          </div>
          <div className="p-5">
            <div className="text-xs text-muted-foreground">Total Capital (1 Retail Lot Each)</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-foreground">
              {formatInr(totalRetailCapital)}
            </div>
          </div>
          <div className="p-5">
            <div className="text-xs text-muted-foreground">Combined Est. Profit (1 Lot Each)</div>
            <div
              className={cn(
                'mt-1 font-mono text-2xl font-semibold tabular-nums',
                totalEstProfit > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : totalEstProfit < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-foreground'
              )}
            >
              {formatInr(totalEstProfit, { signed: true })}
            </div>
          </div>
        </Card>
      )}

      {savedIpos.length === 0 ? (
        <Card className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <Bookmark className="mb-3 h-8 w-8 text-muted-foreground/60" />
          <h2 className="text-base font-semibold text-foreground">Your watchlist is empty</h2>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            Click Save / Star on any IPO in the Live GMP Board to track it here and calculate combined 1-lot capital.
          </p>
          <Link to="/" className="mt-5">
            <Button variant="secondary" size="sm">
              Browse Live GMP Board
            </Button>
          </Link>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {savedIpos.map((ipo) => {
            const gmpPct = getGmpPercent(ipo);
            const estListing = getEstListingPrice(ipo);
            const estProfit = getEstRetailProfit(ipo);
            const minInv = getMinRetailInvestment(ipo);
            const compared = isCompared(ipo.slug);

            return (
              <Card key={ipo.slug} className="flex flex-col justify-between p-5">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <CompanyMonogram monogram={ipo.monogram} accentHue={ipo.accentHue} size="md" />
                      <div className="min-w-0">
                        <Link
                          to={`/ipo/${ipo.slug}`}
                          className="block truncate text-sm font-semibold text-foreground hover:underline"
                        >
                          {ipo.name.replace(' Ltd', '')}
                        </Link>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <SegmentText segment={ipo.segment} />
                          <span>·</span>
                          <StatusBadge status={ipo.status} />
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleWatchlist(ipo.slug, ipo.name)}
                      aria-label={`Remove ${ipo.name}`}
                      className="rounded-md p-1.5 text-muted-foreground hover:bg-surface-hover hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3 border-t border-border/70 pt-3 font-mono text-xs tabular-nums">
                    <div>
                      <div className="font-sans text-[11px] text-muted-foreground">GMP</div>
                      {ipo.gmp === null || gmpPct === null ? (
                        <div className="mt-0.5 font-sans text-xs text-muted-foreground">Not Verified</div>
                      ) : (
                        <div
                          className={cn(
                            'mt-0.5 text-sm font-semibold',
                            ipo.gmp > 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : ipo.gmp < 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-foreground'
                          )}
                        >
                          {formatInr(ipo.gmp, { signed: true })} ({formatPercent(gmpPct, { signed: true })})
                        </div>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="font-sans text-[11px] text-muted-foreground">Est. Profit / Lot</div>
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
                    </div>
                    <div>
                      <div className="font-sans text-[11px] text-muted-foreground">1 Retail Lot</div>
                      <div className="mt-0.5 font-medium text-foreground">{formatInr(minInv)}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-sans text-[11px] text-muted-foreground">Est. Listing</div>
                      <div className="mt-0.5 font-medium text-foreground">
                        {estListing === null ? '—' : formatInr(estListing)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3">
                  <div className="flex items-center gap-2 text-[11px] text-muted-foreground font-mono tabular-nums">
                    <span>Lists {formatShortDate(ipo.milestones.listingDate)}</span>
                    <span>·</span>
                    <ConfidenceIndicator level={ipo.confidence} />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleCompare(ipo.slug, ipo.name)}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer',
                        compared
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          : 'text-muted-foreground hover:bg-surface-hover hover:text-foreground'
                      )}
                    >
                      <Scale className="h-3 w-3" />
                      {compared ? 'Added' : 'Compare'}
                    </button>
                    <Link
                      to={`/ipo/${ipo.slug}`}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-foreground hover:text-emerald-600 dark:hover:text-emerald-400"
                    >
                      Open
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
