import { CARD_MODES } from './modes';
import type { Progress } from './types';

export function emptyProgress(): Progress {
  return {
    pass: 1, planned: 0, tasksTotal: 0, tasksDone: 0, percent: 0, wordsDone: 0,
    modes: { choose: { done: 0, total: 0 }, listen: { done: 0, total: 0 }, type: { done: 0, total: 0 } },
    correct: 0, wrong: 0, availableModes: [],
  };
}

/** Gộp tiến độ của nhiều kho (cùng cách tính với server). */
export function sumProgress(list: Progress[]): Progress {
  const out = emptyProgress();
  for (const p of list) {
    out.pass = Math.max(out.pass, p.pass);
    out.planned += p.planned;
    out.tasksTotal += p.tasksTotal;
    out.tasksDone += p.tasksDone;
    out.wordsDone += p.wordsDone;
    out.correct += p.correct;
    out.wrong += p.wrong;
    for (const m of CARD_MODES) {
      out.modes[m].done += p.modes[m].done;
      out.modes[m].total += p.modes[m].total;
    }
  }
  out.percent = out.tasksTotal > 0 ? Math.min(100, Math.floor((out.tasksDone / out.tasksTotal) * 100)) : 0;
  return out;
}
