import type { DeliveryExceptionReceipt } from '../types';

export async function fetchExceptions(): Promise<DeliveryExceptionReceipt[]> {
  const res = await fetch('/api/exceptions');
  if (!res.ok) {
    throw new Error('Failed to load saved demo receipts.');
  }
  return res.json();
}

export async function saveException(
  receipt: DeliveryExceptionReceipt,
  requestId: string
): Promise<DeliveryExceptionReceipt> {
  const res = await fetch('/api/exceptions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Request-Id': requestId,
    },
    body: JSON.stringify(receipt),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Save failed' }));
    throw new Error(err.error || 'Could not save demo receipt.');
  }

  return res.json();
}

export async function deleteException(ticketId: string): Promise<void> {
  const res = await fetch(`/api/exceptions/${encodeURIComponent(ticketId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    throw new Error('Failed to delete demo receipt.');
  }
}
