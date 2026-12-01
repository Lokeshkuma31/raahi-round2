export type AppLanguage = 'hi-IN' | 'en-IN';

export type FlowState =
  | 'ready'
  | 'listening'
  | 'processing'
  | 'review_transcript'
  | 'clarification'
  | 'receipt_ready'
  | 'saved';

export type IncidentCategory =
  | 'ACCESS_DENIED'
  | 'CUSTOMER_UNREACHABLE'
  | 'WRONG_PIN_OR_ADDRESS_CHANGED'
  | 'TRAFFIC_OR_WEATHER_DELAY'
  | 'PICKUP_DELAY'
  | 'OTHER';

export type LocationSource = 'device-gps' | 'manual' | 'demo' | 'none';

export interface LocationEvidence {
  source: LocationSource;
  latitude?: number;
  longitude?: number;
  accuracyMeters?: number;
  capturedAt?: string;
  label: string;
}

export interface DeliveryExceptionReceipt {
  ticketId?: string;
  category: IncidentCategory;
  secondaryCategory?: IncidentCategory;
  rawTranscript: string;
  summary: string;
  reportedAt: string;
  location: LocationEvidence;
  callAttempts?: number;
  waitDuration?: string;
  gateOrBlock?: string;
  supportMessage: string;
  status: 'draft' | 'saved-demo';
  platformIntegration: 'none';
}

export const FLOW_STATE_LABELS: Record<FlowState, string> = {
  ready: 'Ready',
  listening: 'Listening',
  processing: 'Processing',
  review_transcript: 'Review transcript',
  clarification: 'Clarification',
  receipt_ready: 'Receipt ready',
  saved: 'Saved',
};
