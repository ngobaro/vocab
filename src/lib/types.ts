export type Mode = 'choose' | 'listen' | 'type' | 'mixed';
export type CardMode = 'choose' | 'listen' | 'type';

export interface User { id: string; phone: string; displayName: string | null }
export interface AuthResult { user: User; accessToken: string; refreshToken: string }

export interface Deck {
  id: string;
  name: string;
  description: string | null;
  newPerDay: number;
  reviewPerDay: number;
  defaultMode: Mode;
  wordCount: number;
  dueCount: number;
  today: Progress;
}

export interface Word {
  id: string;
  deckId: string;
  term: string;
  pos: string | null;
  meaning: string;
  example: string | null;
  audioUrl: string | null;
}

export type ModeCounts = Record<CardMode, { done: number; total: number }>;
/** Tiến độ hôm nay của 1 kho: tính theo "nhiệm vụ" = từ × kiểu (chọn thẻ / nghe / gõ) */
export interface Progress {
  pass: number; // 1 = theo lịch, >= 2 = học lại
  planned: number; // số từ trong kế hoạch hôm nay
  tasksTotal: number;
  tasksDone: number;
  percent: number;
  wordsDone: number; // số từ đã xong đủ các kiểu
  modes: ModeCounts;
  correct: number;
  wrong: number;
  availableModes: CardMode[];
}
export interface Streak { current: number; longest: number; studiedToday: boolean }

/** Một "vòng" của thẻ: mỗi từ được hỏi lần lượt qua nhiều kiểu (chọn thẻ -> nghe -> gõ). */
export interface Round {
  mode: CardMode;
  meaning?: string;
  options?: string[];
  speakText?: string;
  audioUrl?: string | null;
}
export interface Card {
  wordId: string;
  deckId: string;
  deckName: string;
  isNew: boolean;
  box: number;
  pos: string | null;
  rounds: Round[];
}
export interface StartResp { session: { id: string; mode: string }; progress: Progress; progressByDeck: Record<string, Progress>; cards: Card[] }
export interface AnswerResp {
  deckId: string;
  practice: boolean;
  isCorrect: boolean;
  almost: boolean;
  correctAnswer: { term: string; pos: string | null; meaning: string; example: string | null; audioUrl: string | null };
  requeue: { afterCards: number; needCorrect: number } | null;
  word: { box: number; nextReviewAt: string };
  progress: Progress;
  streak: Streak;
}

export interface ImportItem { line?: number; term: string; pos: string | null; meaning: string }
export interface Preview {
  summary: { valid: number; duplicates: number; errors: number };
  valid: ImportItem[];
  duplicates: { item: ImportItem; reason: 'in_db' | 'in_file'; existingMeaning?: string }[];
  errors: { line: number; raw: string; reason: string }[];
}

export interface Overview {
  streak: Streak;
  todayAnswers: number;
}
export interface DeckStats {
  levels: { new: number; learning: number; mastered: number };
  weakWords: { wordId: string; term: string; meaning: string; wrongCount: number; correctCount: number; lapses: number; box: number }[];
  retention: { last7: { total: number; rate: number | null }; last30: { total: number; rate: number | null } };
}
