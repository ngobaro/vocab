import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import StudyPage from './StudyPage';

// tiến độ của 1 kho có 1 từ x 3 kiểu = 3 nhiệm vụ
const view = (tasksDone: number, pass = 1) => ({
  pass, planned: 1, tasksTotal: 3, tasksDone, percent: Math.floor((tasksDone / 3) * 100), wordsDone: tasksDone === 3 ? 1 : 0,
  modes: { choose: { done: Math.min(1, tasksDone), total: 1 }, listen: { done: Math.min(1, Math.max(0, tasksDone - 1)), total: 1 }, type: { done: Math.min(1, Math.max(0, tasksDone - 2)), total: 1 } },
  correct: tasksDone, wrong: 0, availableModes: ['choose', 'listen', 'type'],
});
const card = {
  wordId: 'w1', deckId: 'd1', deckName: 'Kho', isNew: true, box: 0, pos: 'N',
  rounds: [
    { mode: 'choose', meaning: 'quả táo', options: ['apple', 'banana'] },
    { mode: 'listen', speakText: 'apple', audioUrl: null },
    { mode: 'type', meaning: 'quả táo' },
  ],
};
const startResp = (cards: unknown[], p = view(0), pass = 1) => ({
  session: { id: 's1', mode: 'mixed', modes: ['choose', 'listen', 'type'] }, progress: p, progressByDeck: { d1: { ...p, pass } }, cards,
});
const answerResp = (tasksDone: number) => ({
  isCorrect: true, almost: false, deckId: 'd1', practice: false, requeue: null, word: { box: 1, nextReviewAt: '2026-12-09' },
  correctAnswer: { term: 'apple', pos: 'N', meaning: 'quả táo', example: null, audioUrl: null },
  progress: view(tasksDone), streak: { current: 1, longest: 1, studiedToday: true },
});
const json = (o: unknown, status = 201) => Promise.resolve(new Response(JSON.stringify(o), { status }));

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const renderStudy = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes><Route path="/study" element={<StudyPage />} /></Routes>
    </MemoryRouter>,
  );

describe('StudyPage', () => {
  it('học đủ 3 kiểu cho 1 từ, tiến độ tính theo kiểu, và KHÔNG bị trắng trang khi server báo kết thúc chậm', async () => {
    const answers: any[] = [];
    vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
      const body = init?.body ? JSON.parse(init.body as string) : null;
      if (url.endsWith('/study/sessions')) return json(startResp([card]));
      if (url.endsWith('/study/answer')) { answers.push(body); return json(answerResp(answers.length)); }
      return new Promise(() => {}); // /finish: không bao giờ trả lời (mô phỏng Render đang "ngủ")
    }));

    const user = userEvent.setup();
    renderStudy('/study?decks=d1&modes=choose,listen,type');

    // kiểu 1: chọn thẻ
    await user.click(await screen.findByRole('button', { name: /apple/ }));
    await screen.findByText(/Hôm nay 33% \(1\/3\)/); // tiến độ theo kiểu cập nhật ngay
    await user.click(await screen.findByRole('button', { name: /Tiếp tục/ }));
    // kiểu 2: nghe -> gõ
    await screen.findByText(/Nghe và gõ lại/);
    await user.type(screen.getByPlaceholderText('Gõ đáp án…'), 'apple');
    await user.click(screen.getByRole('button', { name: 'Kiểm tra' }));
    await user.click(await screen.findByRole('button', { name: /Tiếp tục/ }));
    // kiểu 3: gõ
    await screen.findByText(/Gõ từ tiếng Anh/);
    await user.type(screen.getByPlaceholderText('Gõ đáp án…'), 'apple');
    await user.click(screen.getByRole('button', { name: 'Kiểm tra' }));
    await user.click(await screen.findByRole('button', { name: /Tiếp tục/ }));

    // hết thẻ => hiện màn hoàn thành ngay (100% = đủ 3 kiểu), không crash
    await waitFor(() => expect(screen.getByText('Hoàn thành 100%!')).toBeTruthy());
    expect(screen.getByRole('button', { name: /Học lại/ })).toBeTruthy();
    expect(answers.map((b) => [b.mode, b.finalRound])).toEqual([['choose', false], ['listen', false], ['type', true]]);
  });

  it('Học lại: khi đã xong 100% hiện nút Học lại, bấm thì gửi restart=true đúng 1 lần', async () => {
    const starts: any[] = [];
    vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
      const body = init?.body ? JSON.parse(init.body as string) : null;
      if (url.endsWith('/study/sessions')) {
        starts.push(body);
        // lần 1: không còn nhiệm vụ nào (đã 100%); lần 2 (học lại): lượt mới, có 1 thẻ
        return starts.length === 1 ? json(startResp([], view(3))) : json(startResp([card], view(0, 2), 2));
      }
      return new Promise(() => {});
    }));

    const user = userEvent.setup();
    renderStudy('/study?decks=d1&modes=choose,listen,type');

    await screen.findByText('Bạn đã hoàn thành 100% hôm nay!');
    expect(starts[0].restart).toBeUndefined(); // vào bình thường: KHÔNG tự học lại

    await user.click(screen.getByRole('button', { name: /Học lại/ }));
    await screen.findByText(/Học lại · lượt 1/); // lượt mới, tiến độ về 0
    expect(starts[1].restart).toBe(true);
    expect(screen.getByText(/Hôm nay 0% \(0\/3\)/)).toBeTruthy();
  });
});
