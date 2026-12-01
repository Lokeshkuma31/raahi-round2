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

  const captureRef = useRef<{ stop: () => void; abort: () => void } | null>(
    null
  );
  const speechSupported = isSpeechRecognitionSupported();

  useEffect(() => {
    fetchExceptions()
      .then((list) => setTickets(list))
      .catch(() => {
        // Backend may not be running during frontend-only dev; keep empty list
      });
  }, []);

  const handleMicClick = () => {
    setErrorMsg(null);
    if (flowState === 'listening') {
      captureRef.current?.stop();
      setFlowState('review_transcript');
      return;
    }

    setIsSampleTranscript(false);
    setTranscript('');
    const ack =
      language === 'hi-IN'
        ? 'Namaste bhaiya. I am listening. Tell me what happened.'
        : 'I am listening. Please tell me what happened.';
    setSpokenAck(ack);
    speakText(ack, language);
    setFlowState('listening');

    const handle = startSpeechCapture(language, {
      onInterim: (text) => setTranscript(text),
      onFinal: (text) => setTranscript(text),
      onError: (_code, message) => {
        setErrorMsg(message);
        setFlowState('review_transcript');
      },
      onEnd: () => {
        setFlowState((prev) =>
          prev === 'listening' ? 'review_transcript' : prev
        );
      },
    });

    if (handle) {
      captureRef.current = handle;
    }
  };

  const handleTrySample = () => {
    setErrorMsg(null);
    captureRef.current?.abort();
    stopSpeaking();
    setTranscript(SAMPLE_TRANSCRIPTS[language]);
    setIsSampleTranscript(true);
    setFlowState('review_transcript');
  };

  const handleReset = () => {
    captureRef.current?.abort();
    stopSpeaking();
    setTranscript('');
    setIsSampleTranscript(false);
    setParsed(null);
    setReceipt(null);
    setErrorMsg(null);
    setSpokenAck('');
    setFlowState('ready');
  };

  const handleAnalyzeTranscript = () => {
    setErrorMsg(null);
    setFlowState('processing');
    const result = parseIncidentTranscript(transcript);
    setParsed(result);

    if (result.clarification) {
      setSpokenAck(result.clarification.question);
      speakText(result.clarification.question, language);
      setFlowState('clarification');
    } else {
      const draft = buildDraftReceipt(result, {
        source: 'none',
        label: 'Not captured yet',
      });
      setReceipt(draft);
      const ack = 'Bhaiya, receipt preview ready hai. Details check karke save karein.';
      setSpokenAck(ack);
      speakText(ack, language);
      setFlowState('receipt_ready');
    }
  };

  const handleClarificationAnswer = (value: string) => {
    if (!parsed) return;
    const updated: ParsedIncident = {
      ...parsed,
      extracted: { ...parsed.extracted },
      clarification: null,
    };

    if (parsed.clarification?.field === 'callAttempts') {
      updated.extracted.callAttempts = Number.parseInt(value, 10);
    } else if (parsed.clarification?.field === 'gateOrBlock') {
      updated.extracted.gateOrBlock = value;
    } else if (parsed.clarification?.field === 'categoryChoice') {
      updated.category = value as IncidentCategory;
    }

    setParsed(updated);
    const draft = buildDraftReceipt(updated, {
      source: 'none',
      label: 'Not captured yet',
    });
    setReceipt(draft);
    const ack = 'Bhaiya, receipt preview ready hai. Details check karke save karein.';
    setSpokenAck(ack);
    speakText(ack, language);
    setFlowState('receipt_ready');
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

  const handleSaveReceipt = async () => {
    if (!receipt || isSaving) return;
    setErrorMsg(null);
    setIsSaving(true);
    try {
      const requestId =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `req-${Date.now()}`;
      const saved = await saveException(receipt, requestId);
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
            onContinue={handleAnalyzeTranscript}
          />
        )}

        {flowState === 'clarification' && parsed?.clarification && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <p className="card-heading" style={{ fontSize: '1.1rem' }}>
              {parsed.clarification.question}
            </p>
            <div className="btn-row">
              {parsed.clarification.options.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className="btn-primary"
                  onClick={() => handleClarificationAnswer(opt.value)}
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
          <ReceiptCard
            receipt={receipt}
            isSaving={isSaving}
            onUpdateReceipt={(patch) =>
              setReceipt((prev) => (prev ? { ...prev, ...patch } : prev))
            }
            onCaptureGps={handleCaptureGps}
            onSetManualLocation={(landmark) =>
              setReceipt((prev) =>
                prev ? { ...prev, location: createManualLocation(landmark) } : prev
              )
            }
            onSetDemoLocation={() =>
              setReceipt((prev) =>
                prev ? { ...prev, location: createDemoLocation() } : prev
              )
            }
            onSave={handleSaveReceipt}
            onCancel={handleReset}
          />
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
