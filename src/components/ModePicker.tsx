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

export function ModePicker({ deck, onClose }: { deck: Deck; onClose: () => void }) {
  const nav = useNavigate();
  const [mode, setMode] = useState<Mode>(deck.defaultMode ?? 'mixed');
  return (
    <Modal title={`Khảo: ${deck.name}`} onClose={onClose}>
      <p className="muted">
        Hôm nay: {deck.today.percent}% ({deck.today.answered}/{deck.today.planned}) · Đến hạn: {deck.dueCount} từ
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
      <button className="btn primary block" onClick={() => nav(`/study/${deck.id}?mode=${mode}`)}>Bắt đầu khảo</button>
    </Modal>
  );
}
