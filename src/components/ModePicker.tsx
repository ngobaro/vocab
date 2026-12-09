import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CARD_MODES, MODE_INFO } from '../lib/modes';
import { sumProgress } from '../lib/progress';
import type { CardMode, Deck } from '../lib/types';
import { Modal } from './ui';

export { CARD_MODES, MODE_INFO };

/**
 * Hộp thoại chọn trước khi khảo.
 * - selectable: cho tick chọn nhiều kho / "Tất cả kho" (dùng ở trang chủ); không có thì khảo đúng 1 kho.
 * - restart: mở sẵn tùy chọn "Học lại" (bắt đầu lượt mới).
 */
export function ModePicker({ decks, selectable = false, restart: restartProp = false, onClose }: { decks: Deck[]; selectable?: boolean; restart?: boolean; onClose: () => void }) {
  const nav = useNavigate();
  const usable = decks.filter((d) => d.wordCount > 0); // kho trống không khảo được
  const [picked, setPicked] = useState<Set<string>>(() => new Set(usable.map((d) => d.id)));
  const [restart, setRestart] = useState(restartProp);
  const [modes, setModes] = useState<Set<CardMode>>(() => {
    const def = decks.length === 1 ? decks[0].defaultMode : 'mixed';
    return new Set(def && def !== 'mixed' ? [def as CardMode] : CARD_MODES);
  });

  const chosen = usable.filter((d) => picked.has(d.id));
  const allChecked = usable.length > 0 && chosen.length === usable.length;
  const due = chosen.reduce((n, d) => n + d.dueCount, 0);
  const agg = sumProgress(chosen.map((d) => d.today));

  const toggle = (id: string) => setPicked((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleAll = () => setPicked(allChecked ? new Set() : new Set(usable.map((d) => d.id)));
  const toggleMode = (m: CardMode) => setModes((s) => { const n = new Set(s); n.has(m) ? n.delete(m) : n.add(m); return n; });
  const allModes = modes.size === CARD_MODES.length;

  const start = () => {
    const ids = allChecked && usable.length > 1 ? 'all' : chosen.map((d) => d.id).join(',');
    nav(`/study?decks=${ids}&modes=${CARD_MODES.filter((m) => modes.has(m)).join(',')}${restart ? '&restart=1' : ''}`);
  };

  // số đã xong của từng kiểu (chỉ hiện khi không học lại, vì học lại tính từ 0)
  const count = (m: CardMode) => (!restart && agg.modes[m].total > 0 ? <span className="chip">{agg.modes[m].done}/{agg.modes[m].total}</span> : null);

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
                {d.name} <small className="muted">· {d.wordCount === 0 ? 'kho trống' : `${d.wordCount} từ · đến hạn ${d.dueCount} · hôm nay ${d.today.percent}%`}</small>
              </span>
            </label>
          ))}
        </div>
      )}
      <p className="muted">
        {restart
          ? 'Học lại: bắt đầu lượt mới, tiến độ từng kiểu tính lại từ 0.'
          : <>Hôm nay: <b>{agg.percent}%</b> ({agg.tasksDone}/{agg.tasksTotal} nhiệm vụ = từ × 3 kiểu) · Đến hạn: {due} từ</>}
      </p>

      <div className="stack">
        <label className={`option ${allModes ? 'selected' : ''}`}>
          <input type="checkbox" checked={allModes} onChange={() => setModes(new Set(allModes ? [] : CARD_MODES))} />
          <span className="opt-icon">{MODE_INFO.mixed.icon}</span>
          <span><b>{MODE_INFO.mixed.title}</b><br /><small className="muted">{MODE_INFO.mixed.desc}</small></span>
        </label>
        {CARD_MODES.map((m) => (
          <label key={m} className={`option ${modes.has(m) ? 'selected' : ''}`}>
            <input type="checkbox" checked={modes.has(m)} onChange={() => toggleMode(m)} />
            <span className="opt-icon">{MODE_INFO[m].icon}</span>
            <span className="grow"><b>{MODE_INFO[m].title}</b><br /><small className="muted">{MODE_INFO[m].desc}</small></span>
            {count(m)}
          </label>
        ))}
      </div>
      {modes.size > 1 && <p className="muted small-text">Các từ và các kiểu được xáo trộn; mỗi từ phải làm đúng đủ {modes.size} kiểu đã chọn mới tính là xong.</p>}

      <label className={`option ${restart ? 'selected' : ''}`} style={{ marginTop: 10 }}>
        <input type="checkbox" checked={restart} onChange={() => setRestart(!restart)} />
        <span className="opt-icon">🔁</span>
        <span><b>Học lại (bắt đầu lượt mới)</b><br /><small className="muted">Không ảnh hưởng lịch ôn dài hạn của từ</small></span>
      </label>

      <button className="btn primary block" disabled={chosen.length === 0 || modes.size === 0} onClick={start}>
        {chosen.length === 0 ? 'Hãy chọn ít nhất 1 kho' : modes.size === 0 ? 'Hãy chọn ít nhất 1 kiểu' : `${restart ? 'Bắt đầu học lại' : 'Bắt đầu khảo'}${chosen.length > 1 ? ` (${chosen.length} kho)` : ''}`}
      </button>
    </Modal>
  );
}
