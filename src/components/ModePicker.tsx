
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

  const [modes, setModes] = useState<Mode[]>([deck.defaultMode ?? 'mixed']);

  const toggleMode = (m: Mode) => {
    setModes((prev) =>
      prev.includes(m)
        ? prev.filter((item) => item !== m)
        : [...prev, m]
    );
  };

  const allModes: Mode[] = ['mixed', 'choose', 'listen', 'type'];

  const toggleAll = () => {
    setModes((prev) =>
      prev.length === allModes.length ? [] : [...allModes]
    );
  };

  return (
    <Modal title={`Khảo: ${deck.name}`} onClose={onClose}>
      <p className="muted">
        Hôm nay: {deck.today.percent}% ({deck.today.answered}/{deck.today.planned})
        · Đến hạn: {deck.dueCount} từ
      </p>

      <div className="stack">
        <label className="option">
          <input
            type="checkbox"
            checked={modes.length === allModes.length}
            onChange={toggleAll}
          />
          <b>Chọn tất cả chế độ</b>
        </label>

        {allModes.map((m) => (
          <label key={m} className={`option ${modes.includes(m) ? 'selected' : ''}`}>
            <input
              type="checkbox"
              checked={modes.includes(m)}
              onChange={() => toggleMode(m)}
            />
            <span className="opt-icon">{MODE_INFO[m].icon}</span>
            <span>
              <b>{MODE_INFO[m].title}</b>
              <br />
              <small className="muted">{MODE_INFO[m].desc}</small>
            </span>
          </label>
        ))}
      </div>

      <button
        className="btn primary block"
        disabled={modes.length === 0}
        onClick={() =>
          nav(`/study/${deck.id}?modes=${modes.join(',')}`)
        }
      >
        Bắt đầu khảo
      </button>
    </Modal>
  );
}
