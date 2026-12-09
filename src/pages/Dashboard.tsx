import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { ModePicker } from '../components/ModePicker';
import { ModeProgress } from '../components/ModeProgress';
import { ErrorBox, Modal, ProgressBar, Spinner } from '../components/ui';
import { get, post } from '../lib/api';
import { useAsync } from '../lib/hooks';
import type { Deck, Overview } from '../lib/types';

export default function Dashboard() {
  const decks = useAsync(() => get<Deck[]>('/decks'), []);
  const overview = useAsync(() => get<Overview>('/stats/overview'), []);
  const [study, setStudy] = useState<{ deck: Deck; restart: boolean } | null>(null);
  const [studyMany, setStudyMany] = useState(false);
  const [creating, setCreating] = useState(false);
  const streak = overview.data?.streak;

  return (
    <>
      <section className="card streak-card">
        <div className="flame">{streak?.studiedToday ? '🔥' : '🕯️'}</div>
        <div>
          <div className="big">{streak?.current ?? 0} ngày liên tiếp</div>
          <div className="muted">
            {streak?.studiedToday ? 'Hôm nay bạn đã học rồi, tuyệt vời!' : 'Khảo bài hôm nay để giữ chuỗi vàng'} · Kỷ lục: {streak?.longest ?? 0}
          </div>
        </div>
      </section>

      <div className="row between">
        <h2>Kho học của bạn</h2>
        <div className="row">
          {(decks.data?.filter((d) => d.wordCount > 0).length ?? 0) > 1 && (
            <button className="btn primary" onClick={() => setStudyMany(true)}>▶ Khảo nhiều kho / tất cả</button>
          )}
          <button className="btn" onClick={() => setCreating(true)}>+ Tạo kho</button>
        </div>
      </div>

      <ErrorBox message={decks.error} onRetry={decks.reload} />
      {decks.loading && !decks.data && <Spinner />}
      {decks.data?.length === 0 && (
        <div className="card center">
          <p>Bạn chưa có kho nào. Hãy tạo kho đầu tiên rồi thêm từ vựng vào nhé!</p>
          <button className="btn primary" onClick={() => setCreating(true)}>+ Tạo kho</button>
        </div>
      )}

      <div className="grid">
        {decks.data?.map((d) => {
          const t = d.today;
          const allDone = t.tasksTotal > 0 && t.percent >= 100; // đã xong hết các kiểu hôm nay -> gợi ý Học lại
          const nothingDue = t.tasksTotal === 0 && d.dueCount === 0; // chưa học và không còn từ đến hạn -> cho luyện tập
          return (
            <article key={d.id} className="card deck">
              <Link to={`/decks/${d.id}`} className="deck-title">{d.name}</Link>
              <div className="muted small-text">{d.wordCount} từ · đến hạn hôm nay: <b>{d.dueCount}</b>{t.pass > 1 && <> · <span className="tag">🔁 Lượt học lại {t.pass - 1}</span></>}</div>
              <ProgressBar percent={t.percent} label={t.tasksTotal > 0 ? `Hôm nay ${t.percent}% (${t.tasksDone}/${t.tasksTotal})` : 'Hôm nay chưa học'} />
              {t.tasksTotal > 0 && <ModeProgress progress={t} />}
              <div className="row">
                <button className="btn primary" disabled={d.wordCount === 0} onClick={() => setStudy({ deck: d, restart: allDone || nothingDue })}>
                  {allDone ? '🔁 Học lại' : nothingDue ? '🔁 Luyện tập' : t.tasksDone > 0 ? 'Tiếp tục khảo' : 'Khảo ngay'}
                </button>
                <Link className="btn" to={`/decks/${d.id}`}>Quản lý</Link>
              </div>
              {d.wordCount === 0 && <div className="muted small-text">Kho trống – hãy thêm từ trước.</div>}
            </article>
          );
        })}
      </div>

      {study && <ModePicker decks={[study.deck]} restart={study.restart} onClose={() => setStudy(null)} />}
      {studyMany && decks.data && <ModePicker decks={decks.data} selectable onClose={() => setStudyMany(false)} />}
      {creating && <CreateDeck onClose={() => setCreating(false)} onDone={() => { setCreating(false); decks.reload(); }} />}
    </>
  );
}

function CreateDeck({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Hãy nhập tên kho');
    setBusy(true);
    try { await post('/decks', { name: name.trim() }); onDone(); }
    catch (err) { setError((err as Error).message); setBusy(false); }
  };
  return (
    <Modal title="Tạo kho học" onClose={onClose}>
      <form onSubmit={submit} className="stack">
        <label>Tên kho<input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="VD: IELTS, Giao tiếp…" autoFocus /></label>
        {error && <div className="alert error">{error}</div>}
        <button className="btn primary block" disabled={busy}>Tạo kho</button>
      </form>
    </Modal>
  );
}
