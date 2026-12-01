import React from 'react';
import { FLOW_STATE_LABELS } from '../types';
import type { FlowState } from '../types';

interface ListeningStateProps {
  state: FlowState;
  spokenAck?: string;
}

export const ListeningState: React.FC<ListeningStateProps> = ({
  state,
  spokenAck,
}) => {
  const dotClass =
    state === 'listening'
      ? 'status-dot listening'
      : state === 'processing'
        ? 'status-dot processing'
        : 'status-dot';

  return (
    <div className="status-bar" role="status" aria-live="polite">
      <div className="status-pill">
        <span className={dotClass} aria-hidden="true" />
        <span>Status: {FLOW_STATE_LABELS[state]}</span>
      </div>
      {spokenAck ? <span className="helper-text">{spokenAck}</span> : null}
    </div>
  );
};
