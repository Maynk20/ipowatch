import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import * as Collapsible from '@radix-ui/react-collapsible';
import {
  ChevronDown,
  ExternalLink,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
import { CompanyMonogram, StatusBadge } from '@/src/components/shared/IpoIndicators';
import { REGISTRAR_LIST, REGISTRARS } from '@/src/config/appConfig';
import { useAppState } from '@/src/contexts/AppStateContext';
import { getIpos } from '@/src/services/ipoService';
import { cn, formatFullDate, formatShortDate } from '@/src/lib/utils';
import type { IpoRecord } from '@/src/types/ipo';

const GUIDE_STEPS = [
  {
    step: '01',
    title: 'Open the assigned registrar portal',
    detail:
      'Find your IPO below and click the direct link for its official registrar (e.g., KFinTech or MUFG Intime).',
  },
  {
    step: '02',
    title: 'Select the IPO name from the dropdown',
    detail:
      'Allotment results typically appear late on the Basis of Allotment date once exchanges finalize records.',
  },
  {
    step: '03',
    title: 'Choose PAN, Application Number, or DP / Client ID',
    detail:
      'Enter your details directly on the registrar website—IPO Desk never asks for or collects your PAN.',
  },
  {
    step: '04',
    title: 'Verify allotment & refund status',
    detail:
      'If allotted, shares credit to your demat account the day before listing. Otherwise, UPI mandates unblock automatically.',
  },
];

export function AllotmentPage() {
  const { feedVersion } = useAppState();
  const [ipos, setIpos] = useState<IpoRecord[]>([]);
  const [query, setQuery] = useState('');
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    void getIpos({ sortBy: 'latest-listing' }).then(setIpos);
  }, [feedVersion]);

  const relevantIpos = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ipos
      .filter((i) => i.status === 'Closed' || i.status === 'Listed' || i.status === 'Open')
      .filter((i) => {
        if (!q) return true;
        const reg = REGISTRARS[i.registrarId];
        return (
          i.name.toLowerCase().includes(q) ||
          i.symbol.toLowerCase().includes(q) ||
          reg.shortName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const order = (s: IpoRecord['status']) => (s === 'Closed' ? 0 : s === 'Listed' ? 1 : 2);
        return order(a.status) - order(b.status);
      });
  }, [ipos, query]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground text-balance sm:text-2xl">
          IPO Allotment Hub
        </h1>
        <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
          Check allotment status directly on official registrar portals. We never store or ask for your PAN or demat details.
        </p>
      </div>

      {/* Collapsible 4-Step Guide */}
      <Collapsible.Root open={guideOpen} onOpenChange={setGuideOpen}>
        <Card className="overflow-hidden">
          <Collapsible.Trigger className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-surface-hover/50 cursor-pointer">
            <div className="flex items-center gap-3">
              <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0" />
              <div>
                <div className="text-sm font-semibold text-foreground">
                  How to check allotment safely (4 steps)
                </div>
                <div className="text-xs text-muted-foreground">
                  Via PAN, Application Number, or DP / Client ID directly on registrar websites
                </div>
              </div>
            </div>
            <ChevronDown
              className={cn(
                'h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200',
                guideOpen && 'rotate-180'
              )}
            />
          </Collapsible.Trigger>
          <Collapsible.Content className="border-t border-border/70 px-5 py-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {GUIDE_STEPS.map((item) => (
                <div key={item.step} className="space-y-1.5">
                  <div className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    {item.step}
                  </div>
                  <div className="text-sm font-medium text-foreground">{item.title}</div>
                  <p className="text-xs leading-relaxed text-muted-foreground">{item.detail}</p>
                </div>
              ))}
            </div>
          </Collapsible.Content>
        </Card>
      </Collapsible.Root>

      {/* Searchable Closed / Allotment-Stage IPOs */}
      <section className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-semibold text-foreground">
            IPO-to-Registrar Directory
          </h2>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by IPO or registrar…"
              aria-label="Search IPOs by name or registrar"
              className="h-10 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-9 sm:text-xs"
            />
          </div>
        </div>

        <Card className="overflow-hidden">
          {relevantIpos.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No matching IPOs found.
            </div>
          ) : (
            <div className="divide-y divide-border/70">
              {relevantIpos.map((ipo) => {
                const reg = REGISTRARS[ipo.registrarId];
                return (
                  <div
                    key={ipo.slug}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 hover:bg-surface-hover/50 transition-colors"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <CompanyMonogram monogram={ipo.monogram} accentHue={ipo.accentHue} size="sm" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/ipo/${ipo.slug}`}
                            className="truncate text-sm font-semibold text-foreground hover:underline"
                          >
                            {ipo.name}
                          </Link>
                          <StatusBadge status={ipo.status} />
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground font-mono tabular-nums">
                          <span className="font-sans">Allotment: {formatFullDate(ipo.milestones.allotmentDate)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-sans">Lists: {formatShortDate(ipo.milestones.listingDate)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      <div className="text-left sm:text-right">
                        <div className="text-xs font-medium text-foreground">
                          {ipo.isIllustrative ? reg.shortName : 'Verify in RHP'}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {ipo.isIllustrative
                            ? reg.isOfficialVerified
                              ? 'Official portal'
                              : 'Editable config URL'
                            : 'Select registrar below'}
                        </div>
                      </div>
                      {ipo.isIllustrative ? (
                        <a
                          href={reg.portalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-secondary px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-hover sm:h-8 sm:px-3"
                        >
                          Check Status
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      ) : (
                        <Link
                          to={`/ipo/${ipo.slug}`}
                          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-secondary px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-hover sm:h-8 sm:px-3"
                        >
                          View Dates
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </section>

      {/* Direct Registrar Portal Cards */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">
          Direct Registrar Portals
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {REGISTRAR_LIST.map((reg) => (
            <Card key={reg.id} className="flex flex-col justify-between">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-sm">{reg.shortName}</CardTitle>
                  <span
                    className={cn(
                      'text-[11px] font-medium whitespace-nowrap',
                      reg.isOfficialVerified
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    )}
                  >
                    {reg.isOfficialVerified ? 'Verified' : 'Configurable'}
                  </span>
                </div>
                <CardDescription>{reg.name}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-muted-foreground">{reg.note}</p>
                <div className="text-[11px] text-muted-foreground">
                  Supports: {reg.supportedLookups.join(' · ')}
                </div>
                <a
                  href={reg.portalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-background text-xs font-medium text-foreground transition-colors hover:bg-surface-hover sm:h-9"
                >
                  Open Portal
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
