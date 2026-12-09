import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import type { Deck } from '../lib/types';
import { ModePicker } from './ModePicker';

const today = (done: [number, number, number], planned = 5) => ({
  pass: 1, planned, tasksTotal: planned * 3, tasksDone: done[0] + done[1] + done[2], percent: Math.floor(((done[0] + done[1] + done[2]) / (planned * 3)) * 100), wordsDone: 0,
  modes: { choose: { done: done[0], total: planned }, listen: { done: done[1], total: planned }, type: { done: done[2], total: planned } },
  correct: 0, wrong: 0, availableModes: ['choose', 'listen', 'type'] as const,
});
const deck = (id: string, name: string, done: [number, number, number]): Deck => ({
  id, name, description: null, newPerDay: 20, reviewPerDay: 100, defaultMode: 'mixed', wordCount: 5, dueCount: 2, today: { ...today(done), availableModes: ['choose', 'listen', 'type'] },
});

function Where() { const l = useLocation(); return <div data-testid="url">{l.pathname + l.search}</div>; }
const renderPicker = (ui: React.ReactNode) =>
  render(<MemoryRouter initialEntries={['/']}><Routes><Route path="/" element={ui} /><Route path="/study" element={<Where />} /></Routes></MemoryRouter>);

afterEach(cleanup);

describe('ModePicker', () => {
  it('mặc định tick cả 3 kiểu, hiện số đã xong của từng kiểu và tổng hoàn thành', async () => {
    renderPicker(<ModePicker decks={[deck('d1', 'Giao tiếp', [5, 3, 1])]} onClose={() => {}} />);
    const boxes = screen.getAllByRole('checkbox') as HTMLInputElement[];
    // [cả 3 kiểu, chọn thẻ, nghe, gõ, học lại]
    expect(boxes.slice(0, 4).every((b) => b.checked)).toBe(true);
    expect(boxes[4].checked).toBe(false);
    expect(screen.getByText('5/5')).toBeTruthy();
    expect(screen.getByText('3/5')).toBeTruthy();
    expect(screen.getByText('1/5')).toBeTruthy();
    expect(screen.getByText(/9\/15 nhiệm vụ/)).toBeTruthy(); // 9 / (5 từ x 3 kiểu)

    await userEvent.setup().click(screen.getByRole('button', { name: /Bắt đầu khảo/ }));
    expect(screen.getByTestId('url').textContent).toBe('/study?decks=d1&modes=choose,listen,type');
  });

  it('có thể bỏ tick bớt kiểu, và tick "Học lại" thì thêm restart=1', async () => {
    const user = userEvent.setup();
    renderPicker(<ModePicker decks={[deck('d1', 'Giao tiếp', [5, 5, 5])]} onClose={() => {}} />);
    await user.click(screen.getByLabelText(/Nghe → gõ Anh/)); // bỏ kiểu nghe
    await user.click(screen.getByLabelText(/Học lại \(bắt đầu lượt mới\)/));
    await user.click(screen.getByRole('button', { name: /Bắt đầu học lại/ }));
    expect(screen.getByTestId('url').textContent).toBe('/study?decks=d1&modes=choose,type&restart=1');
  });

  it('nhiều kho: "Tất cả kho" -> decks=all, gộp tiến độ các kho', async () => {
    const user = userEvent.setup();
    renderPicker(<ModePicker selectable decks={[deck('d1', 'A', [5, 0, 0]), deck('d2', 'B', [0, 5, 0])]} onClose={() => {}} />);
    expect(screen.getByText(/5\/15 nhiệm vụ|10\/30 nhiệm vụ/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Bắt đầu khảo \(2 kho\)/ }));
    expect(screen.getByTestId('url').textContent).toBe('/study?decks=all&modes=choose,listen,type');
  });

  it('không cho bắt đầu khi bỏ hết kiểu', async () => {
    const user = userEvent.setup();
    renderPicker(<ModePicker decks={[deck('d1', 'A', [0, 0, 0])]} onClose={() => {}} />);
    await user.click(screen.getByLabelText(/Cả 3 kiểu/)); // bỏ tick tất cả
    expect((screen.getByRole('button', { name: /ít nhất 1 kiểu/ }) as HTMLButtonElement).disabled).toBe(true);
  });
});
