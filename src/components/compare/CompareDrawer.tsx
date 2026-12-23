import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Scale, Trash2, X } from 'lucide-react';
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
  SheetContent,
  Dialog,
} from '@/src/components/ui/dialog';
import { Button } from '@/src/components/ui/button';
import {
  CompanyMonogram,
  ConfidenceIndicator,
  StatusBadge,
} from '@/src/components/shared/IpoIndicators';
import { useAppState } from '@/src/contexts/AppStateContext';
import { getIpos } from '@/src/services/ipoService';
import {
  cn,
  formatCrore,
  formatInr,
  formatPercent,
  formatShortDate,
  getEstListingPrice,
  getEstRetailProfit,
  getGmpPercent,
  getMinRetailInvestment,
} from '@/src/lib/utils';
import type { IpoRecord } from '@/src/types/ipo';

export function CompareDockAndDrawer() {
  const {
    compareSlugs,
    removeFromCompare,
    clearCompare,
    isCompareOpen,
    setCompareOpen,
    feedVersion,
  } = useAppState();
  const [allIpos, setAllIpos] = useState<IpoRecord[]>([]);

  useEffect(() => {
    void getIpos().then(setAllIpos);
  }, [feedVersion]);

  const selected = useMemo(
    () =>
      compareSlugs
        .map((slug) => allIpos.find((item) => item.slug === slug))
        .filter((item): item is IpoRecord => Boolean(item)),
    [compareSlugs, allIpos]
  );

  // Highlight best values across compared items
  const bestGmpPct = useMemo(() => {
    const vals = selected.map((i) => getGmpPercent(i)).filter((v): v is number => v !== null);
    return vals.length > 1 ? Math.max(...vals) : null;
  }, [selected]);

  const bestSub = useMemo(() => {
    const vals = selected
      .map((i) => i.subscription?.total ?? null)
      .filter((v): v is number => v !== null);
    return vals.length > 1 ? Math.max(...vals) : null;
  }, [selected]);

  const lowestPe = useMemo(() => {
    const vals = selected
      .map((i) => i.valuation.pePostIpo)
      .filter((v): v is number => v !== null && v > 0);
    return vals.length > 1 ? Math.min(...vals) : null;
  }, [selected]);

  const bestRonw = useMemo(() => {
    const vals = selected.map((i) => i.valuation.ronwPercent);
    return vals.length > 1 ? Math.max(...vals) : null;
  }, [selected]);

  return (
    <>
      {/* Floating dock trigger when 1–3 IPOs are selected */}
      {selected.length > 0 && !isCompareOpen && (
        <div className="fixed bottom-[72px] left-1/2 z-40 max-w-[calc(100vw-1.5rem)] -translate-x-1/2 lg:bottom-6">
          <div className="flex items-center gap-2 rounded-xl border border-border bg-card/95 px-2.5 py-2 shadow-2xl backdrop-blur-md sm:px-3">
            <div className="flex -space-x-1.5">
              {selected.map((ipo) => (
                <div
                  key={ipo.slug}
                  title={ipo.name}
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-card text-[10px] font-semibold text-white"
                  style={{ backgroundColor: ipo.accentHue }}
                >
                  {ipo.monogram}
                </div>
              ))}
            </div>
            <span className="px-1 text-xs font-medium text-foreground whitespace-nowrap tabular-nums">
              {selected.length} / 3 selected
            </span>
            <Button size="sm" onClick={() => setCompareOpen(true)} className="h-8 gap-1.5 px-3">
              <Scale className="h-3.5 w-3.5" />
              Compare
            </Button>
            <button
              type="button"
              onClick={clearCompare}
              aria-label="Clear comparison"
              className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Slide-over comparison drawer */}
      <Dialog open={isCompareOpen} onOpenChange={setCompareOpen}>
        <SheetContent className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <DialogHeader className="pr-0">
              <DialogTitle className="flex items-center gap-2 text-base">
                <Scale className="h-4 w-4 text-muted-foreground" />
                Side-by-Side IPO Comparison
              </DialogTitle>
              <DialogDescription className="text-xs">
                Comparing {selected.length} of 3 selected issues. Best comparative figures are highlighted.
              </DialogDescription>
            </DialogHeader>
            <div className="flex items-center gap-2">
              {selected.length > 0 && (
                <Button variant="ghost" size="sm" onClick={clearCompare} className="gap-1.5">
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear all
                </Button>
              )}
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                aria-label="Close comparison drawer"
                className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {selected.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
              <Scale className="mb-3 h-8 w-8 text-muted-foreground/60" />
              <p className="text-sm font-medium text-foreground">No IPOs selected yet</p>
              <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                Use the compare icon on any row in the Live GMP Board or Watchlist to compare up to 3 IPOs side by side.
              </p>
              <Button variant="secondary" size="sm" className="mt-4" onClick={() => setCompareOpen(false)}>
                Browse Live GMP Board
              </Button>
            </div>
          ) : (
            <div className="subtle-scroll flex-1 overflow-auto p-4 sm:p-5">
              <div className="min-w-[540px]">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="sticky left-0 z-10 w-32 bg-card pb-4 pr-3 text-left align-top text-xs font-medium text-muted-foreground sm:w-44 sm:pr-4">
                        Metric
                      </th>
                      {selected.map((ipo) => (
                        <th key={ipo.slug} className="px-3 pb-4 text-left align-top">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <CompanyMonogram monogram={ipo.monogram} accentHue={ipo.accentHue} size="sm" />
                              <div className="min-w-0">
                                <Link
                                  to={`/ipo/${ipo.slug}`}
                                  onClick={() => setCompareOpen(false)}
                                  className="block truncate text-sm font-semibold text-foreground hover:underline"
                                >
                                  {ipo.name.replace(' Ltd', '')}
                                </Link>
                                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-normal text-muted-foreground">
                                  <span>{ipo.segment}</span>
                                  <span>·</span>
                                  <StatusBadge status={ipo.status} />
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeFromCompare(ipo.slug)}
                              aria-label={`Remove ${ipo.name}`}
                              className="rounded p-1 text-muted-foreground hover:bg-surface-hover hover:text-foreground cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    <CompareRow label="Price Band">
                      {selected.map((ipo) => (
                        <td key={ipo.slug} className="px-3 py-3 font-mono text-xs tabular-nums text-foreground">
                          {formatInr(ipo.priceBandLow)} – {formatInr(ipo.priceBandHigh)}
                        </td>
                      ))}
                    </CompareRow>
                    <CompareRow label="Lot Size / Min Retail">
                      {selected.map((ipo) => (
                        <td key={ipo.slug} className="px-3 py-3 font-mono text-xs tabular-nums text-foreground">
                          <div>{ipo.lotSize.toLocaleString('en-IN')} shares</div>
                          <div className="text-[11px] text-muted-foreground">
                            {formatInr(getMinRetailInvestment(ipo))}
                          </div>
                        </td>
                      ))}
                    </CompareRow>
                    <CompareRow label="Issue Size (Fresh / OFS)">
                      {selected.map((ipo) => (
                        <td key={ipo.slug} className="px-3 py-3 font-mono text-xs tabular-nums text-foreground">
                          <div>{formatCrore(ipo.issueSizeCr)}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {formatCrore(ipo.freshIssueCr)} fresh · {formatCrore(ipo.ofsCr)} OFS
                          </div>
                        </td>
                      ))}
                    </CompareRow>
                    <CompareRow label="Observed GMP (₹ / %)">
                      {selected.map((ipo) => {
                        const pct = getGmpPercent(ipo);
                        const isBest = pct !== null && bestGmpPct !== null && pct === bestGmpPct;
                        return (
                          <td key={ipo.slug} className="px-3 py-3 font-mono text-xs tabular-nums">
                            {ipo.gmp === null || pct === null ? (
                              <span className="font-sans text-muted-foreground">Not Verified</span>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={cn(
                                    'font-semibold',
                                    ipo.gmp > 0
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : ipo.gmp < 0
                                      ? 'text-rose-600 dark:text-rose-400'
                                      : 'text-foreground'
                                  )}
                                >
                                  {formatInr(ipo.gmp, { signed: true })} ({formatPercent(pct, { signed: true })})
                                </span>
                                {isBest && <Check className="h-3.5 w-3.5 text-emerald-500" aria-label="Highest GMP %" />}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </CompareRow>
                    <CompareRow label="Est. Listing Price">
                      {selected.map((ipo) => {
                        const est = getEstListingPrice(ipo);
                        return (
                          <td key={ipo.slug} className="px-3 py-3 font-mono text-xs tabular-nums text-foreground">
                            {est === null ? '—' : formatInr(est)}
                          </td>
                        );
                      })}
                    </CompareRow>
                    <CompareRow label="Est. Profit / Lot">
                      {selected.map((ipo) => {
                        const profit = getEstRetailProfit(ipo);
                        return (
                          <td
                            key={ipo.slug}
                            className={cn(
                              'px-3 py-3 font-mono text-xs font-medium tabular-nums',
                              profit === null
                                ? 'text-muted-foreground'
                                : profit > 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : profit < 0
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-foreground'
                            )}
                          >
                            {profit === null ? '—' : formatInr(profit, { signed: true })}
                          </td>
                        );
                      })}
                    </CompareRow>
                    <CompareRow label="Data Confidence">
                      {selected.map((ipo) => (
                        <td key={ipo.slug} className="px-3 py-3">
                          <ConfidenceIndicator level={ipo.confidence} />
                        </td>
                      ))}
                    </CompareRow>
                    <CompareRow label="Total Subscription">
                      {selected.map((ipo) => {
                        const sub = ipo.subscription?.total ?? null;
                        const isBest = sub !== null && bestSub !== null && sub === bestSub;
                        return (
                          <td key={ipo.slug} className="px-3 py-3 font-mono text-xs tabular-nums text-foreground">
                            {sub === null ? (
                              <span className="font-sans text-muted-foreground">Not open</span>
                            ) : (
                              <div>
                                <span className={cn('font-semibold', isBest && 'text-emerald-600 dark:text-emerald-400')}>
                                  {sub.toFixed(1)}x
                                </span>
                                <div className="text-[11px] text-muted-foreground">
                                  QIB {ipo.subscription?.qib.toFixed(1)}x · RII {ipo.subscription?.rii.toFixed(1)}x
                                </div>
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </CompareRow>
                    <CompareRow label="Post-IPO P/E">
                      {selected.map((ipo) => {
                        const pe = ipo.valuation.pePostIpo;
                        const isBest = pe !== null && lowestPe !== null && pe === lowestPe;
                        return (
                          <td key={ipo.slug} className="px-3 py-3 font-mono text-xs tabular-nums text-foreground">
                            {pe === null ? (
                              '—'
                            ) : (
                              <span className={cn(isBest && 'font-semibold text-emerald-600 dark:text-emerald-400')}>
                                {pe.toFixed(1)}x
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </CompareRow>
                    <CompareRow label="RoNW %">
                      {selected.map((ipo) => {
                        const ronw = ipo.valuation.ronwPercent;
                        const isBest = ronw > 0 && bestRonw !== null && ronw === bestRonw;
                        return (
                          <td key={ipo.slug} className="px-3 py-3 font-mono text-xs tabular-nums text-foreground">
                            {ronw > 0 ? (
                              <span className={cn(isBest && 'font-semibold text-emerald-600 dark:text-emerald-400')}>
                                {ronw.toFixed(1)}%
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                        );
                      })}
                    </CompareRow>
                    <CompareRow label="Debt / Equity">
                      {selected.map((ipo) => (
                        <td key={ipo.slug} className="px-3 py-3 font-mono text-xs tabular-nums text-foreground">
                          {ipo.valuation.debtToEquity > 0 ? (
                            ipo.valuation.debtToEquity.toFixed(2)
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                      ))}
                    </CompareRow>
                    <CompareRow label="Key Dates">
                      {selected.map((ipo) => (
                        <td key={ipo.slug} className="px-3 py-3 font-mono text-[11px] tabular-nums text-muted-foreground">
                          <div className="text-foreground">
                            {formatShortDate(ipo.milestones.openDate)} – {formatShortDate(ipo.milestones.closeDate)}
                          </div>
                          <div>Lists {formatShortDate(ipo.milestones.listingDate)}</div>
                        </td>
                      ))}
                    </CompareRow>
                    <CompareRow label="Action">
                      {selected.map((ipo) => (
                        <td key={ipo.slug} className="px-3 py-3">
                          <Link
                            to={`/ipo/${ipo.slug}`}
                            onClick={() => setCompareOpen(false)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-foreground hover:text-emerald-600 dark:hover:text-emerald-400"
                          >
                            View details
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        </td>
                      ))}
                    </CompareRow>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </SheetContent>
      </Dialog>
    </>
  );
}

function CompareRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <tr className="hover:bg-surface-hover/40 transition-colors">
      <td className="sticky left-0 z-10 bg-card py-3 pr-3 text-xs font-medium text-muted-foreground whitespace-nowrap sm:pr-4">
        {label}
      </td>
      {children}
    </tr>
  );
}
