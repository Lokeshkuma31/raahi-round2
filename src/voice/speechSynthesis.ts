import type { AppLanguage } from '../types';

export function speakText(
  text: string,
  language: AppLanguage,
  onDone?: () => void
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onDone?.();
    return;
  }

  let settled = false;
  const finish = () => {
    if (settled) return;
    settled = true;
    onDone?.();
  };

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language;
    utterance.rate = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const matchingVoice = voices.find((v) =>
      v.lang.toLowerCase().startsWith(language.split('-')[0].toLowerCase())
    );
    if (matchingVoice) {
      utterance.voice = matchingVoice;
    }

    utterance.onend = finish;
    utterance.onerror = finish;
    // Safety fallback if browser speechSynthesis never fires onend
    const fallbackMs = Math.min(8000, Math.max(1500, text.length * 75));
    window.setTimeout(finish, fallbackMs);

    window.speechSynthesis.speak(utterance);
  } catch {
    finish();
  }
}

export function stopSpeaking(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return;
  }
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore
  }
}
