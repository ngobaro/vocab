import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import StudyPage from './StudyPage';

const progress = { planned: 1, answered: 0, correct: 0, wrong: 0, percent: 0 };
const startResp = {
  session: { id: 's1', mode: 'mixed', modes: ['choose', 'listen', 'type'] },
  progress,
  progressByDeck: { d1: progress },
  cards: [{
    wordId: 'w1', deckId: 'd1', deckName: 'Kho', isNew: true, box: 0, pos: 'N',
    rounds: [
      { mode: 'choose', meaning: 'quả táo', options: ['apple', 'banana'] },
      { mode: 'listen', speakText: 'apple', audioUrl: null },
      { mode: 'type', meaning: 'quả táo' },
    ],
  }],
};
const answerResp = (answered: number) => ({
  isCorrect: true, almost: false, deckId: 'd1', requeue: null, word: { box: 1, nextReviewAt: '2026-12-09' },
  correctAnswer: { term: 'apple', pos: 'N', meaning: 'quả táo', example: null, audioUrl: null },
  progress: { ...progress, answered, percent: answered * 100 },
  streak: { current: 1, longest: 1, studiedToday: true },
});

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('StudyPage', () => {
  it('học đủ 3 kiểu cho 1 từ, và KHÔNG bị trắng trang khi server báo kết thúc chậm', async () => {
    const bodies: any[] = [];
    vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
      const body = init?.body ? JSON.parse(init.body as string) : null;
      if (url.endsWith('/study/sessions')) return Promise.resolve(new Response(JSON.stringify(startResp), { status: 201 }));
      if (url.endsWith('/study/answer')) {
        bodies.push(body);
        return Promise.resolve(new Response(JSON.stringify(answerResp(bodies.length === 3 ? 1 : 0)), { status: 201 }));
      }
      return new Promise(() => {}); // /finish: không bao giờ trả lời (mô phỏng Render đang "ngủ")
    }));

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/study?decks=d1&modes=choose,listen,type']}>
        <Routes><Route path="/study" element={<StudyPage />} /></Routes>
      </MemoryRouter>,
    );

    // kiểu 1: chọn thẻ
    await user.click(await screen.findByRole('button', { name: /apple/ }));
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

    // hết thẻ => hiện màn hoàn thành ngay, không crash
    await waitFor(() => expect(screen.getByText('Hoàn thành phiên khảo!')).toBeTruthy());

    expect(bodies.map((b) => [b.mode, b.finalRound])).toEqual([['choose', false], ['listen', false], ['type', true]]);
  });
});
