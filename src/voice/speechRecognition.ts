import type { AppLanguage } from '../types';

export type SpeechErrorCode =
  | 'unsupported'
  | 'not-allowed'
  | 'no-speech'
  | 'audio-capture'
  | 'network'
  | 'aborted'
  | 'unknown';

export interface SpeechCallbacks {
  onInterim: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (code: SpeechErrorCode, message: string) => void;
  onEnd: () => void;
}

export interface SpeechCaptureOptions {
  /** Wait this long after the last spoken word before auto-finishing (ms). */
  silenceFinalizeMs?: number;
  /** Maximum time to wait if the driver hasn't started speaking yet (ms). */
  initialWaitMs?: number;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionConstructor() !== null;
}

function mapSpeechError(error: string): { code: SpeechErrorCode; message: string } {
  switch (error) {
    case 'not-allowed':
    case 'service-not-allowed':
      return {
        code: 'not-allowed',
        message:
          'Microphone permission denied. Allow microphone access in browser settings or use the manual/sample transcript below.',
      };
    case 'no-speech':
      return {
        code: 'no-speech',
        message:
          'Awaaz clear nahi aayi. Please repeat after stopping in a quieter place, or tap a button / edit the transcript.',
      };
    case 'audio-capture':
      return {
        code: 'audio-capture',
        message:
          'No microphone detected. Connect a mic or use the manual/sample transcript fallback.',
      };
    case 'network':
      return {
        code: 'network',
        message:
          'Speech recognition service is offline or unreachable. Please type or edit the transcript manually.',
      };
    case 'aborted':
      return {
        code: 'aborted',
        message: 'Voice capture stopped.',
      };
    default:
      return {
        code: 'unknown',
        message:
          'Could not capture voice clearly. Please stop safely, retry a shorter phrase, or use the buttons.',
      };
  }
}

export function startSpeechCapture(
  language: AppLanguage,
  callbacks: SpeechCallbacks,
  options: SpeechCaptureOptions = {}
): { stop: () => void; abort: () => void } | null {
  const RecognitionCtor = getSpeechRecognitionConstructor();
  if (!RecognitionCtor) {
    callbacks.onError(
      'unsupported',
      'Live voice is not supported in this browser. Use Chrome/Edge or try the sample/manual transcript mode.'
    );
    return null;
  }

  const silenceFinalizeMs = options.silenceFinalizeMs ?? 2400;
  const initialWaitMs = options.initialWaitMs ?? 12000;

  const recognition = new RecognitionCtor();
  recognition.lang = language;
  // Keep continuous=true so natural pauses between phrases don't cut off the driver
  recognition.continuous = true;
  recognition.interimResults = true;

  let finalTranscript = '';
  let latestCombined = '';
  let manuallyStopped = false;
  let silenceTimer: number | null = null;
  let initialTimer: number | null = null;

  const clearTimers = () => {
    if (silenceTimer !== null) {
      window.clearTimeout(silenceTimer);
      silenceTimer = null;
    }
    if (initialTimer !== null) {
      window.clearTimeout(initialTimer);
      initialTimer = null;
    }
  };

  const resetSilenceTimer = () => {
    if (initialTimer !== null) {
      window.clearTimeout(initialTimer);
      initialTimer = null;
    }
    if (silenceTimer !== null) {
      window.clearTimeout(silenceTimer);
    }
    silenceTimer = window.setTimeout(() => {
      manuallyStopped = true;
      try {
        recognition.stop();
      } catch {
        // Ignore
      }
    }, silenceFinalizeMs);
  };

  // Give the driver up to initialWaitMs to start speaking
  initialTimer = window.setTimeout(() => {
    if (!latestCombined.trim()) {
      manuallyStopped = true;
      try {
        recognition.stop();
      } catch {
        // Ignore
      }
    }
  }, initialWaitMs);

  recognition.onresult = (event: SpeechRecognitionEventLike) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      const text = result[0]?.transcript ?? '';
      if (result.isFinal) {
        finalTranscript += (finalTranscript ? ' ' : '') + text.trim();
      } else {
        interim += text;
      }
    }
    latestCombined = interim
      ? `${finalTranscript} ${interim}`.trim()
      : finalTranscript.trim();

    if (latestCombined) {
      callbacks.onInterim(latestCombined);
      if (finalTranscript) {
        callbacks.onFinal(finalTranscript.trim());
      }
      resetSilenceTimer();
    }
  };

  recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
    clearTimers();
    if (event.error === 'aborted' && manuallyStopped) {
      return;
    }
    const mapped = mapSpeechError(event.error);
    callbacks.onError(mapped.code, mapped.message);
  };

  recognition.onend = () => {
    clearTimers();
    if (latestCombined.trim() && !finalTranscript.trim()) {
      callbacks.onFinal(latestCombined.trim());
    }
    callbacks.onEnd();
  };

  try {
    recognition.start();
  } catch {
    clearTimers();
    callbacks.onError(
      'unknown',
      'Unable to start microphone. Please retry or use manual transcript entry.'
    );
    return null;
  }

  return {
    stop: () => {
      manuallyStopped = true;
      clearTimers();
      try {
        recognition.stop();
      } catch {
        // Ignore
      }
    },
    abort: () => {
      manuallyStopped = true;
      clearTimers();
      try {
        recognition.abort();
      } catch {
        // Ignore
      }
    },
  };
}
