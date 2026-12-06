import { useMemo } from 'react';
import { addDays, todayVN, weekdayMon0 } from '../lib/date';

const WEEKS = 16;

export function Heatmap({ data }: { data: { day: string; answers: number }[] }) {
  const cols = useMemo(() => {
    const map = new Map(data.map((d) => [d.day, d.answers]));
    const today = todayVN();
    const lastMonday = addDays(today, -weekdayMon0(today));
    const start = addDays(lastMonday, -(WEEKS - 1) * 7);
    return Array.from({ length: WEEKS }, (_, w) =>
      Array.from({ length: 7 }, (_, d) => {
        const day = addDays(start, w * 7 + d);
        return { day, n: day > today ? -1 : map.get(day) ?? 0 };
      }),
    );
  }, [data]);

  const level = (n: number) => (n < 0 ? 'future' : n === 0 ? 'l0' : n < 10 ? 'l1' : n < 30 ? 'l2' : 'l3');

  return (
    <div className="heatmap" aria-label="Lịch học">
      {cols.map((col, i) => (
        <div key={i} className="heat-col">
          {col.map((c) => (
            <div key={c.day} className={`heat-cell ${level(c.n)}`} title={c.n >= 0 ? `${c.day}: ${c.n} câu` : ''} />
          ))}
        </div>
      ))}
    </div>
  );
}
