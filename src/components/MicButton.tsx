import React from 'react';

interface MicButtonProps {
  isListening: boolean;
  disabled?: boolean;
  onClick: () => void;
}

export const MicButton: React.FC<MicButtonProps> = ({
  isListening,
  disabled = false,
  onClick,
}) => {
  return (
    <button
      type="button"
      className={`mic-btn ${isListening ? 'is-listening' : ''}`}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={isListening}
    >
      <span aria-hidden="true">{isListening ? '⏹' : '🎤'}</span>
      <span>{isListening ? 'Stop listening' : 'Start voice report'}</span>
    </button>
  );
};
