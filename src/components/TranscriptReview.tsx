import React from 'react';

interface TranscriptReviewProps {
  transcript: string;
  isSample: boolean;
  onChange: (value: string) => void;
  onRetry: () => void;
  onContinue: () => void;
}

export const TranscriptReview: React.FC<TranscriptReviewProps> = ({
  transcript,
  isSample,
  onChange,
  onRetry,
  onContinue,
}) => {
  const canContinue = transcript.trim().length > 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <label htmlFor="transcript-input" className="helper-text">
        {isSample
          ? 'Sample / manual transcript (demo/fallback — not a microphone recording):'
          : 'Recognised transcript (you can edit any misheard words):'}
      </label>
      <textarea
        id="transcript-input"
        className="field-textarea"
        value={transcript}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Describe what happened (e.g. Gate B pe guard rok raha hai, customer phone nahi utha raha)..."
      />
      <div className="btn-row">
        <button type="button" className="btn-secondary" onClick={onRetry}>
          Retry
        </button>
        <button
          type="button"
          className="btn-primary"
          disabled={!canContinue}
          onClick={onContinue}
        >
          Continue
        </button>
      </div>
    </div>
  );
};
