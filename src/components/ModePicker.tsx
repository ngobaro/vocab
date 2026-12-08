import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Deck, Mode } from '../lib/types';
import { Modal } from './ui';

export const MODE_INFO: Record<Mode, { icon: string; title: string; desc: string }> = {
  mixed: { icon: '🔀', title: 'Trộn', desc: 'Tự chọn dạng phù hợp theo mức nhớ của từng từ (khuyến nghị)' },
  choose: { icon: '🃏', title: 'Việt → chọn thẻ Anh', desc: 'Xem nghĩa tiếng Việt, chọn từ tiếng Anh đúng' },
  listen: { icon: '🎧', title: 'Nghe → gõ Anh', desc: 'Nghe phát âm rồi gõ lại bằng tiếng Anh' },
  type: { icon: '⌨️', title: 'Việt → gõ Anh', desc: 'Xem nghĩa tiếng Việt, gõ từ tiếng Anh (khó nhất)' },
};

/** selectable = cho tick chọn nhiều kho / chọn tất cả (dùng ở trang chủ). Không có thì khảo đúng 1 kho. */
export function ModePicker({ decks, selectable = false, onClose }: { decks: Deck[]; selectable?: boolean; onClose: () => void }) {
  const nav = useNavigate();
  const usable = decks.filter((d) => d.wordCount > 0); // kho trống không khảo được
  const [picked, setPicked] = useState<Set<string>>(() => new Set(usable.map((d) => d.id)));
  const [mode, setMode] = useState<Mode>(decks.length === 1 ? decks[0].defaultMode ?? 'mixed' : 'mixed');

  const chosen = usable.filter((d) => picked.has(d.id));
  const allChecked = usable.length > 0 && chosen.length === usable.length;
  const due = chosen.reduce((n, d) => n + d.dueCount, 0);
  const planned = chosen.reduce((n, d) => n + d.today.planned, 0);
  const answered = chosen.reduce((n, d) => n + d.today.answered, 0);

  const toggle = (id: string) => setPicked((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleAll = () => setPicked(allChecked ? new Set() : new Set(usable.map((d) => d.id)));

  const start = () => {
    const ids = allChecked && usable.length > 1 ? 'all' : chosen.map((d) => d.id).join(',');
    nav(`/study?decks=${ids}&mode=${mode}`);
  };

  return (
    <Modal title={selectable ? 'Khảo bài' : `Khảo: ${decks[0]?.name}`} onClose={onClose}>
      {selectable && (
        <div className="stack">
          <label className="option">
            <input type="checkbox" checked={allChecked} onChange={toggleAll} />
            <span><b>Tất cả kho</b> <small className="muted">({usable.length})</small></span>
          </label>
          {decks.map((d) => (
            <label key={d.id} className={`option ${d.wordCount === 0 ? 'dim' : ''}`}>
              <input type="checkbox" disabled={d.wordCount === 0} checked={picked.has(d.id)} onChange={() => toggle(d.id)} />
              <span>
                {d.name} <small className="muted">· {d.wordCount === 0 ? 'kho trống' : `${d.wordCount} từ · đến hạn ${d.dueCount}`}</small>
              </span>
            </label>
          ))}
        </div>
      )}
      <p className="muted">
        Hôm nay: {planned > 0 ? Math.min(100, Math.round((answered / planned) * 100)) : 0}% ({answered}/{planned}) · Đến hạn: {due} từ
      </p>
      <div className="stack">
        {(Object.keys(MODE_INFO) as Mode[]).map((m) => (
          <label key={m} className={`option ${mode === m ? 'selected' : ''}`}>
            <input type="radio" name="mode" checked={mode === m} onChange={() => setMode(m)} />
            <span className="opt-icon">{MODE_INFO[m].icon}</span>
            <span><b>{MODE_INFO[m].title}</b><br /><small className="muted">{MODE_INFO[m].desc}</small></span>
          </label>
        ))}
      </div>
      <button className="btn primary block" disabled={chosen.length === 0} onClick={start}>
        {chosen.length === 0 ? 'Hãy chọn ít nhất 1 kho' : `Bắt đầu khảo${chosen.length > 1 ? ` (${chosen.length} kho)` : ''}`}
      </button>
    </Modal>
  );
}
