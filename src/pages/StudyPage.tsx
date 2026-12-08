import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { MODE_INFO } from '../components/ModePicker';
import { ErrorBox, ProgressBar, Spinner } from '../components/ui';
import { post } from '../lib/api';
import { playWord } from '../lib/speech';
import type { AnswerResp, Card, Mode, Progress, StartResp, Streak } from '../lib/types';

type Phase = 'loading' | 'error' | 'empty' | 'play' | 'done';

export default function StudyPage() {
  const [sp] = useSearchParams();
  const decksParam = sp.get('decks') ?? '';
  const isMulti = decksParam === 'all' || decksParam.includes(',');
  const backTo = !isMulti && decksParam ? `/decks/${decksParam}` : '/';
  const mode = (sp.get('mode') ?? 'mixed') as Mode;
  const nav = useNavigate();

  const [phase, setPhase] = useState<Phase>('loading');
  const [error, setError] = useState('');
  const [queue, setQueue] = useState<Card[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, Progress>>({});
  // tiến độ gộp của tất cả kho đang khảo
  const progress = useMemo<Progress | null>(() => {
    const list = Object.values(progressMap);
    if (!list.length) return null;
    const sum = (k: 'planned' | 'answered' | 'correct' | 'wrong') => list.reduce((n, p) => n + p[k], 0);
    const planned = sum('planned'), answered = sum('answered');
    return { planned, answered, correct: sum('correct'), wrong: sum('wrong'), percent: planned > 0 ? Math.min(100, Math.round((answered / planned) * 100)) : 0 };
  }, [progressMap]);
  const [streak, setStreak] = useState<Streak | null>(null);
  const [result, setResult] = useState<AnswerResp | null>(null);
  const [picked, setPicked] = useState('');
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [turn, setTurn] = useState(0);
  const [tally, setTally] = useState({ right: 0, wrong: 0 });

  const sessionId = useRef('');
  const need = useRef<Record<string, number>>({});
  const shownAt = useRef(Date.now());
  const started = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const start = useCallback(async () => {
    setPhase('loading'); setError('');
    try {
      const body = decksParam === 'all' ? { allDecks: true, mode } : { deckIds: decksParam.split(',').filter(Boolean), mode };
      const r = await post<StartResp>('/study/sessions', body);
      sessionId.current = r.session.id;
      need.current = {};
      setProgressMap(r.progressByDeck);
      setQueue(r.cards);
      setTally({ right: 0, wrong: 0 });
      setResult(null); setPicked(''); setTyped('');
      setPhase(r.cards.length ? 'play' : 'empty');
    } catch (e) {
      setError((e as Error).message); setPhase('error');
    }
  }, [decksParam, mode]);

  useEffect(() => {
    if (started.current) return; // tránh tạo 2 phiên khi React StrictMode chạy effect 2 lần
    started.current = true;
    void start();
  }, [start]);

  const card = queue[0];

  // tự phát âm khi gặp thẻ nghe; focus ô gõ
  useEffect(() => {
    if (phase !== 'play' || !card) return;
    shownAt.current = Date.now();
    if (card.mode === 'listen') playWord(card.speakText ?? '', card.audioUrl);
    inputRef.current?.focus();
  }, [phase, card?.wordId, turn]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (answer: string) => {
    if (!card || busy || result) return;
    setBusy(true); setError('');
    try {
      const r = await post<AnswerResp>('/study/answer', {
        sessionId: sessionId.current, wordId: card.wordId, mode: card.mode, answer,
        responseMs: Math.min(600000, Date.now() - shownAt.current),
      });
      setPicked(answer);
      setResult(r);
      setProgressMap((m) => ({ ...m, [r.deckId]: r.progress }));
      setStreak(r.streak);
      setTally((t) => ({ right: t.right + (r.isCorrect ? 1 : 0), wrong: t.wrong + (r.isCorrect ? 0 : 1) }));
      if (card.mode !== 'listen') playWord(r.correctAnswer.term, r.correctAnswer.audioUrl);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const next = useCallback(async () => {
    if (!card || !result) return;
    const [head, ...rest] = queue;
    const insert = (after: number) => { const at = Math.min(after, rest.length); return [...rest.slice(0, at), head, ...rest.slice(at)]; };
    let nq = rest;
    if (!result.isCorrect && result.requeue) {
      need.current[head.wordId] = result.requeue.needCorrect;
      nq = insert(result.requeue.afterCards);
    } else if (result.isCorrect && need.current[head.wordId]) {
      need.current[head.wordId] -= 1;
      if (need.current[head.wordId] > 0) nq = insert(3); else delete need.current[head.wordId];
    }
    setQueue(nq); setResult(null); setPicked(''); setTyped(''); setTurn((t) => t + 1);
    if (nq.length === 0) {
      try { await post(`/study/sessions/${sessionId.current}/finish`); } catch { /* không quan trọng */ }
      setPhase('done');
    }
  }, [card, result, queue]);

  // phím tắt: Enter = tiếp, 1-4 = chọn đáp án
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (phase !== 'play' || !card || e.repeat) return;
      if (result && e.key === 'Enter') { e.preventDefault(); void next(); return; }
      if (!result && card.mode === 'choose' && card.options && /^[1-9]$/.test(e.key)) {
        const o = card.options[Number(e.key) - 1];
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
      <Link to="/">← Về trang chủ</Link>
    </div>
  );
  if (phase === 'empty') return (
    <div className="card center">
      <div className="big">🎉</div>
      <h3>Hôm nay không còn từ nào cần khảo trong kho này!</h3>
      {progress && <p className="muted">Tiến độ hôm nay: {progress.percent}% ({progress.answered}/{progress.planned})</p>}
      <p className="muted small-text">Thêm từ mới hoặc quay lại vào ngày mai để ôn các từ đến hạn.</p>
      <div className="row center-row">{!isMulti && <Link className="btn" to={backTo}>Về kho</Link>}<Link className="btn primary" to="/">Trang chủ</Link></div>
    </div>
  );
  if (phase === 'done') return (
    <div className="card center">
      <div className="big">🏁</div>
      <h2>Hoàn thành phiên khảo!</h2>
      <p>Đúng <b className="ok-text">{tally.right}</b> · Sai <b className="bad-text">{tally.wrong}</b></p>
      {progress && <ProgressBar percent={progress.percent} label={`Kho hôm nay: ${progress.percent}% (${progress.answered}/${progress.planned})`} />}
      {streak && <p>🔥 Chuỗi vàng: <b>{streak.current}</b> ngày</p>}
      <div className="row center-row wrap">
        <button className="btn" onClick={() => { started.current = true; void start(); }}>Khảo tiếp</button>
        {!isMulti && <Link className="btn" to={backTo}>Về kho</Link>}
        <Link className="btn primary" to="/">Trang chủ</Link>
      </div>
    </div>
  );

  const isChoose = card.mode === 'choose';
  const isListen = card.mode === 'listen';

  return (
    <div className="study">
      <div className="row between">
        <button className="btn ghost small" onClick={() => nav('/')} title="Tiến độ đã được lưu sau mỗi câu">✕ Thoát</button>
        <span className="muted small-text">{MODE_INFO[card.mode].icon} {MODE_INFO[card.mode].title} · còn {queue.length} thẻ</span>
        <span className="muted small-text">✅ {tally.right} ❌ {tally.wrong}</span>
      </div>
      {progress && <ProgressBar percent={progress.percent} label={`Hôm nay ${progress.percent}% (${progress.answered}/${progress.planned})`} />}

      <div className="card flash" key={turn}>
        {isMulti && <span className="tag">📁 {card.deckName}</span>}{card.isNew && <span className="tag">Từ mới</span>}
        {isListen ? (
          <>
            <div className="muted">Nghe và gõ lại từ bạn nghe được</div>
            <div className="row center-row">
              <button className="btn big-btn" onClick={() => playWord(card.speakText ?? '', card.audioUrl)}>🔊 Nghe</button>
              <button className="btn" onClick={() => playWord(card.speakText ?? '', card.audioUrl, true)}>🐢 Chậm</button>
            </div>
          </>
        ) : (
          <>
            <div className="muted">{isChoose ? 'Chọn từ tiếng Anh đúng' : 'Gõ từ tiếng Anh'}{card.pos ? ` · ${card.pos}` : ''}</div>
            <div className="prompt">{card.meaning}</div>
          </>
        )}

        {isChoose ? (
          <div className="choices">
            {card.options?.map((o, i) => {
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
            {!result.isCorrect && result.requeue && <div className="small-text">Từ này sẽ quay lại sau ít thẻ nữa.</div>}
            <button className="btn primary block" onClick={() => void next()} autoFocus>Tiếp tục <kbd>Enter</kbd></button>
          </div>
        )}
      </div>
    </div>
  );
}
