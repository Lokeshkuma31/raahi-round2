import type { IncidentCategory } from '../types';
import { CATEGORY_LABELS, PHRASE_MAP } from './phraseMap';

export type ConfidenceBand = 'high' | 'medium' | 'low';

export interface ClarificationPrompt {
  field: 'callAttempts' | 'gateOrBlock' | 'categoryChoice';
  question: string;
  options: Array<{ label: string; value: string }>;
}

export interface ParsedIncident {
  category: IncidentCategory;
  secondaryCategory?: IncidentCategory;
  summary: string;
  rawTranscript: string;
  extracted: {
    gateOrBlock?: string;
    callAttempts?: number;
    waitDuration?: string;
    changedLocationMentioned?: boolean;
  };
  confidence: ConfidenceBand;
  missingFields: string[];
  clarification: ClarificationPrompt | null;
}

const WORD_NUMBERS: Record<string, number> = {
  ek: 1,
  one: 1,
  do: 2,
  two: 2,
  teen: 3,
  three: 3,
  char: 4,
  chaar: 4,
  four: 4,
  paanch: 5,
  panch: 5,
  five: 5,
};

function extractCallAttempts(text: string): number | undefined {
  const digitMatch = text.match(/(\d+)\s*(?:baar|bar|times|calls?|attempts?)/i);
  if (digitMatch) {
    const num = Number.parseInt(digitMatch[1], 10);
    if (Number.isFinite(num) && num >= 0 && num <= 50) return num;
  }

  const wordMatch = text.match(
    /\b(ek|one|do|two|teen|three|char|chaar|four|paanch|panch|five)\s*(?:baar|bar|times|calls?|attempts?)\b/i
  );
  if (wordMatch) {
    return WORD_NUMBERS[wordMatch[1].toLowerCase()];
  }
  return undefined;
}

function extractWaitDuration(text: string): string | undefined {
  const match = text.match(/(\d+)\s*(?:min(?:ute|utes)?|mins?|ghanta|hours?)/i);
  if (match) {
    return `${match[1]} minutes`;
  }
  return undefined;
}

function extractGateOrBlock(text: string): string | undefined {
  const gateMatch = text.match(/\b(gate\s*[a-z0-9]+|block\s*[a-z0-9]+|tower\s*[a-z0-9]+)\b/i);
  if (gateMatch) {
    return gateMatch[1].replace(/\s+/g, ' ').trim();
  }
  return undefined;
}

