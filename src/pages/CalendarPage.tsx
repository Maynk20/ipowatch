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
  Open: 'text-emerald-600 dark:text-emerald-400',
  Close: 'text-amber-600 dark:text-amber-400',
  Allotment: 'text-sky-600 dark:text-sky-400',
  Refund: 'text-muted-foreground',
  'Demat Credit': 'text-indigo-600 dark:text-indigo-400',
  Listing: 'text-emerald-700 dark:text-emerald-300',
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
          <h1 className="text-xl font-semibold tracking-tight text-foreground text-balance sm:text-2xl">
            IPO Calendar
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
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

      {/* Milestone filter strip */}
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
        {EVENT_TYPES.map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => setEventFilter(type)}
            className={cn(
              'min-h-[36px] whitespace-nowrap shrink-0 rounded-lg border px-3 text-xs font-medium transition-colors cursor-pointer',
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
      {groupedEvents.length === 0 ? (
        <Card className="px-6 py-14 text-center text-sm text-muted-foreground">
          No scheduled events match this filter.
        </Card>
      ) : (
        <div className="space-y-5 sm:space-y-6">
          {groupedEvents.map(([groupLabel, items]) => (
            <section key={groupLabel} className="space-y-2">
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
                        'flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5 sm:py-4 transition-colors hover:bg-surface-hover/60 active:bg-surface-hover',
                        isPast && 'opacity-70'
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                        <div className="w-[62px] shrink-0 font-mono text-[11px] tabular-nums sm:w-24 sm:text-xs">
                          <div className={cn('font-medium leading-tight', isToday ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground')}>
                            {formatFullDate(ev.date).replace(' 2026', '').replace(' 2027', '')}
                          </div>
                          {isToday && (
                            <div className="mt-0.5 font-sans text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                              Today
                            </div>
                          )}
                        </div>
                        <CompanyMonogram
                          monogram={ev.ipo.monogram}
                          accentHue={ev.ipo.accentHue}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-foreground">
                            {ev.ipo.name.replace(' Ltd', '')}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground sm:text-xs">
                            <SegmentText segment={ev.ipo.segment} />
                            <span className="hidden sm:inline" aria-hidden="true">·</span>
                            <span className="hidden truncate sm:inline">{ev.ipo.sector}</span>
                          </div>
                        </div>
                      </div>

                      <span
                        className={cn(
                          'shrink-0 whitespace-nowrap text-right text-xs font-semibold',
                          EVENT_STYLES[ev.type]
                        )}
                      >
                        {ev.type}
                      </span>
                    </Link>
                  );
                })}
              </Card>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
