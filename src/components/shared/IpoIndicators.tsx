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
    Open: 'text-emerald-600 dark:text-emerald-400',
    Upcoming: 'text-amber-600 dark:text-amber-400',
    Closed: 'text-muted-foreground',
    Listed: 'text-sky-600 dark:text-sky-400',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap text-xs font-medium leading-4',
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
          ? 'text-amber-600/90 dark:text-amber-400/90'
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
  const styles: Record<ConfidenceLevel, string> = {
    High: 'text-emerald-600 dark:text-emerald-400',
    Medium: 'text-amber-600 dark:text-amber-400',
    Low: 'text-rose-600 dark:text-rose-400',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap text-xs font-medium',
        styles[level],
        className
      )}
    >
      {level}
    </span>
  );
}

