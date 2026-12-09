import type { CardMode, Mode } from './types';

export const CARD_MODES: CardMode[] = ['choose', 'listen', 'type']; // thứ tự dễ -> khó

export const MODE_INFO: Record<Mode, { icon: string; title: string; desc: string }> = {
  mixed: { icon: '🔀', title: 'Cả 3 kiểu (khuyến nghị)', desc: 'Mỗi từ được hỏi lần lượt, xáo trộn: chọn thẻ, nghe và gõ' },
  choose: { icon: '🃏', title: 'Việt → chọn thẻ Anh', desc: 'Xem nghĩa tiếng Việt, chọn từ tiếng Anh đúng' },
  listen: { icon: '🎧', title: 'Nghe → gõ Anh', desc: 'Nghe phát âm rồi gõ lại bằng tiếng Anh' },
  type: { icon: '⌨️', title: 'Việt → gõ Anh', desc: 'Xem nghĩa tiếng Việt, gõ từ tiếng Anh (khó nhất)' },
};
