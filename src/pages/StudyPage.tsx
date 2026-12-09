import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ModeProgress } from '../components/ModeProgress';
import { ErrorBox, ProgressBar, Spinner } from '../components/ui';
import { post } from '../lib/api';
import { MODE_INFO } from '../lib/modes';
import { sumProgress } from '../lib/progress';
import { playWord } from '../lib/speech';
import type { AnswerResp, Card, Progress, StartResp, Streak } from '../lib/types';

type Phase = 'loading' | 'error' | 'empty' | 'play' | 'done';
/** Một lượt hỏi = 1 từ ở vòng r (vòng = 1 kiểu: chọn thẻ / nghe / gõ) */
interface Item { card: Card; r: number }

export default function StudyPage() {
  const [sp, setSp] = useSearchParams();
  const decksParam = sp.get('decks') ?? '';
  const modesParam = sp.get('modes') ?? 'choose,listen,type';
  const isMulti = decksParam === 'all' || decksParam.includes(',');
  const backTo = !isMulti && decksParam ? `/decks/${decksParam}` : '/';
  const nav = useNavigate();

  const [phase, setPhase] = useState<Phase>('loading');
  const [error, setError] = useState('');
  const [queue, setQueue] = useState<Item[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, Progress>>({});
  const [streak, setStreak] = useState<Streak | null>(null);
  const [result, setResult] = useState<AnswerResp | null>(null);
  const [picked, setPicked] = useState('');
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [turn, setTurn] = useState(0);
  const [tally, setTally] = useState({ right: 0, wrong: 0 });

  const sessionId = useRef('');
  const extra = useRef<Record<string, number>>({}); // số lần đúng còn phải làm thêm ở vòng đang sửa (từ hay quên)
  const shownAt = useRef(Date.now());
  const started = useRef(false);
  const restartRef = useRef(sp.get('restart') === '1'); // "Học lại": chỉ gửi restart đúng 1 lần
  const inputRef = useRef<HTMLInputElement>(null);

  // tiến độ gộp của tất cả kho đang khảo (tính theo nhiệm vụ = từ x kiểu)
  const progress = useMemo<Progress | null>(() => {
    const list = Object.values(progressMap);
    return list.length ? sumProgress(list) : null;
  }, [progressMap]);

  const start = useCallback(async () => {
    setPhase('loading'); setError('');
    try {
      const modes = modesParam.split(',').filter(Boolean);
      const restart = restartRef.current || undefined;
      const body = decksParam === 'all' ? { allDecks: true, modes, restart } : { deckIds: decksParam.split(',').filter(Boolean), modes, restart };
      const r = await post<StartResp>('/study/sessions', body);
      sessionId.current = r.session.id;
      if (restartRef.current) {
        // đã mở lượt mới: bỏ ?restart khỏi URL để F5 không mở thêm lượt nữa
        restartRef.current = false;
        setSp((p) => { p.delete('restart'); return p; }, { replace: true });
      }
      extra.current = {};
      setProgressMap(r.progressByDeck);
      setQueue(r.cards.map((card) => ({ card, r: 0 })));
      setTally({ right: 0, wrong: 0 });
      setResult(null); setPicked(''); setTyped('');
      setPhase(r.cards.length ? 'play' : 'empty');
    } catch (e) {
      setError((e as Error).message); setPhase('error');
    }
  }, [decksParam, modesParam]);

  useEffect(() => {
    if (started.current) return; // tránh tạo 2 phiên khi React StrictMode chạy effect 2 lần
    started.current = true;
    void start();
  }, [start]);

  const restartStudy = () => { restartRef.current = true; started.current = true; void start(); };

  const cur = queue[0];
  const card = cur?.card;
  const round = card?.rounds[cur.r];

  // tự phát âm khi gặp vòng nghe; focus ô gõ
  useEffect(() => {
    if (phase !== 'play' || !card || !round) return;
    shownAt.current = Date.now();
    if (round.mode === 'listen') playWord(round.speakText ?? '', round.audioUrl);
    inputRef.current?.focus();
  }, [phase, card?.wordId, cur?.r, turn]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (answer: string) => {
    if (!card || !round || busy || result) return;
    setBusy(true); setError('');
    const isLastRound = cur.r === card.rounds.length - 1;
    try {
      const r = await post<AnswerResp>('/study/answer', {
        sessionId: sessionId.current, wordId: card.wordId, mode: round.mode, answer,
        responseMs: Math.min(600000, Date.now() - shownAt.current),
        // chỉ vòng cuối (và không còn phải sửa thêm) mới được tính lên mức nhớ
        finalRound: isLastRound && (extra.current[card.wordId] ?? 0) === 0,
      });
      setPicked(answer);
      setResult(r);
      setProgressMap((m) => ({ ...m, [r.deckId]: r.progress }));
      setStreak(r.streak);
      setTally((t) => ({ right: t.right + (r.isCorrect ? 1 : 0), wrong: t.wrong + (r.isCorrect ? 0 : 1) }));
      if (round.mode !== 'listen') playWord(r.correctAnswer.term, r.correctAnswer.audioUrl);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const next = useCallback(() => {
    if (!cur || !result) return;
    const [head, ...rest] = queue;
    const insert = (item: Item, after: number) => { const at = Math.min(after, rest.length); return [...rest.slice(0, at), item, ...rest.slice(at)]; };
    const id = head.card.wordId;
    const isLastRound = head.r === head.card.rounds.length - 1;
    let nq = rest;

    if (!result.isCorrect) {
      // sai: làm lại đúng vòng này sau vài thẻ nữa
      extra.current[id] = Math.max(0, (result.requeue?.needCorrect ?? 1) - 1);
      nq = insert(head, result.requeue?.afterCards ?? 3);
    } else if ((extra.current[id] ?? 0) > 0) {
      extra.current[id] -= 1; // từ hay quên: cần đúng thêm lần nữa
      nq = insert(head, 3);
    } else if (!isLastRound) {
      nq = insert({ card: head.card, r: head.r + 1 }, 4); // sang kiểu kế tiếp, cách vài thẻ để không lộ đáp án
    }

    setQueue(nq); setResult(null); setPicked(''); setTyped(''); setTurn((t) => t + 1);
    if (nq.length === 0) {
      setPhase('done'); // chuyển màn NGAY, không chờ server (tránh render khi hết thẻ)
      void post(`/study/sessions/${sessionId.current}/finish`).catch(() => { /* không quan trọng */ });
    }
  }, [cur, result, queue]);

  // phím tắt: Enter = tiếp, 1-4 = chọn đáp án
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (phase !== 'play' || !round || e.repeat) return;
      if (result && e.key === 'Enter') { e.preventDefault(); next(); return; }
      if (!result && round.mode === 'choose' && round.options && /^[1-9]$/.test(e.key)) {
        const o = round.options[Number(e.key) - 1];
        if (o) void submit(o);
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- giao diện ----------
  if (phase === 'loading') return <Spinner text="Đang chuẩn bị bài khảo…" />;
  if (phase === 'error') return (
    <div className="card center">
      <ErrorBox message={error} onRetry={start} />
      <Link to={backTo}>← Quay lại</Link>
    </div>
  );
  if (phase === 'empty') {
    const allDone = !!progress && progress.tasksTotal > 0 && progress.percent >= 100;
    const partial = !!progress && progress.tasksTotal > 0 && !allDone;
    return (
      <div className="card center">
        <div className="big">{allDone ? '🎉' : partial ? '👍' : '✅'}</div>
        <h3>
          {allDone ? 'Bạn đã hoàn thành 100% hôm nay!' : partial ? 'Các kiểu bạn chọn đã xong hết rồi' : 'Hôm nay không còn từ nào cần khảo!'}
        </h3>
        {progress && progress.tasksTotal > 0 && (
          <>
            <ProgressBar percent={progress.percent} label={`Hôm nay ${progress.percent}% (${progress.tasksDone}/${progress.tasksTotal})`} />
            <ModeProgress progress={progress} />
          </>
        )}
        {partial && <p className="muted small-text">Còn các kiểu chưa xong (xem số ở trên). Quay lại, tick thêm kiểu đó để làm tiếp.</p>}
        {!progress?.tasksTotal && <p className="muted small-text">Thêm từ mới, hoặc bấm "Luyện tập" để ôn lại một ít từ trong kho.</p>}
        <div className="row center-row wrap">
          <button className="btn primary" onClick={restartStudy}>{progress?.tasksTotal ? '🔁 Học lại' : '🔁 Luyện tập'}</button>
          {!isMulti && <Link className="btn" to={backTo}>Về kho</Link>}
          <Link className="btn" to="/">Trang chủ</Link>
        </div>
      </div>
    );
  }
  if (phase === 'done') {
    const allDone = !!progress && progress.tasksTotal > 0 && progress.percent >= 100;
    return (
      <div className="card center">
        <div className="big">{allDone ? '🎉' : '🏁'}</div>
        <h2>{allDone ? 'Hoàn thành 100%!' : 'Xong phiên khảo!'}</h2>
        <p>Đúng <b className="ok-text">{tally.right}</b> · Sai <b className="bad-text">{tally.wrong}</b></p>
        {progress && (
          <>
            <ProgressBar percent={progress.percent} label={`Hôm nay ${progress.percent}% (${progress.tasksDone}/${progress.tasksTotal})`} />
            <ModeProgress progress={progress} />
            <p className="muted small-text">Đã xong đủ cả 3 kiểu: {progress.wordsDone}/{progress.planned} từ</p>
          </>
        )}
        {streak && <p>🔥 Chuỗi vàng: <b>{streak.current}</b> ngày</p>}
        <div className="row center-row wrap">
          {!allDone && <button className="btn primary" onClick={() => { started.current = true; void start(); }}>Khảo tiếp</button>}
          <button className={`btn ${allDone ? 'primary' : ''}`} onClick={restartStudy}>🔁 Học lại</button>
          {!isMulti && <Link className="btn" to={backTo}>Về kho</Link>}
          <Link className="btn" to="/">Trang chủ</Link>
        </div>
      </div>
    );
  }
  if (!card || !round) return <Spinner text="Đang kết thúc…" />; // an toàn: không bao giờ render khi hết thẻ

  const isChoose = round.mode === 'choose';
  const isListen = round.mode === 'listen';

  return (
    <div className="study">
      <div className="row between">
        <button className="btn ghost small" onClick={() => nav('/')} title="Tiến độ đã được lưu sau mỗi câu">✕ Thoát</button>
        <span className="muted small-text">{MODE_INFO[round.mode].icon} {MODE_INFO[round.mode].title} · còn {queue.length} lượt</span>
        <span className="muted small-text">✅ {tally.right} ❌ {tally.wrong}</span>
      </div>
      {progress && (
        <>
          <ProgressBar percent={progress.percent} label={`Hôm nay ${progress.percent}% (${progress.tasksDone}/${progress.tasksTotal})`} />
          <div className="row between wrap">
            <ModeProgress progress={progress} />
            {progress.pass > 1 && <span className="tag" title="Học lại không ảnh hưởng lịch ôn dài hạn">🔁 Học lại · lượt {progress.pass - 1}</span>}
          </div>
        </>
      )}

      <div className="card flash" key={`${turn}-${card.wordId}-${cur.r}`}>
        <div className="row center-row wrap" style={{ marginTop: 0 }}>
          {isMulti && <span className="tag">📁 {card.deckName}</span>}
          {card.isNew && <span className="tag">Từ mới</span>}
          {card.rounds.length > 1 && <span className="tag">Kiểu {cur.r + 1}/{card.rounds.length}</span>}
        </div>
        {isListen ? (
          <>
            <div className="muted">Nghe và gõ lại từ bạn nghe được</div>
            <div className="row center-row">
              <button className="btn big-btn" onClick={() => playWord(round.speakText ?? '', round.audioUrl)}>🔊 Nghe</button>
              <button className="btn" onClick={() => playWord(round.speakText ?? '', round.audioUrl, true)}>🐢 Chậm</button>
            </div>
          </>
        ) : (
          <>
            <div className="muted">{isChoose ? 'Chọn từ tiếng Anh đúng' : 'Gõ từ tiếng Anh'}{card.pos ? ` · ${card.pos}` : ''}</div>
            <div className="prompt">{round.meaning}</div>
          </>
        )}

        {isChoose ? (
          <div className="choices">
            {round.options?.map((o, i) => {
              const isRight = result && o.toLowerCase() === result.correctAnswer.term.toLowerCase();
              const isWrongPick = result && !result.isCorrect && o === picked;
              return (
                <button key={o} disabled={!!result || busy} onClick={() => submit(o)}
                  className={`choice ${isRight ? 'right' : ''} ${isWrongPick ? 'wrong' : ''}`}>
                  <kbd>{i + 1}</kbd> {o}
                </button>
              );
            })}
          </div>
        ) : (
          <form className="row" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) void submit(typed); }}>
            <input ref={inputRef} className="answer-input" value={typed} disabled={!!result || busy}
              onChange={(e) => setTyped(e.target.value)} placeholder="Gõ đáp án…" autoComplete="off" autoCapitalize="none" spellCheck={false} />
            <button className="btn primary" disabled={!!result || busy || !typed.trim()}>Kiểm tra</button>
          </form>
        )}

        <ErrorBox message={error} />

        {result && (
          <div className={`feedback ${result.isCorrect ? 'ok' : 'bad'}`}>
            <div className="row between">
              <b>{result.isCorrect ? '✅ Chính xác!' : result.almost ? '😅 Gần đúng rồi, sai 1 ký tự!' : '❌ Chưa đúng'}</b>
              <button className="btn ghost small" onClick={() => playWord(result.correctAnswer.term, result.correctAnswer.audioUrl)}>🔊</button>
            </div>
            <div className="answer-reveal">{result.correctAnswer.term} {result.correctAnswer.pos && <span className="tag">{result.correctAnswer.pos}</span>}</div>
            <div className="muted">{result.correctAnswer.meaning}</div>
            {result.correctAnswer.example && <div className="muted small-text"><i>{result.correctAnswer.example}</i></div>}
            {!result.isCorrect && result.requeue && <div className="small-text">Kiểu này sẽ quay lại sau ít thẻ nữa.</div>}
            <button className="btn primary block" onClick={next} autoFocus>Tiếp tục <kbd>Enter</kbd></button>
          </div>
        )}
      </div>
    </div>
  );
}
