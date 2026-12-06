import { useState } from 'react';
import { Heatmap } from '../components/Heatmap';
import { ErrorBox, Spinner } from '../components/ui';
import { get } from '../lib/api';
import { useAsync } from '../lib/hooks';
import type { Deck, DeckStats, Overview } from '../lib/types';

const pct = (r: number | null) => (r === null ? '–' : `${Math.round(r * 100)}%`);

export default function StatsPage() {
  const overview = useAsync(() => get<Overview>('/stats/overview'), []);
  const decks = useAsync(() => get<Deck[]>('/decks'), []);
  const heat = useAsync(() => get<{ day: string; answers: number }[]>('/stats/heatmap'), []);
  const [deckId, setDeckId] = useState('');
  const selected = deckId || decks.data?.[0]?.id || '';
  const stats = useAsync(() => (selected ? get<DeckStats>(`/stats/decks/${selected}`) : Promise.resolve(null)), [selected]);

  if (overview.loading && !overview.data) return <Spinner />;
  const s = overview.data;

  return (
    <>
      <h2>Thống kê</h2>
      <ErrorBox message={overview.error || heat.error || decks.error} />
      <div className="grid">
        <div className="card"><div className="muted">Chuỗi hiện tại</div><div className="big">🔥 {s?.streak.current ?? 0} ngày</div></div>
        <div className="card"><div className="muted">Kỷ lục</div><div className="big">🏆 {s?.streak.longest ?? 0} ngày</div></div>
        <div className="card"><div className="muted">Câu đã trả lời hôm nay</div><div className="big">✍️ {s?.todayAnswers ?? 0}</div></div>
      </div>

      <div className="card">
        <h3>Lịch học 16 tuần gần nhất</h3>
        {heat.data ? <Heatmap data={heat.data} /> : <Spinner />}
      </div>

      {decks.data && decks.data.length > 0 && (
        <div className="card">
          <div className="row between wrap">
            <h3>Chi tiết kho</h3>
            <select value={selected} onChange={(e) => setDeckId(e.target.value)}>
              {decks.data.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <ErrorBox message={stats.error} />
          {stats.data && (
            <>
              <div className="grid">
                <div><div className="muted">Chưa thuộc (từ mới)</div><div className="big">{stats.data.levels.new}</div></div>
                <div><div className="muted">Đang học</div><div className="big">{stats.data.levels.learning}</div></div>
                <div><div className="muted">Đã thuộc</div><div className="big">{stats.data.levels.mastered}</div></div>
              </div>
              <p>
                Tỉ lệ trả lời đúng: <b>{pct(stats.data.retention.last7.rate)}</b> (7 ngày, {stats.data.retention.last7.total} câu) ·{' '}
                <b>{pct(stats.data.retention.last30.rate)}</b> (30 ngày, {stats.data.retention.last30.total} câu)
              </p>
              <h4>Từ hay sai nhất</h4>
              {stats.data.weakWords.length === 0 ? <p className="muted">Chưa có từ nào sai 🎉</p> : (
                <div className="table">
                  {stats.data.weakWords.map((w) => (
                    <div key={w.wordId} className="trow">
                      <div className="grow"><b>{w.term}</b> <span className="muted">— {w.meaning}</span></div>
                      <span className="tag bad">sai {w.wrongCount}</span>
                      <span className="tag ok">đúng {w.correctCount}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}
