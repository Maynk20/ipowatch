import { cn } from '@/src/lib/utils';
import type { ConfidenceLevel, IpoSegment, IpoStatus } from '@/src/types/ipo';

export function CompanyMonogram({
  monogram,
  accentHue,
  size = 'md',
}: {
  monogram: string;
  accentHue: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const sizes = {
    sm: 'h-8 w-8 text-[11px] rounded-lg',
    md: 'h-10 w-10 text-xs rounded-lg',
    lg: 'h-12 w-12 text-sm rounded-xl',
  };

  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center font-semibold tracking-tight text-white/95',
        sizes[size]
      )}
      style={{ backgroundColor: accentHue }}
      aria-hidden="true"
    >
      {monogram}
    </div>
  );
}

export function StatusBadge({ status, className }: { status: IpoStatus; className?: string }) {
  const styles: Record<IpoStatus, string> = {
    Open: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    Upcoming: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20',
    Closed: 'text-slate-600 dark:text-slate-300 bg-slate-500/10 border-slate-500/20',
    Listed: 'text-sky-600 dark:text-sky-400 bg-sky-500/10 border-sky-500/20',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-medium leading-4',
        styles[status],
        className
      )}
    >
      {status}
    </span>
  );
}

export function SegmentText({ segment, className }: { segment: IpoSegment; className?: string }) {
  const isSme = segment === 'BSE SME' || segment === 'NSE Emerge';
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap text-[11px] font-medium',
        isSme
          ? 'text-amber-600 dark:text-amber-400'
          : 'text-muted-foreground',
        className
      )}
    >
      {segment}
    </span>
  );
}

export function ConfidenceIndicator({
  level,
  className,
}: {
  level: ConfidenceLevel;
  className?: string;
}) {
  const config: Record<ConfidenceLevel, { dot: string; text: string }> = {
    High: {
      dot: 'bg-emerald-500',
      text: 'text-emerald-600 dark:text-emerald-400',
    },
    Medium: {
      dot: 'bg-amber-500',
      text: 'text-amber-600 dark:text-amber-400',
    },
    Low: {
      dot: 'bg-rose-500',
      text: 'text-rose-600 dark:text-rose-400',
    },
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium',
        config[level].text,
        className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', config[level].dot)} aria-hidden="true" />
      {level}
    </span>
  );
}
