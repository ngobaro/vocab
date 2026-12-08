
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CardMode, Deck, Mode } from '../lib/types';
import { Modal } from './ui';

export const CARD_MODES: CardMode[] = ['choose', 'listen', 'type'];

export const MODE_INFO: Record<Mode, { icon: string; title: string; desc: string }> = {
  mixed: {
    icon: '🔀',
    title: 'Chọn tất cả',
    desc: 'Lần lượt chọn thẻ → nghe → gõ',
  },
  choose: {
    icon: '🃏',
    title: 'Việt → chọn thẻ Anh',
    desc: 'Xem nghĩa tiếng Việt, chọn từ tiếng Anh đúng',
  },
  listen: {
    icon: '🎧',
    title: 'Nghe → gõ Anh',
    desc: 'Nghe phát âm rồi gõ lại bằng tiếng Anh',
  },
  type: {
    icon: '⌨️',
    title: 'Việt → gõ Anh',
    desc: 'Xem nghĩa tiếng Việt, gõ từ tiếng Anh (khó nhất)',
  },
};

export function ModePicker({
  decks,
  selectable = false,
  onClose,
}: {
  decks: Deck[];
  selectable?: boolean;
  onClose: () => void;
}) {
  const nav = useNavigate();

  const usable = decks.filter((d) => d.wordCount > 0);

  const [picked, setPicked] = useState<Set<string>>(
    () => new Set(usable.map((d) => d.id)),
  );

  const [modes, setModes] = useState<Set<CardMode>>(() => {
    const def = decks.length === 1 ? decks[0].defaultMode : 'mixed';

    return new Set(
      def && def !== 'mixed' ? [def as CardMode] : CARD_MODES,
    );
  });

  const chosen = usable.filter((d) => picked.has(d.id));

  const allChecked = usable.length > 0 && chosen.length === usable.length;

  const allModes = CARD_MODES.every((m) => modes.has(m));

  const due = chosen.reduce((n, d) => n + d.dueCount, 0);
  const planned = chosen.reduce((n, d) => n + d.today.planned, 0);
  const answered = chosen.reduce((n, d) => n + d.today.answered, 0);

  const toggle = (id: string) => {
    setPicked((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    setPicked(
      allChecked ? new Set() : new Set(usable.map((d) => d.id)),
    );
  };

  const toggleMode = (mode: CardMode) => {
    setModes((prev) => {
      const next = new Set(prev);

      if (next.has(mode)) {
        next.delete(mode);
      } else {
        next.add(mode);
      }

      return next;
    });
  };

  const toggleAllModes = () => {
    setModes(
      allModes ? new Set() : new Set(CARD_MODES),
    );
  };

  const start = () => {
    const ids =
      allChecked && usable.length > 1
        ? 'all'
        : chosen.map((d) => d.id).join(',');

    const selectedModes = CARD_MODES.filter((m) => modes.has(m));

    nav(
      `/study?decks=${encodeURIComponent(ids)}&modes=${selectedModes.join(',')}`,
    );
  };

  return (
    <Modal
      title={selectable ? 'Khảo bài' : `Khảo: ${decks[0]?.name}`}
      onClose={onClose}
    >
      {selectable && (
        <div className="stack">
          <label className="option">
            <input
              type="checkbox"
              checked={allChecked}
              onChange={toggleAll}
            />
            <span>
              <b>Tất cả kho</b>{' '}
              <small className="muted">({usable.length})</small>
            </span>
          </label>

          {decks.map((d) => (
            <label
              key={d.id}
              className={`option ${d.wordCount === 0 ? 'dim' : ''}`}
            >
              <input
                type="checkbox"
                disabled={d.wordCount === 0}
                checked={picked.has(d.id)}
                onChange={() => toggle(d.id)}
              />

              <span>
                {d.name}{' '}
                <small className="muted">
                  · {d.wordCount === 0
                    ? 'kho trống'
                    : `${d.wordCount} từ · đến hạn ${d.dueCount}`}
                </small>
              </span>
            </label>
          ))}
        </div>
      )}

      <p className="muted">
        Hôm nay:{' '}
        {planned > 0
          ? Math.min(100, Math.round((answered / planned) * 100))
          : 0}
        % ({answered}/{planned}) · Đến hạn: {due} từ
      </p>

      <div className="stack">
        <label className={`option ${allModes ? 'selected' : ''}`}>
          <input
            type="checkbox"
            checked={allModes}
            onChange={toggleAllModes}
          />

          <span className="opt-icon">☑️</span>

          <span>
            <b>Chọn tất cả</b>
            <br />
            <small className="muted">
              Chọn cả 3 chế độ khảo
            </small>
          </span>
        </label>

        {CARD_MODES.map((mode) => (
          <label
            key={mode}
            className={`option ${modes.has(mode) ? 'selected' : ''}`}
          >
            <input
              type="checkbox"
              checked={modes.has(mode)}
              onChange={() => toggleMode(mode)}
            />

            <span className="opt-icon">
              {MODE_INFO[mode].icon}
            </span>

            <span>
              <b>{MODE_INFO[mode].title}</b>
              <br />
              <small className="muted">
                {MODE_INFO[mode].desc}
              </small>
            </span>
          </label>
        ))}
      </div>

      {modes.size > 0 && (
        <p className="muted small-text">
          Đã chọn {modes.size}/3 chế độ.
          Mỗi từ sẽ được hỏi lần lượt qua các kiểu đã chọn.
        </p>
      )}

      <button
        className="btn primary block"
        disabled={chosen.length === 0 || modes.size === 0}
        onClick={start}
      >
        {chosen.length === 0
          ? 'Hãy chọn ít nhất 1 kho'
          : modes.size === 0
            ? 'Hãy chọn ít nhất 1 kiểu'
            : `Bắt đầu khảo${chosen.length > 1 ? ` (${chosen.length} kho)` : ''}`}
      </button>
    </Modal>
  );
}
