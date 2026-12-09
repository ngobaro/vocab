import { CARD_MODES, MODE_INFO } from '../lib/modes';
import type { Progress } from '../lib/types';

/** Ba "chip" tiến độ theo từng kiểu: 🃏 3/5 🎧 2/5 ⌨️ 0/5 (kiểu không khả dụng thì ẩn). */
export function ModeProgress({ progress }: { progress: Progress }) {
  return (
    <div className="chips">
      {CARD_MODES.filter((m) => progress.modes[m].total > 0).map((m) => {
        const c = progress.modes[m];
        const full = c.done >= c.total;
        return (
          <span key={m} className={`chip ${full ? 'full' : ''}`} title={MODE_INFO[m].title}>
            {MODE_INFO[m].icon} {c.done}/{c.total}{full ? ' ✓' : ''}
          </span>
        );
      })}
    </div>
  );
}
