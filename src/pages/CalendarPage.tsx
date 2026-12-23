import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '@/src/components/ui/card';
import { CompanyMonogram, SegmentText } from '@/src/components/shared/IpoIndicators';
import { APP_CONFIG } from '@/src/config/appConfig';
import { useAppState } from '@/src/contexts/AppStateContext';
import { getIpos } from '@/src/services/ipoService';
import { cn, formatFullDate, isSmeSegment } from '@/src/lib/utils';
import type { IpoRecord } from '@/src/types/ipo';

type EventType = 'Open' | 'Close' | 'Allotment' | 'Refund' | 'Demat Credit' | 'Listing';

interface CalendarEvent {
  id: string;
  date: string;
  type: EventType;
  ipo: IpoRecord;
}

const EVENT_STYLES: Record<EventType, string> = {
  Open: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  Close: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20',
  Allotment: 'text-sky-600 dark:text-sky-400 bg-sky-500/10 border-sky-500/20',
  Refund: 'text-slate-600 dark:text-slate-300 bg-slate-500/10 border-slate-500/20',
  'Demat Credit': 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
  Listing: 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 border-emerald-500/30',
};

function getWeekGroupLabel(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00`);
  const monthYear = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(date);
  const day = date.getDate();
  const weekNum = Math.ceil(day / 7);
  return `${monthYear} · Week ${weekNum}`;
}

export function CalendarPage() {
  const { feedVersion, feedMeta } = useAppState();
  const [ipos, setIpos] = useState<IpoRecord[]>([]);
  const [segment, setSegment] = useState<'All' | 'Mainboard' | 'SME'>('All');
  const [eventFilter, setEventFilter] = useState<'All' | EventType>('All');

  useEffect(() => {
    void getIpos().then(setIpos);
  }, [feedVersion]);

  const groupedEvents = useMemo(() => {
    const events: CalendarEvent[] = [];
    for (const ipo of ipos) {
      if (segment === 'Mainboard' && ipo.segment !== 'Mainboard') continue;
      if (segment === 'SME' && !isSmeSegment(ipo.segment)) continue;

      const entries: Array<[EventType, string]> = [
        ['Open', ipo.milestones.openDate],
        ['Close', ipo.milestones.closeDate],
        ['Allotment', ipo.milestones.allotmentDate],
        ['Refund', ipo.milestones.refundDate],
        ['Demat Credit', ipo.milestones.dematCreditDate],
        ['Listing', ipo.milestones.listingDate],
      ];

      for (const [type, date] of entries) {
        if (eventFilter !== 'All' && type !== eventFilter) continue;
        events.push({ id: `${ipo.slug}-${type}`, date, type, ipo });
      }
    }

    events.sort((a, b) => a.date.localeCompare(b.date) || a.type.localeCompare(b.type));

    const map = new Map<string, CalendarEvent[]>();
    for (const ev of events) {
      const key = getWeekGroupLabel(ev.date);
      const list = map.get(key) ?? [];
      list.push(ev);
      map.set(key, list);
    }

    return Array.from(map.entries());
  }, [ipos, segment, eventFilter]);

  const EVENT_TYPES: Array<'All' | EventType> = [
    'All',
    'Open',
    'Close',
    'Allotment',
    'Refund',
    'Demat Credit',
    'Listing',
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground text-balance">
            IPO Calendar
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Chronological schedule of openings, closings, allotments, refunds, demat credits, and listings.
          </p>
        </div>

        {/* Segment filter */}
        <div className="flex w-fit items-center gap-1 rounded-lg border border-border bg-card p-1">
          {(['All', 'Mainboard', 'SME'] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setSegment(opt)}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                segment === opt
                  ? 'bg-secondary text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      {/* Milestone filter chips */}
      <div className="subtle-scroll flex items-center gap-2 overflow-x-auto pb-1">
        {EVENT_TYPES.map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => setEventFilter(type)}
            className={cn(
              'whitespace-nowrap shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
              eventFilter === type
                ? 'border-foreground/30 bg-secondary text-foreground'
                : 'border-border bg-card text-muted-foreground hover:text-foreground'
            )}
          >
            {type}
          </button>
        ))}
      </div>

      {/* Grouped Timeline Schedule */}
      <div className="space-y-6">
        {groupedEvents.map(([groupLabel, items]) => (
          <section key={groupLabel} className="space-y-2.5">
            <h2 className="text-xs font-semibold tracking-wide text-muted-foreground">
              {groupLabel}
            </h2>
            <Card className="overflow-hidden divide-y divide-border/70">
              {items.map((ev) => {
                const todayIso = feedMeta.todayIstIso || APP_CONFIG.referenceTodayIso;
                const isToday = ev.date === todayIso;
                const isPast = ev.date < todayIso;
                return (
                  <Link
                    key={ev.id}
                    to={`/ipo/${ev.ipo.slug}`}
                    className={cn(
                      'flex flex-col gap-2.5 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 transition-colors hover:bg-surface-hover/60',
                      isPast && 'opacity-70'
                    )}
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-24 shrink-0 font-mono text-xs tabular-nums">
                        <div className={cn('font-medium', isToday ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground')}>
                          {formatFullDate(ev.date).replace(' 2026', '').replace(' 2027', '')}
                        </div>
                        {isToday && (
                          <div className="font-sans text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                            Today
                          </div>
                        )}
                      </div>
                      <CompanyMonogram monogram={ev.ipo.monogram} accentHue={ev.ipo.accentHue} size="sm" />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-foreground">
                          {ev.ipo.name}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <span>{ev.ipo.sector}</span>
                          <span>·</span>
                          <SegmentText segment={ev.ipo.segment} />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 sm:justify-end pl-28 sm:pl-0">
                      <span
                        className={cn(
                          'inline-flex items-center whitespace-nowrap rounded-md border px-2.5 py-0.5 text-[11px] font-medium',
                          EVENT_STYLES[ev.type]
                        )}
                      >
                        {ev.type}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </Card>
          </section>
        ))}
      </div>
    </div>
  );
}
