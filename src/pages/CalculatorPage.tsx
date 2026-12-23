import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Button } from '@/src/components/ui/button';
import { Slider } from '@/src/components/ui/slider';
import { useAppState } from '@/src/contexts/AppStateContext';
import { getIpos } from '@/src/services/ipoService';
import { cn, formatInr, formatPercent } from '@/src/lib/utils';
import type { ApplicationCategory, IpoRecord } from '@/src/types/ipo';

const CATEGORIES: { id: ApplicationCategory; label: string; hint: string }[] = [
  { id: 'Retail', label: 'Retail', hint: 'Up to ₹2 Lakh' },
  { id: 'sNII', label: 'sNII', hint: '₹2L – ₹10L' },
  { id: 'bNII', label: 'bNII', hint: 'Above ₹10 Lakh' },
];

export function CalculatorPage() {
  const [searchParams] = useSearchParams();
  const { feedVersion } = useAppState();
  const initialSlug = searchParams.get('ipo');

  const [ipos, setIpos] = useState<IpoRecord[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>(initialSlug ?? 'custom');

  const [upperBand, setUpperBand] = useState<number>(425);
  const [lotSize, setLotSize] = useState<number>(35);
  const [gmp, setGmp] = useState<number>(118);
  const [category, setCategory] = useState<ApplicationCategory>('Retail');
  const [lots, setLots] = useState<number>(1);

  useEffect(() => {
    void getIpos().then((all) => {
      setIpos(all);
      const target =
        (initialSlug ? all.find((i) => i.slug === initialSlug) : null) ??
        all.find((i) => i.status === 'Open') ??
        all[0];
      if (target) {
        setSelectedSlug(target.slug);
        setUpperBand(target.priceBandHigh);
        setLotSize(target.lotSize);
        setGmp(target.gmp ?? 0);
      }
    });
  }, [initialSlug, feedVersion]);

  const handleSelectIpo = (slug: string) => {
    setSelectedSlug(slug);
    if (slug === 'custom') return;
    const match = ipos.find((i) => i.slug === slug);
    if (match) {
      setUpperBand(match.priceBandHigh);
      setLotSize(match.lotSize);
      setGmp(match.gmp ?? 0);
      setLots(1);
      setCategory('Retail');
    }
  };

  // Max slider range adjusts cleanly by category
  const maxLots = category === 'Retail' ? 15 : category === 'sNII' ? 50 : 120;

  const handleCategoryChange = (next: ApplicationCategory) => {
    setCategory(next);
    const singleLotAmt = Math.max(1, upperBand * lotSize);
    if (next === 'Retail') {
      const maxRetailLots = Math.max(1, Math.floor(200000 / singleLotAmt));
      setLots((prev) => Math.min(prev, maxRetailLots));
    } else if (next === 'sNII') {
      const minSniiLots = Math.max(1, Math.ceil(200001 / singleLotAmt));
      setLots(Math.min(50, minSniiLots));
    } else {
      const minBniiLots = Math.max(1, Math.ceil(1000001 / singleLotAmt));
      setLots(Math.min(120, minBniiLots));
    }
  };

  const calc = useMemo(() => {
    const safeBand = Math.max(0, Number.isFinite(upperBand) ? upperBand : 0);
    const safeLot = Math.max(0, Math.floor(Number.isFinite(lotSize) ? lotSize : 0));
    const safeGmp = Number.isFinite(gmp) ? gmp : 0;
    const safeLots = Math.max(1, lots);

    const totalShares = safeLot * safeLots;
    const totalInvestment = totalShares * safeBand;
    const estListingPrice = safeBand + safeGmp;
    const gainPct = safeBand > 0 ? (safeGmp / safeBand) * 100 : 0;
    const totalProfit = totalShares * safeGmp;

    const buildScenario = (multiplier: number, label: string, sublabel: string) => {
      const sGmp = safeGmp * multiplier;
      const sPrice = safeBand + sGmp;
      const sProfit = totalShares * sGmp;
      const sPct = safeBand > 0 ? (sGmp / safeBand) * 100 : 0;
      return { label, sublabel, gmp: sGmp, price: sPrice, profit: sProfit, pct: sPct };
    };

    const bear = buildScenario(0.5, 'Bear Case', '50% of GMP');
    const base = buildScenario(1.0, 'Base Case', '100% of GMP');
    const bull = buildScenario(1.3, 'Bull Case', '130% of GMP');

    const categoryWarning =
      category === 'Retail' && totalInvestment > 200000
        ? 'Exceeds ₹2,00,000 Retail limit — consider switching to sNII.'
        : category === 'sNII' && (totalInvestment <= 200000 || totalInvestment > 1000000)
        ? 'sNII applications typically range between ₹2 Lakh and ₹10 Lakh.'
        : category === 'bNII' && totalInvestment <= 1000000
        ? 'bNII applications must exceed ₹10,00,000.'
        : null;

    return {
      safeBand,
      totalShares,
      totalInvestment,
      estListingPrice,
      gainPct,
      totalProfit,
      bear,
      base,
      bull,
      categoryWarning,
    };
  }, [upperBand, lotSize, gmp, lots, category]);

  const handleReset = () => {
    setSelectedSlug('custom');
    setUpperBand(300);
    setLotSize(50);
    setGmp(45);
    setCategory('Retail');
    setLots(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground text-balance sm:text-2xl">
            Profit &amp; Lot Calculator
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            Estimate investment capital, breakeven price, and stress-test listing scenarios instantaneously.
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={handleReset} className="w-fit gap-1.5">
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Inputs Panel */}
        <Card className="lg:col-span-5">
          <CardHeader className="pb-4">
            <CardTitle>Inputs</CardTitle>
            <CardDescription>Auto-fill from an active IPO or enter custom figures</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* IPO Preset Selector */}
            <div>
              <label htmlFor="calc-ipo-select" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                Select IPO Preset
              </label>
              <select
                id="calc-ipo-select"
                value={selectedSlug}
                onChange={(e) => handleSelectIpo(e.target.value)}
                className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer sm:h-10"
              >
                <option value="custom">Custom Manual Input</option>
                {ipos.map((ipo) => (
                  <option key={ipo.slug} value={ipo.slug}>
                    {ipo.name} ({ipo.status}) — ₹{ipo.priceBandHigh} · GMP {ipo.gmp === null ? 'N/A' : formatInr(ipo.gmp, { signed: true })}
                  </option>
                ))}
              </select>
            </div>

            {/* Category Selector */}
            <div>
              <div className="mb-1.5 text-xs font-medium text-muted-foreground">Application Category</div>
              <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-border bg-background p-1">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategoryChange(cat.id)}
                    className={cn(
                      'rounded-md px-2 py-2 text-center transition-colors cursor-pointer',
                      category === cat.id
                        ? 'bg-secondary text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <div className="text-xs font-semibold">{cat.label}</div>
                    <div className="text-[10px] text-muted-foreground">{cat.hint}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Numeric inputs */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label htmlFor="calc-upper" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                  Upper Band (₹)
                </label>
                <input
                  id="calc-upper"
                  type="number"
                  inputMode="decimal"
                  min={1}
                  value={upperBand}
                  onChange={(e) => {
                    setSelectedSlug('custom');
                    setUpperBand(Number(e.target.value));
                  }}
                  className="h-11 w-full rounded-lg border border-input bg-background px-3 font-mono text-sm tabular-nums text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-10"
                />
              </div>
              <div>
                <label htmlFor="calc-lot" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                  Lot Size (shares)
                </label>
                <input
                  id="calc-lot"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={lotSize}
                  onChange={(e) => {
                    setSelectedSlug('custom');
                    setLotSize(Number(e.target.value));
                  }}
                  className="h-11 w-full rounded-lg border border-input bg-background px-3 font-mono text-sm tabular-nums text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-10"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="calc-gmp" className="text-xs font-medium text-muted-foreground">
                  Expected GMP per Share (₹)
                </label>
                <span className="text-[11px] text-muted-foreground">Negative allowed</span>
              </div>
              <input
                id="calc-gmp"
                type="number"
                inputMode="decimal"
                value={gmp}
                onChange={(e) => setGmp(Number(e.target.value))}
                className="h-11 w-full rounded-lg border border-input bg-background px-3 font-mono text-sm tabular-nums text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-10"
              />
            </div>

            {/* Number of Lots slider & stepper */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Number of Lots</span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="icon-sm"
                    onClick={() => setLots((v) => Math.max(1, v - 1))}
                    aria-label="Decrease lots"
                    className="h-10 w-10 sm:h-8 sm:w-8"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </Button>
                  <span className="w-10 text-center font-mono text-sm font-semibold tabular-nums text-foreground">
                    {lots}
                  </span>
                  <Button
                    variant="outline"
                    size="icon-sm"
                    onClick={() => setLots((v) => Math.min(maxLots, v + 1))}
                    aria-label="Increase lots"
                    className="h-10 w-10 sm:h-8 sm:w-8"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              <Slider
                value={[Math.min(lots, maxLots)]}
                min={1}
                max={maxLots}
                step={1}
                onValueChange={(vals) => setLots(vals[0] ?? 1)}
              />
              {calc.categoryWarning && (
                <p className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
                  {calc.categoryWarning}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Live Outputs & Stress Test */}
        <div className="space-y-6 lg:col-span-7">
          <Card className="p-5 sm:p-6">
            <div className="text-xs font-medium text-muted-foreground">Estimated Listing Profit / Loss</div>
            <div
              className={cn(
                'mt-2 font-mono text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl',
                calc.totalProfit > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : calc.totalProfit < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-foreground'
              )}
            >
              {formatInr(calc.totalProfit, { signed: true })}
            </div>
            <div
              className={cn(
                'mt-1 font-mono text-sm tabular-nums',
                calc.gainPct > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : calc.gainPct < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-muted-foreground'
              )}
            >
              {formatPercent(calc.gainPct, { signed: true })} estimated listing return
            </div>

            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-border/70 pt-5 sm:grid-cols-3 font-mono tabular-nums">
              <div>
                <div className="font-sans text-xs text-muted-foreground">Total Investment</div>
                <div className="mt-1 text-lg font-semibold text-foreground">
                  {formatInr(calc.totalInvestment)}
                </div>
              </div>
              <div>
                <div className="font-sans text-xs text-muted-foreground">Total Shares</div>
                <div className="mt-1 text-lg font-semibold text-foreground">
                  {calc.totalShares.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <div className="font-sans text-xs text-muted-foreground">Est. Listing Price</div>
                <div className="mt-1 text-lg font-semibold text-foreground">
                  {formatInr(calc.estListingPrice)}
                </div>
              </div>
            </div>
          </Card>

          {/* Stress-Test Scenario Cards */}
          <div>
            <h2 className="mb-3 text-sm font-semibold text-foreground">
              Stress-Test Scenarios
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <ScenarioCard scenario={calc.bear} accent="amber" />
              <ScenarioCard scenario={calc.base} accent="neutral" highlighted />
              <ScenarioCard scenario={calc.bull} accent="emerald" />
              <Card className="p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground">Breakeven Price</span>
                  <span className="text-muted-foreground">0% gain/loss</span>
                </div>
                <div className="mt-3 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {formatInr(calc.safeBand)}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Minimum listing price required to recover principal (before brokerage/taxes).
                </p>
              </Card>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-muted-foreground">
            Note: Illustrative calculation assumes full allotment of all applied lots. Actual retail allotment in oversubscribed issues is generally limited to 1 lot per PAN via lottery.
          </p>
        </div>
      </div>
    </div>
  );
}

function ScenarioCard({
  scenario,
  accent,
  highlighted,
}: {
  scenario: { label: string; sublabel: string; gmp: number; price: number; profit: number; pct: number };
  accent: 'amber' | 'neutral' | 'emerald';
  highlighted?: boolean;
}) {
  return (
    <Card
      className={cn(
        'p-4',
        highlighted && 'border-foreground/25 bg-secondary/20'
      )}
    >
      <div className="flex items-center justify-between text-xs">
        <span
          className={cn(
            'font-semibold',
            accent === 'emerald'
              ? 'text-emerald-600 dark:text-emerald-400'
              : accent === 'amber'
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-foreground'
          )}
        >
          {scenario.label}
        </span>
        <span className="text-muted-foreground">{scenario.sublabel}</span>
      </div>
      <div
        className={cn(
          'mt-3 font-mono text-2xl font-semibold tabular-nums',
          scenario.profit > 0
            ? 'text-emerald-600 dark:text-emerald-400'
            : scenario.profit < 0
            ? 'text-rose-600 dark:text-rose-400'
            : 'text-foreground'
        )}
      >
        {formatInr(scenario.profit, { signed: true })}
      </div>
      <div className="mt-1 flex items-center justify-between font-mono text-xs tabular-nums text-muted-foreground">
        <span>List @ {formatInr(scenario.price, { decimals: 1 })}</span>
        <span>{formatPercent(scenario.pct, { signed: true })}</span>
      </div>
    </Card>
  );
}
