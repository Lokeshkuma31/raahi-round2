import { describe, expect, it } from 'vitest';
import {
  matchClarificationVoiceReply,
  parseIncidentTranscript,
} from '../src/logic/intentParser';

describe('parseIncidentTranscript', () => {
  it('detects ACCESS_DENIED + CUSTOMER_UNREACHABLE and requests call attempts', () => {
    const result = parseIncidentTranscript(
      'Guard Gate B pe rok raha hai, customer phone nahi utha raha'
    );
    expect([result.category, result.secondaryCategory]).toContain('ACCESS_DENIED');
    expect([result.category, result.secondaryCategory]).toContain(
      'CUSTOMER_UNREACHABLE'
    );
    expect(result.extracted.gateOrBlock).toBe('Gate B');
    expect(result.clarification?.field).toBe('callAttempts');
  });

  it('detects WRONG_PIN_OR_ADDRESS_CHANGED without inventing coordinates', () => {
    const result = parseIncidentTranscript(
      'Pin galat hai, customer ne naya location WhatsApp kiya'
    );
    expect(result.category).toBe('WRONG_PIN_OR_ADDRESS_CHANGED');
    expect(result.extracted.changedLocationMentioned).toBe(true);
    expect(result.clarification).toBeNull();
  });

  it('extracts call attempts and wait duration when spoken', () => {
    const result = parseIncidentTranscript(
      'Customer phone nahi utha raha, teen baar call kiya, 10 minute se wait kar raha hoon'
    );
    expect(result.category).toBe('CUSTOMER_UNREACHABLE');
    expect(result.extracted.callAttempts).toBe(3);
    expect(result.extracted.waitDuration).toBe('10 minutes');
    expect(result.clarification).toBeNull();
  });

  it('asks a clarification question for empty or ambiguous transcript', () => {
    const empty = parseIncidentTranscript('');
    expect(empty.category).toBe('OTHER');
    expect(empty.confidence).toBe('low');
    expect(empty.clarification?.field).toBe('categoryChoice');

    const unclear = parseIncidentTranscript('Bhaiya problem ho gayi hai');
    expect(unclear.category).toBe('OTHER');
    expect(unclear.clarification?.field).toBe('categoryChoice');
  });

  it('detects TRAFFIC_OR_WEATHER_DELAY and PICKUP_DELAY', () => {
    const traffic = parseIncidentTranscript('Traffic bahut hai, baarish se late ho raha hoon');
    expect(traffic.category).toBe('TRAFFIC_OR_WEATHER_DELAY');

    const pickup = parseIncidentTranscript('Store ne order ready nahi kiya');
    expect(pickup.category).toBe('PICKUP_DELAY');
  });

  it('matches spoken clarification replies for call attempts, gate, and category', () => {
    expect(
      matchClarificationVoiceReply(
        { field: 'callAttempts', question: 'Kitni baar?', options: [] },
        'Teen baar'
      )
    ).toBe('3');
    expect(
      matchClarificationVoiceReply(
        { field: 'gateOrBlock', question: 'Which gate?', options: [] },
        'Gate B'
      )
    ).toBe('Gate B');
    expect(
      matchClarificationVoiceReply(
        { field: 'categoryChoice', question: 'Which issue?', options: [] },
        'Entry issue at gate'
      )
    ).toBe('ACCESS_DENIED');
  });
});
