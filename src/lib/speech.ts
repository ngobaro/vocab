let audio: HTMLAudioElement | null = null;

function speak(text: string, slow: boolean) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  u.rate = slow ? 0.6 : 0.9;
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang.startsWith('en'));
  if (voice) u.voice = voice;
  window.speechSynthesis.speak(u);
}

/** Phát audio thật nếu có, nếu không thì dùng giọng đọc của trình duyệt. */
export function playWord(text: string, audioUrl?: string | null, slow = false) {
  audio?.pause();
  if (audioUrl) {
    audio = new Audio(audioUrl);
    audio.playbackRate = slow ? 0.7 : 1;
    audio.play().catch(() => speak(text, slow));
  } else {
    speak(text, slow);
  }
}
