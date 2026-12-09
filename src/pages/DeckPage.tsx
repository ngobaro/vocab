import { FormEvent, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ModePicker } from '../components/ModePicker';
import { ModeProgress } from '../components/ModeProgress';
import { MODE_INFO } from '../lib/modes';
import { ErrorBox, Spinner } from '../components/ui';
import { del, get, patch, post, request } from '../lib/api';
import { useAsync, useDebounced } from '../lib/hooks';
import { playWord } from '../lib/speech';
import type { Deck, ImportItem, Mode, Preview, Word } from '../lib/types';

type Tab = 'words' | 'add' | 'settings';
const PLACEHOLDER = 'apple (N) : quả táo\nbanana (N): chuối\nrun (V): chạy';

export default function DeckPage() {
  const { id = '' } = useParams();
  const decks = useAsync(() => get<Deck[]>('/decks'), []);
  const [tab, setTab] = useState<Tab>('words');
  const [study, setStudy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const deck = decks.data?.find((d) => d.id === id);

  if (decks.loading && !decks.data) return <Spinner />;
  if (decks.error) return <ErrorBox message={decks.error} onRetry={decks.reload} />;
  if (!deck) return <div className="card center">Không tìm thấy kho. <Link to="/">Về trang chủ</Link></div>;

  return (
    <>
      <div className="row between wrap">
        <div>
          <Link to="/" className="muted">← Trang chủ</Link>
          <h2 style={{ margin: '4px 0' }}>{deck.name}</h2>
          <div className="muted small-text">{deck.wordCount} từ · đến hạn hôm nay: {deck.dueCount} · hôm nay {deck.today.percent}%{deck.today.pass > 1 ? ` · lượt học lại ${deck.today.pass - 1}` : ''}</div>
          {deck.today.tasksTotal > 0 && <ModeProgress progress={deck.today} />}
        </div>
        <button className="btn primary" disabled={deck.wordCount === 0} onClick={() => setStudy(true)}>▶ Khảo bài</button>
      </div>

      <div className="tabs">
        {([['words', 'Từ vựng'], ['add', 'Thêm / Import'], ['settings', 'Cài đặt']] as [Tab, string][]).map(([k, label]) => (
          <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>

      {tab === 'words' && <WordList deckId={id} refreshKey={refreshKey} onChanged={decks.reload} />}
      {tab === 'add' && <AddWords deckId={id} onSaved={() => { setRefreshKey((k) => k + 1); decks.reload(); }} goList={() => setTab('words')} />}
      {tab === 'settings' && <Settings deck={deck} onSaved={decks.reload} />}
      {study && <ModePicker decks={[deck]} onClose={() => setStudy(false)} />}
    </>
  );
}

// ---------- Danh sách từ ----------
function WordList({ deckId, refreshKey, onChanged }: { deckId: string; refreshKey: number; onChanged: () => void }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const limit = 30;
  const list = useAsync(
    () => get<{ items: Word[]; total: number }>(`/decks/${deckId}/words?page=${page}&limit=${limit}${q ? `&search=${encodeURIComponent(q)}` : ''}`),
    [deckId, page, q, refreshKey],
  );
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState({ term: '', pos: '', meaning: '', example: '' });
  const [error, setError] = useState('');

  const startEdit = (w: Word) => { setEditing(w.id); setDraft({ term: w.term, pos: w.pos ?? '', meaning: w.meaning, example: w.example ?? '' }); setError(''); };
  const saveEdit = async (id: string) => {
    try { await patch(`/words/${id}`, draft); setEditing(null); list.reload(); }
    catch (e) { setError((e as Error).message); }
  };
  const remove = async (w: Word) => {
    if (!confirm(`Xóa từ "${w.term}"? Tiến độ học của từ này cũng bị xóa.`)) return;
    try { await del(`/words/${w.id}`); list.reload(); onChanged(); } catch (e) { setError((e as Error).message); }
  };

  const total = list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="card">
      <input className="search" placeholder="🔍 Tìm từ hoặc nghĩa…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
      <ErrorBox message={error || list.error} onRetry={list.reload} />
      {list.loading && !list.data && <Spinner />}
      {list.data && list.data.items.length === 0 && <p className="muted center">{q ? 'Không tìm thấy từ nào.' : 'Kho chưa có từ. Sang tab "Thêm / Import" để thêm.'}</p>}
      <div className="table">
        {list.data?.items.map((w) =>
          editing === w.id ? (
            <div key={w.id} className="trow editing">
              <input value={draft.term} onChange={(e) => setDraft({ ...draft, term: e.target.value })} placeholder="Từ" />
              <input value={draft.pos} onChange={(e) => setDraft({ ...draft, pos: e.target.value })} placeholder="Loại từ" style={{ maxWidth: 90 }} />
              <input value={draft.meaning} onChange={(e) => setDraft({ ...draft, meaning: e.target.value })} placeholder="Nghĩa" />
              <input value={draft.example} onChange={(e) => setDraft({ ...draft, example: e.target.value })} placeholder="Ví dụ (tùy chọn)" />
              <button className="btn small primary" onClick={() => saveEdit(w.id)}>Lưu</button>
              <button className="btn small" onClick={() => setEditing(null)}>Hủy</button>
            </div>
          ) : (
            <div key={w.id} className="trow">
              <button className="btn ghost small" onClick={() => playWord(w.term, w.audioUrl)} title="Nghe">🔊</button>
              <div className="grow">
                <b>{w.term}</b> {w.pos && <span className="tag">{w.pos}</span>}
                <div className="muted">{w.meaning}</div>
                {w.example && <div className="muted small-text"><i>{w.example}</i></div>}
              </div>
              <button className="btn ghost small" onClick={() => startEdit(w)} title="Sửa">✎</button>
              <button className="btn ghost small" onClick={() => remove(w)} title="Xóa">🗑</button>
            </div>
          ),
        )}
      </div>
      {pages > 1 && (
        <div className="row center-row">
          <button className="btn small" disabled={page <= 1} onClick={() => setPage(page - 1)}>←</button>
          <span className="muted">Trang {page}/{pages}</span>
          <button className="btn small" disabled={page >= pages} onClick={() => setPage(page + 1)}>→</button>
        </div>
      )}
    </div>
  );
}

// ---------- Thêm từ + import ----------
function AddWords({ deckId, onSaved, goList }: { deckId: string; onSaved: () => void; goList: () => void }) {
  const [one, setOne] = useState({ term: '', pos: '', meaning: '', example: '' });
  const [oneMsg, setOneMsg] = useState('');
  const [text, setText] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [policy, setPolicy] = useState<'skip' | 'overwrite' | 'merge'>('skip');
  const [removed, setRemoved] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const addOne = async (e: FormEvent) => {
    e.preventDefault();
    setOneMsg('');
    if (!one.term.trim() || !one.meaning.trim()) return setOneMsg('❌ Cần nhập cả từ và nghĩa');
    try {
      await post(`/decks/${deckId}/words`, { term: one.term, pos: one.pos || undefined, meaning: one.meaning, example: one.example || undefined });
      setOneMsg(`✅ Đã thêm "${one.term}"`);
      setOne({ term: '', pos: '', meaning: '', example: '' });
      onSaved();
    } catch (err) { setOneMsg(`❌ ${(err as Error).message}`); }
  };

  const doPreview = async (fn: () => Promise<Preview>) => {
    setBusy(true); setError(''); setResult(''); setRemoved(new Set());
    try { setPreview(await fn()); } catch (e) { setError((e as Error).message); setPreview(null); }
    finally { setBusy(false); }
  };
  const previewText = () => doPreview(() => post<Preview>(`/decks/${deckId}/words/import-text`, { text }));
  const previewFile = (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return doPreview(() => request<Preview>(`/decks/${deckId}/words/import-file`, { method: 'POST', form }));
  };

  const dupInDb = preview?.duplicates.filter((d) => d.reason === 'in_db') ?? [];
  const validKept = preview?.valid.filter((_, i) => !removed.has(i)) ?? [];

  const commit = async () => {
    if (!preview) return;
    const items: ImportItem[] = [...validKept, ...(policy === 'skip' ? [] : dupInDb.map((d) => d.item))];
    if (!items.length) return setError('Không có từ nào để lưu');
    setBusy(true); setError('');
    try {
      const r = await post<{ inserted: number; updated: number; skipped: number }>(`/decks/${deckId}/words/import-commit`, {
        duplicatePolicy: policy,
        items: items.map((i) => ({ term: i.term, pos: i.pos ?? undefined, meaning: i.meaning })),
      });
      setResult(`✅ Đã thêm ${r.inserted} từ mới, cập nhật ${r.updated}, bỏ qua ${r.skipped}. Từ mới sẽ có trong bài khảo hôm nay.`);
      setPreview(null); setText('');
      if (fileRef.current) fileRef.current.value = '';
      onSaved();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <>
      <div className="card">
        <h3>Thêm nhanh 1 từ</h3>
        <form onSubmit={addOne} className="form-row">
          <input value={one.term} onChange={(e) => setOne({ ...one, term: e.target.value })} placeholder="Từ tiếng Anh" />
          <input value={one.pos} onChange={(e) => setOne({ ...one, pos: e.target.value })} placeholder="N / V / Adj" style={{ maxWidth: 110 }} />
          <input value={one.meaning} onChange={(e) => setOne({ ...one, meaning: e.target.value })} placeholder="Nghĩa tiếng Việt" />
          <input value={one.example} onChange={(e) => setOne({ ...one, example: e.target.value })} placeholder="Ví dụ (tùy chọn)" />
          <button className="btn primary">Thêm</button>
        </form>
        {oneMsg && <div className="small-text" style={{ marginTop: 8 }}>{oneMsg}</div>}
      </div>

      <div className="card">
        <h3>Import nhiều từ</h3>
        <p className="muted small-text">Mỗi dòng một từ, định dạng <code>từ (loại từ): nghĩa</code>. Loại từ không bắt buộc.</p>
        <textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder={PLACEHOLDER} />
        <div className="row wrap">
          <button className="btn primary" disabled={busy || !text.trim()} onClick={previewText}>Xem trước</button>
          <span className="muted">hoặc</span>
          <label className="btn">
            📄 Chọn file Word (.docx)
            <input ref={fileRef} type="file" accept=".docx" hidden onChange={(e) => e.target.files?.[0] && previewFile(e.target.files[0])} />
          </label>
        </div>
        {busy && <Spinner text="Đang xử lý…" />}
        <ErrorBox message={error} />
        {result && <div className="alert ok">{result} <button className="btn small" onClick={goList}>Xem danh sách</button></div>}
      </div>

      {preview && (
        <div className="card">
          <h3>Xem trước</h3>
          <div className="row wrap">
            <span className="tag ok">✅ Hợp lệ: {validKept.length}</span>
            <span className="tag warn">⚠️ Trùng: {preview.summary.duplicates}</span>
            <span className="tag bad">❌ Lỗi: {preview.summary.errors}</span>
          </div>

          {preview.valid.length > 0 && (
            <div className="table">
              {preview.valid.map((it, i) => (
                <div key={i} className={`trow ${removed.has(i) ? 'dim' : ''}`}>
                  <div className="grow"><b>{it.term}</b> {it.pos && <span className="tag">{it.pos}</span>} <span className="muted">— {it.meaning}</span></div>
                  <button className="btn ghost small" onClick={() => setRemoved((s) => { const n = new Set(s); n.has(i) ? n.delete(i) : n.add(i); return n; })}>
                    {removed.has(i) ? '↩ Giữ' : '✕ Bỏ'}
                  </button>
                </div>
              ))}
            </div>
          )}

          {preview.duplicates.length > 0 && (
            <>
              <h4>Từ trùng</h4>
              <div className="table">
                {preview.duplicates.map((d, i) => (
                  <div key={i} className="trow">
                    <div className="grow">
                      <b>{d.item.term}</b> {d.item.pos && <span className="tag">{d.item.pos}</span>} <span className="muted">— {d.item.meaning}</span>
                      <div className="small-text muted">{d.reason === 'in_file' ? 'Lặp lại trong file (bỏ qua)' : `Đã có trong kho: ${d.existingMeaning}`}</div>
                    </div>
                  </div>
                ))}
              </div>
              {dupInDb.length > 0 && (
                <label>Với từ đã có trong kho:
                  <select value={policy} onChange={(e) => setPolicy(e.target.value as typeof policy)}>
                    <option value="skip">Bỏ qua (giữ nguyên)</option>
                    <option value="overwrite">Ghi đè nghĩa mới</option>
                    <option value="merge">Nối thêm nghĩa mới</option>
                  </select>
                </label>
              )}
            </>
          )}

          {preview.errors.length > 0 && (
            <>
              <h4>Dòng lỗi (không được lưu)</h4>
              <div className="table">
                {preview.errors.map((e, i) => (
                  <div key={i} className="trow"><div className="grow"><span className="tag bad">Dòng {e.line}</span> <code>{e.raw}</code><div className="small-text muted">{e.reason}</div></div></div>
                ))}
              </div>
              <p className="muted small-text">Sửa lại file/văn bản rồi bấm "Xem trước" lại, hoặc lưu phần hợp lệ trước.</p>
            </>
          )}

          <button className="btn primary block" disabled={busy || (validKept.length === 0 && (policy === 'skip' || dupInDb.length === 0))} onClick={commit}>
            Lưu {validKept.length + (policy === 'skip' ? 0 : dupInDb.length)} từ vào kho
          </button>
        </div>
      )}
    </>
  );
}

// ---------- Cài đặt ----------
function Settings({ deck, onSaved }: { deck: Deck; onSaved: () => void }) {
  const nav = useNavigate();
  const [f, setF] = useState({ name: deck.name, newPerDay: deck.newPerDay, reviewPerDay: deck.reviewPerDay, defaultMode: deck.defaultMode as Mode });
  const [msg, setMsg] = useState('');

  const save = async (e: FormEvent) => {
    e.preventDefault();
    try { await patch(`/decks/${deck.id}`, f); setMsg('✅ Đã lưu'); onSaved(); } catch (err) { setMsg(`❌ ${(err as Error).message}`); }
  };
  const exportTxt = async () => {
    try {
      const text = await request<string>(`/decks/${deck.id}/export`, { asText: true });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
      a.download = `${deck.name}.txt`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (err) { setMsg(`❌ ${(err as Error).message}`); }
  };
  const enrich = async () => {
    try { const r = await post<{ queued: number }>(`/decks/${deck.id}/words/enrich-audio`); setMsg(`🔊 Đang lấy phát âm cho ${r.queued} từ (chạy nền, vài phút sau tải lại trang).`); }
    catch (err) { setMsg(`❌ ${(err as Error).message}`); }
  };
  const remove = async () => {
    if (!confirm(`Xóa kho "${deck.name}"? Hành động này không hoàn tác từ giao diện.`)) return;
    try { await del(`/decks/${deck.id}`); nav('/'); } catch (err) { setMsg(`❌ ${(err as Error).message}`); }
  };

  return (
    <div className="card">
      <form onSubmit={save} className="stack">
        <label>Tên kho<input value={f.name} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <div className="form-row">
          <label>Từ mới tối đa / ngày<input type="number" min={1} max={200} value={f.newPerDay} onChange={(e) => setF({ ...f, newPerDay: Number(e.target.value) })} /></label>
          <label>Từ ôn tối đa / ngày<input type="number" min={1} max={500} value={f.reviewPerDay} onChange={(e) => setF({ ...f, reviewPerDay: Number(e.target.value) })} /></label>
        </div>
        <label>Kiểu khảo mặc định
          <select value={f.defaultMode} onChange={(e) => setF({ ...f, defaultMode: e.target.value as Mode })}>
            {(Object.keys(MODE_INFO) as Mode[]).map((m) => <option key={m} value={m}>{MODE_INFO[m].title}</option>)}
          </select>
        </label>
        <button className="btn primary">Lưu cài đặt</button>
      </form>
      {msg && <div className="small-text" style={{ marginTop: 8 }}>{msg}</div>}
      <hr />
      <div className="row wrap">
        <button className="btn" onClick={exportTxt}>⬇ Xuất ra .txt</button>
        <button className="btn" onClick={enrich}>🔊 Lấy phát âm còn thiếu</button>
        <button className="btn danger" onClick={remove}>🗑 Xóa kho</button>
      </div>
    </div>
  );
}
