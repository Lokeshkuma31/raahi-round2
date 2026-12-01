import type { DeliveryExceptionReceipt, LocationEvidence } from '../types';
import type { ParsedIncident } from './intentParser';
import { CATEGORY_LABELS } from './phraseMap';

export function buildSupportMessage(parsed: ParsedIncident): string {
  const mainLabel = CATEGORY_LABELS[parsed.category].toLowerCase();
  const secondaryLabel = parsed.secondaryCategory
    ? ` and ${CATEGORY_LABELS[parsed.secondaryCategory].toLowerCase()}`
    : '';
  const gatePart = parsed.extracted.gateOrBlock
    ? ` at ${parsed.extracted.gateOrBlock}`
    : '';
  return `Please review the ${mainLabel}${secondaryLabel} delay${gatePart} for this delivery.`;
}

export function buildDraftReceipt(
  parsed: ParsedIncident,
  location: LocationEvidence
): DeliveryExceptionReceipt {
  return {
    category: parsed.category,
    secondaryCategory: parsed.secondaryCategory,
    rawTranscript: parsed.rawTranscript,
    summary: parsed.summary,
    reportedAt: new Date().toISOString(),
    location,
    callAttempts: parsed.extracted.callAttempts,
    waitDuration: parsed.extracted.waitDuration,
    gateOrBlock: parsed.extracted.gateOrBlock,
    supportMessage: buildSupportMessage(parsed),
    status: 'draft',
    platformIntegration: 'none',
  };
}
