import { useEffect, useRef, useState } from 'react';
import type {
  AppLanguage,
  DeliveryExceptionReceipt,
  FlowState,
  IncidentCategory,
} from './types';
import { MicButton } from './components/MicButton';
import { ListeningState } from './components/ListeningState';
import { TranscriptReview } from './components/TranscriptReview';
import { ReceiptCard } from './components/ReceiptCard';
import { TicketHistory } from './components/TicketHistory';
import {
  isSpeechRecognitionSupported,
  startSpeechCapture,
} from './voice/speechRecognition';
import { speakText, stopSpeaking } from './voice/speechSynthesis';
import {
  matchClarificationVoiceReply,
  parseIncidentTranscript,
  type ParsedIncident,
} from './logic/intentParser';
import { buildDraftReceipt } from './logic/receiptBuilder';
import {
  captureDeviceGps,
  createDemoLocation,
  createManualLocation,
} from './services/geolocation';
import { fetchExceptions, saveException } from './services/apiClient';

const SAMPLE_TRANSCRIPTS: Record<AppLanguage, string> = {
  'hi-IN':
    'Prestige Gate B pe hoon. Guard gaadi andar nahi jaane de raha. Customer phone nahi utha raha. 10 minute se wait kar raha hoon.',
  'en-IN':
    'I am at Prestige Gate B. Security guard is not allowing vehicle entry and customer is not answering the phone. Waiting for 10 minutes.',
};

function isAffirmativeSave(spoken: string): boolean {
  const norm = spoken.toLowerCase();
  return /\b(haan|ha|han|save|yes|ok|okay|confirm|kar\s*do|kardo)\b/i.test(norm);
}

function isNegativeCancel(spoken: string): boolean {
  const norm = spoken.toLowerCase();
  return /\b(nahi|na|no|cancel|mat\s*karo)\b/i.test(norm);
}

