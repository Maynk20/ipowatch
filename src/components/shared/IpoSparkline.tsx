import { Line, LineChart, ReferenceLine, ResponsiveContainer } from 'recharts';
import type { GmpHistoryPoint } from '@/src/types/ipo';

export function IpoSparkline({
  data,
  tone,
}: {
  data: GmpHistoryPoint[];
  tone: 'positive' | 'negative' | 'neutral';
}) {
  if (!data || data.length < 2) {
    return (
      <div className="flex h-6 w-16 items-center justify-center text-[10px] text-muted-foreground">
        —
      </div>
    );
  }

  const stroke =
    tone === 'positive'
      ? '#10B981'
      : tone === 'negative'
      ? '#F43F5E'
      : '#64748B';

  const hasNegative = data.some((d) => d.gmp < 0);
  const hasPositive = data.some((d) => d.gmp > 0);

  return (
    <div className="h-6 w-16 shrink-0" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 2, right: 2, left: 2, bottom: 2 }}>
          {hasNegative && hasPositive && (
            <ReferenceLine y={0} stroke="rgba(148,160,178,0.35)" strokeDasharray="2 2" />
          )}
          <Line
            type="monotone"
            dataKey="gmp"
            stroke={stroke}
            strokeWidth={1.6}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
