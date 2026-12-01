import React from 'react';
import type { DeliveryExceptionReceipt, IncidentCategory } from '../types';
import { CATEGORY_LABELS } from '../logic/phraseMap';

interface ReceiptCardProps {
  receipt: DeliveryExceptionReceipt;
  isSaving: boolean;
  onUpdateReceipt: (patch: Partial<DeliveryExceptionReceipt>) => void;
  onCaptureGps: () => void;
  onSetManualLocation: (landmark: string) => void;
  onSetDemoLocation: () => void;
  onSave: () => void;
  onCancel: () => void;
}

export const ReceiptCard: React.FC<ReceiptCardProps> = ({
  receipt,
  isSaving,
  onUpdateReceipt,
  onCaptureGps,
  onSetManualLocation,
  onSetDemoLocation,
  onSave,
  onCancel,
}) => {
  const isSaved = receipt.status === 'saved-demo';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <h3 className="card-heading">
        {isSaved && receipt.ticketId
          ? `Ticket ${receipt.ticketId} — Saved in RAAHI demo`
          : 'Delivery Exception Receipt (Draft)'}
      </h3>

      <div className="helper-text">
        <strong>Status:</strong>{' '}
        {isSaved
          ? 'Saved in RAAHI demo - not sent to your delivery platform'
          : 'Draft - awaiting rider confirmation'}
      </div>

      <div>
        <label htmlFor="receipt-category" className="helper-text">
          Issue category (AI/rule-suggested; rider confirms):
        </label>
        <select
          id="receipt-category"
          className="lang-select"
          style={{ width: '100%', marginTop: '4px' }}
          value={receipt.category}
          disabled={isSaved}
          onChange={(e) =>
            onUpdateReceipt({ category: e.target.value as IncidentCategory })
          }
        >
          {(Object.keys(CATEGORY_LABELS) as IncidentCategory[]).map((cat) => (
            <option key={cat} value={cat}>
              {CATEGORY_LABELS[cat]}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="receipt-summary" className="helper-text">
          Summary (rider-reviewed):
        </label>
        <textarea
          id="receipt-summary"
          className="field-textarea"
          style={{ minHeight: '72px', marginTop: '4px' }}
          value={receipt.summary}
          disabled={isSaved}
          onChange={(e) => onUpdateReceipt({ summary: e.target.value })}
        />
      </div>

      <div className="helper-text">
        <strong>Call attempts:</strong>{' '}
        {receipt.callAttempts !== undefined
          ? `${receipt.callAttempts} (Worker-reported)`
          : 'Not reported'}
        {' · '}
        <strong>Wait duration:</strong>{' '}
        {receipt.waitDuration ? `${receipt.waitDuration} (Worker-reported)` : 'Not reported'}
      </div>

      <div
        style={{
          padding: '10px',
          borderRadius: '10px',
          background: 'rgba(15, 23, 42, 0.6)',
          border: '1px solid var(--border)',
        }}
      >
        <div className="helper-text">
          <strong>Location evidence:</strong> {receipt.location.label} (
          {receipt.location.source})
        </div>
        {receipt.location.latitude !== undefined &&
          receipt.location.longitude !== undefined && (
            <div className="helper-text">
              Coords: {receipt.location.latitude}, {receipt.location.longitude}
              {receipt.location.accuracyMeters !== undefined
                ? ` (±${receipt.location.accuracyMeters}m)`
                : ''}
              {' · '}Device GPS shows where the device was when reported, not
              proof of cause.
            </div>
          )}
        {!isSaved && (
          <div className="btn-row" style={{ marginTop: '8px' }}>
            <button
              type="button"
              className="btn-secondary"
              onClick={onCaptureGps}
            >
              Capture my current location
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                const landmark = window.prompt(
                  'Enter landmark (e.g. Prestige Gate B):',
                  receipt.gateOrBlock ?? ''
                );
                if (landmark !== null) {
                  onSetManualLocation(landmark);
                }
              }}
            >
              Manual location
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={onSetDemoLocation}
            >
              Demo location
            </button>
          </div>
        )}
      </div>

      <div>
        <label htmlFor="support-draft" className="helper-text">
          Support message (draft only — copy/share manually):
        </label>
        <textarea
          id="support-draft"
          className="field-textarea"
          style={{ minHeight: '72px', marginTop: '4px' }}
          value={receipt.supportMessage}
          disabled={isSaved}
          onChange={(e) => onUpdateReceipt({ supportMessage: e.target.value })}
        />
      </div>

      {!isSaved ? (
        <div className="btn-row">
          <button
            type="button"
            className="btn-secondary"
            onClick={onCancel}
            disabled={isSaving}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={onSave}
            disabled={isSaving}
          >
            {isSaving ? 'Saving...' : 'Save demo receipt'}
          </button>
        </div>
      ) : (
        <div className="btn-row">
          <button type="button" className="btn-primary" onClick={onCancel}>
            Start another report
          </button>
        </div>
      )}
    </div>
  );
};