export function App() {
  const [language, setLanguage] = useState<AppLanguage>('hi-IN');
  const [flowState, setFlowState] = useState<FlowState>('ready');
  const [transcript, setTranscript] = useState('');
  const [isSampleTranscript, setIsSampleTranscript] = useState(false);
  const [spokenAck, setSpokenAck] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedIncident | null>(null);
  const [receipt, setReceipt] = useState<DeliveryExceptionReceipt | null>(null);
  const [tickets, setTickets] = useState<DeliveryExceptionReceipt[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isClarificationListening, setIsClarificationListening] =
    useState(false);
  const [isConfirmListening, setIsConfirmListening] = useState(false);

  const captureRef = useRef<{ stop: () => void; abort: () => void } | null>(
    null
  );
  const speechSupported = isSpeechRecognitionSupported();

  useEffect(() => {
    fetchExceptions()
      .then((list) => setTickets(list))
      .catch(() => {
        // Backend may not be running during frontend-only dev
      });
  }, []);

  const handleReset = () => {
    captureRef.current?.abort();
    stopSpeaking();
    setTranscript('');
    setIsSampleTranscript(false);
    setParsed(null);
    setReceipt(null);
    setErrorMsg(null);
    setSpokenAck('');
    setIsClarificationListening(false);
    setIsConfirmListening(false);
    setFlowState('ready');
  };

  const saveReceiptToServer = async (targetReceipt: DeliveryExceptionReceipt) => {
    if (isSaving) return;
    setErrorMsg(null);
    setIsSaving(true);
    try {
      const requestId =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `req-${Date.now()}`;
      const saved = await saveException(targetReceipt, requestId);
      setReceipt(saved);
      setTickets((prev) => [saved, ...prev]);
      setFlowState('saved');
      const ack =
        'Receipt ready hai. This is a RAAHI demo record, not a live platform ticket. Safe drive.';
      setSpokenAck(ack);
      speakText(ack, language);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not save demo receipt. Please retry.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const listenForReceiptConfirmation = (
    draftReceipt: DeliveryExceptionReceipt
  ) => {
    if (!speechSupported) return;
    let latestHeard = '';
    setIsConfirmListening(true);

    const handle = startSpeechCapture(
      language,
      {
        onInterim: (text) => {
          latestHeard = text;
        },
        onFinal: (text) => {
          latestHeard = text;
        },
        onError: () => {
          setIsConfirmListening(false);
        },
        onEnd: () => {
          setIsConfirmListening(false);
          if (!latestHeard) return;
          if (isAffirmativeSave(latestHeard)) {
            void saveReceiptToServer(draftReceipt);
          } else if (isNegativeCancel(latestHeard)) {
            handleReset();
          }
        },
      },
      { silenceFinalizeMs: 1600, initialWaitMs: 12000 }
    );

    if (handle) {
      captureRef.current = handle;
    } else {
      setIsConfirmListening(false);
    }
  };

  const moveToReceiptPreview = (resolvedParsed: ParsedIncident) => {
    const draft = buildDraftReceipt(resolvedParsed, {
      source: 'none',
      label: 'Not captured yet',
    });
    setReceipt(draft);
    setFlowState('receipt_ready');
    const ack =
      language === 'hi-IN'
        ? "Bhaiya, receipt preview ready hai. Save karne ke liye bolein 'Haan, save kar do' ya button dabayein."
        : "Receipt preview is ready. Say 'Yes, save it' or tap Save demo receipt.";
    setSpokenAck(ack);
    speakText(ack, language, () => {
      listenForReceiptConfirmation(draft);
    });
  };

  const applyClarificationAnswer = (
    currentParsed: ParsedIncident,
    value: string
  ) => {
    const updated: ParsedIncident = {
      ...currentParsed,
      extracted: { ...currentParsed.extracted },
      clarification: null,
    };

    if (currentParsed.clarification?.field === 'callAttempts') {
      updated.extracted.callAttempts = Number.parseInt(value, 10);
    } else if (currentParsed.clarification?.field === 'gateOrBlock') {
      updated.extracted.gateOrBlock = value;
    } else if (currentParsed.clarification?.field === 'categoryChoice') {
      updated.category = value as IncidentCategory;
    }

    setParsed(updated);
    moveToReceiptPreview(updated);
  };

  const startClarificationVoiceCapture = (currentParsed: ParsedIncident) => {
    if (!currentParsed.clarification || !speechSupported) return;
    setErrorMsg(null);
    let latestHeard = '';
    setIsClarificationListening(true);

    const handle = startSpeechCapture(
      language,
      {
        onInterim: (text) => {
          latestHeard = text;
        },
        onFinal: (text) => {
          latestHeard = text;
        },
        onError: (_code, message) => {
          setIsClarificationListening(false);
          setErrorMsg(`${message} You can tap one of the large buttons below.`);
        },
        onEnd: () => {
          setIsClarificationListening(false);
          if (!currentParsed.clarification) return;
          const matched = matchClarificationVoiceReply(
            currentParsed.clarification,
            latestHeard
          );
          if (matched) {
            applyClarificationAnswer(currentParsed, matched);
          } else if (latestHeard) {
            setErrorMsg(
              `Heard "${latestHeard}" — please tap one of the large buttons below or try voice again.`
            );
          }
        },
      },
      { silenceFinalizeMs: 1600, initialWaitMs: 12000 }
    );

    if (handle) {
      captureRef.current = handle;
    } else {
      setIsClarificationListening(false);
    }
  };

  const analyzeTranscript = (textToParse: string) => {
    setErrorMsg(null);
    setFlowState('processing');
    const result = parseIncidentTranscript(textToParse);
    setParsed(result);

    if (result.clarification) {
      setFlowState('clarification');
      setSpokenAck(result.clarification.question);
      speakText(result.clarification.question, language, () => {
        startClarificationVoiceCapture(result);
      });
    } else {
      moveToReceiptPreview(result);
    }
  };

  const handleMicClick = () => {
    setErrorMsg(null);
    if (flowState === 'listening') {
      captureRef.current?.stop();
      return;
    }

    setIsSampleTranscript(false);
    setTranscript('');
    const ack =
      language === 'hi-IN'
        ? 'Namaste bhaiya. I am listening. Tell me what happened.'
        : 'I am listening. Please tell me what happened.';
    setSpokenAck(ack);
    setFlowState('listening');

    let latestTranscript = '';

    const beginCapture = () => {
      const handle = startSpeechCapture(
        language,
        {
          onInterim: (text) => {
            latestTranscript = text;
            setTranscript(text);
          },
          onFinal: (text) => {
            latestTranscript = text;
            setTranscript(text);
          },
          onError: (_code, message) => {
            setErrorMsg(message);
            setFlowState('review_transcript');
          },
          onEnd: () => {
            if (latestTranscript.trim().length > 0) {
              analyzeTranscript(latestTranscript);
            } else {
              setFlowState((prev) =>
                prev === 'listening' ? 'review_transcript' : prev
              );
            }
          },
        },
        { silenceFinalizeMs: 2600, initialWaitMs: 15000 }
      );

      if (handle) {
        captureRef.current = handle;
      }
    };

    speakText(ack, language, beginCapture);
  };

  const handleTrySample = () => {
    setErrorMsg(null);
    captureRef.current?.abort();
    stopSpeaking();
    setTranscript(SAMPLE_TRANSCRIPTS[language]);
    setIsSampleTranscript(true);
    setFlowState('review_transcript');
  };

  const handleCaptureGps = async () => {
    setErrorMsg(null);
    try {
      const loc = await captureDeviceGps();
      setReceipt((prev) => (prev ? { ...prev, location: loc } : prev));
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `${err.message} You can use Manual location or Demo location instead.`
          : 'GPS unavailable. Please use Manual or Demo location.'
      );
    }
  };

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="brand-group">
          <h1 className="brand-title">RAAHI</h1>
          <span className="prototype-badge">Prototype mode</span>
        </div>
        <select
          id="lang-select"
          aria-label="Language"
          className="lang-select"
          value={language}
          onChange={(e) => setLanguage(e.target.value as AppLanguage)}
        >
          <option value="hi-IN">Hindi / Hinglish (demo)</option>
          <option value="en-IN">English (India)</option>
        </select>
      </header>

      <div className="safety-banner" role="note">
        Use only when safely stopped. Do not interact while riding.
      </div>

      <ListeningState state={flowState} spokenAck={spokenAck} />

      {errorMsg && (
        <div className="error-box" role="alert">
          {errorMsg}
        </div>
      )}

      {!speechSupported && flowState === 'ready' && (
        <div className="error-box" role="status">
          Live voice is not supported in this browser. Use Chrome/Edge or tap
          &ldquo;Try sample incident&rdquo; / type your transcript below.
        </div>
      )}

      <main className="main-card">
        <h2 className="card-heading">What happened on this delivery?</h2>

        {(flowState === 'ready' || flowState === 'listening') && (
          <>
            <MicButton
              isListening={flowState === 'listening'}
              onClick={handleMicClick}
            />
            {flowState === 'listening' && transcript && (
              <p className="helper-text">Hearing: {transcript}</p>
            )}
          </>
        )}

        {flowState === 'review_transcript' && (
          <TranscriptReview
            transcript={transcript}
            isSample={isSampleTranscript}
            onChange={setTranscript}
            onRetry={handleReset}
            onContinue={() => analyzeTranscript(transcript)}
          />
        )}

        {flowState === 'clarification' && parsed?.clarification && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <p className="card-heading" style={{ fontSize: '1.1rem' }}>
              {parsed.clarification.question}
            </p>
            <button
              type="button"
              className={`mic-btn ${isClarificationListening ? 'is-listening' : ''}`}
              style={{ minHeight: '58px', fontSize: '1.05rem' }}
              onClick={() => {
                if (isClarificationListening) {
                  captureRef.current?.stop();
                  setIsClarificationListening(false);
                } else {
                  startClarificationVoiceCapture(parsed);
                }
              }}
            >
              <span aria-hidden="true">
                {isClarificationListening ? '⏹' : '🎤'}
              </span>
              <span>
                {isClarificationListening
                  ? 'Listening for your answer...'
                  : 'Answer by voice'}
              </span>
            </button>
            <span className="helper-text">Fallback — or tap an option:</span>
            <div className="btn-row">
              {parsed.clarification.options.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className="btn-primary"
                  onClick={() => applyClarificationAnswer(parsed, opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn-secondary"
              onClick={handleReset}
            >
              Cancel
            </button>
          </div>
        )}

        {(flowState === 'receipt_ready' || flowState === 'saved') && receipt && (
          <>
            {flowState === 'receipt_ready' && isConfirmListening && (
              <div className="helper-text" style={{ color: '#fef08a' }}>
                🎤 Listening for confirmation (say &ldquo;Haan, save kar
                do&rdquo; or tap Save below)...
              </div>
            )}
            <ReceiptCard
              receipt={receipt}
              isSaving={isSaving}
              onUpdateReceipt={(patch) =>
                setReceipt((prev) => (prev ? { ...prev, ...patch } : prev))
              }
              onCaptureGps={handleCaptureGps}
              onSetManualLocation={(landmark) =>
                setReceipt((prev) =>
                  prev
                    ? { ...prev, location: createManualLocation(landmark) }
                    : prev
                )
              }
              onSetDemoLocation={() =>
                setReceipt((prev) =>
                  prev ? { ...prev, location: createDemoLocation() } : prev
                )
              }
              onSave={() => void saveReceiptToServer(receipt)}
              onCancel={handleReset}
            />
          </>
        )}

        {flowState === 'ready' && (
          <div className="sample-row">
            <span>Demo / fallback without mic:</span>
            <button
              type="button"
              className="btn-secondary"
              onClick={handleTrySample}
            >
              Try sample incident
            </button>
          </div>
        )}
      </main>

      <TicketHistory
        tickets={tickets}
        onSelectTicket={(ticket) => {
          setReceipt(ticket);
          setFlowState('saved');
          setErrorMsg(null);
        }}
      />

      <footer className="trust-note">
        RAAHI Prototype — saves local demo tickets only. Not connected to any
        live delivery platform.
      </footer>
    </div>
  );
}

export default App;
