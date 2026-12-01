import React from 'react';
import type { DeliveryExceptionReceipt } from '../types';

interface TicketHistoryProps {
  tickets: DeliveryExceptionReceipt[];
  onSelectTicket?: (ticket: DeliveryExceptionReceipt) => void;
}

export const TicketHistory: React.FC<TicketHistoryProps> = ({
  tickets,
  onSelectTicket,
}) => {
  return (
    <section className="history-section" aria-label="Recent reports">
      <h2 className="card-heading">Recent reports</h2>
      {tickets.length === 0 ? (
        <p className="history-empty">
          No demo tickets saved yet. Your saved RAAHI demo receipts will appear
          here.
        </p>
      ) : (
        <div className="btn-row" style={{ flexDirection: 'column' }}>
          {tickets.map((ticket, index) => (
            <button
              key={ticket.ticketId ?? index}
              type="button"
              className="btn-secondary"
              style={{ textAlign: 'left', width: '100%' }}
              onClick={() => onSelectTicket?.(ticket)}
            >
              <strong>{ticket.ticketId ?? 'Draft'}</strong> — {ticket.category}
              <div className="helper-text">{ticket.summary}</div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
};