export function parseIncidentTranscript(rawTranscript: string): ParsedIncident {
  const trimmed = rawTranscript.trim();
  const normalized = trimmed.toLowerCase();

  if (!trimmed) {
    return {
      category: 'OTHER',
      summary: 'No incident details provided yet.',
      rawTranscript,
      extracted: {},
      confidence: 'low',
      missingFields: ['incident_description'],
      clarification: {
        field: 'categoryChoice',
        question: 'Is this an entry issue or customer not reachable?',
        options: [
          { label: 'Access denied at gate', value: 'ACCESS_DENIED' },
          { label: 'Customer not reachable', value: 'CUSTOMER_UNREACHABLE' },
        ],
      },
    };
  }

  const scores: Array<{ category: Exclude<IncidentCategory, 'OTHER'>; score: number }> = [];

  for (const [cat, phrases] of Object.entries(PHRASE_MAP) as Array<
    [Exclude<IncidentCategory, 'OTHER'>, string[]]
  >) {
    let score = 0;
    for (const phrase of phrases) {
      if (normalized.includes(phrase)) {
        // Longer phrases carry more signal than single-word fallbacks
        score += phrase.includes(' ') ? 3 : 1;
      }
    }
    if (score > 0) {
      scores.push({ category: cat, score });
    }
  }

  scores.sort((a, b) => b.score - a.score);

  const primary: IncidentCategory = scores[0]?.category ?? 'OTHER';
  const secondary: IncidentCategory | undefined =
    scores[1] && scores[1].score >= 2 ? scores[1].category : undefined;

  const gateOrBlock = extractGateOrBlock(trimmed);
  const callAttempts = extractCallAttempts(trimmed);
  const waitDuration = extractWaitDuration(trimmed);
  const changedLocationMentioned =
    primary === 'WRONG_PIN_OR_ADDRESS_CHANGED' ||
    secondary === 'WRONG_PIN_OR_ADDRESS_CHANGED';

  const missingFields: string[] = [];
  if (
    (primary === 'CUSTOMER_UNREACHABLE' || secondary === 'CUSTOMER_UNREACHABLE') &&
    callAttempts === undefined
  ) {
    missingFields.push('callAttempts');
  }
  if (
    (primary === 'ACCESS_DENIED' || secondary === 'ACCESS_DENIED') &&
    !gateOrBlock
  ) {
    missingFields.push('gateOrBlock');
  }

  let confidence: ConfidenceBand = 'low';
  if (scores[0] && scores[0].score >= 3) {
    confidence = 'high';
  } else if (scores[0] && scores[0].score >= 1) {
    confidence = 'medium';
  }

  let clarification: ClarificationPrompt | null = null;
  if (confidence === 'low') {
    clarification = {
      field: 'categoryChoice',
      question: 'Is this an entry issue or customer not reachable?',
      options: [
        { label: 'Access denied at gate', value: 'ACCESS_DENIED' },
        { label: 'Customer not reachable', value: 'CUSTOMER_UNREACHABLE' },
      ],
    };
  } else if (missingFields.includes('callAttempts')) {
    clarification = {
      field: 'callAttempts',
      question: 'Kitni baar call try kiya? (How many call attempts?)',
      options: [
        { label: '1 baar', value: '1' },
        { label: '2 baar', value: '2' },
        { label: '3 baar', value: '3' },
        { label: '4+ baar', value: '4' },
      ],
    };
  } else if (missingFields.includes('gateOrBlock')) {
    clarification = {
      field: 'gateOrBlock',
      question: 'Kaunse gate ya block par roka gaya? (Which gate or block?)',
      options: [
        { label: 'Gate A', value: 'Gate A' },
        { label: 'Gate B', value: 'Gate B' },
        { label: 'Main Gate', value: 'Main Gate' },
      ],
    };
  }

  const parts: string[] = [];
  if (primary === 'ACCESS_DENIED') {
    parts.push(
      gateOrBlock
        ? `Rider reports vehicle entry denied at ${gateOrBlock}`
        : 'Rider reports entry denied at delivery location'
    );
  } else {
    parts.push(`Rider reports ${CATEGORY_LABELS[primary].toLowerCase()}`);
  }

  if (secondary) {
    parts.push(CATEGORY_LABELS[secondary].toLowerCase());
  }
  if (waitDuration) {
    parts.push(`waited ${waitDuration}`);
  }

  return {
    category: primary,
    secondaryCategory: secondary,
    summary: `${parts.join('; ')}.`,
    rawTranscript,
    extracted: {
      gateOrBlock,
      callAttempts,
      waitDuration,
      changedLocationMentioned: changedLocationMentioned || undefined,
    },
    confidence,
    missingFields,
    clarification,
  };
}

export function matchClarificationVoiceReply(
  clarification: ClarificationPrompt,
  spokenText: string
): string | null {
  const norm = spokenText.toLowerCase().trim();
  if (!norm) return null;

  if (clarification.field === 'callAttempts') {
    const digitMatch = norm.match(/\b(\d+)\b/);
    if (digitMatch) {
      const n = Number.parseInt(digitMatch[1], 10);
      if (n >= 1 && n <= 50) return String(n);
    }
    for (const [word, num] of Object.entries(WORD_NUMBERS)) {
      if (new RegExp(`\\b${word}\\b`, 'i').test(norm)) {
        return String(num);
      }
    }
    return null;
  }

  if (clarification.field === 'gateOrBlock') {
    const gate = extractGateOrBlock(spokenText);
    if (gate) return gate;
    if (norm.includes('main')) return 'Main Gate';
    return null;
  }

  if (clarification.field === 'categoryChoice') {
    if (
      norm.includes('entry') ||
      norm.includes('gate') ||
      norm.includes('access') ||
      norm.includes('guard') ||
      norm.includes('andar')
    ) {
      return 'ACCESS_DENIED';
    }
    if (
      norm.includes('customer') ||
      norm.includes('phone') ||
      norm.includes('call') ||
      norm.includes('reachable') ||
      norm.includes('answer')
    ) {
      return 'CUSTOMER_UNREACHABLE';
    }
  }

  return null;
}
