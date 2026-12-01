import express from 'express';
import {
  nextTicketId,
  readAllExceptions,
  writeAllExceptions,
} from '../storage/jsonStore.js';

const ALLOWED_CATEGORIES = new Set([
  'ACCESS_DENIED',
  'CUSTOMER_UNREACHABLE',
  'WRONG_PIN_OR_ADDRESS_CHANGED',
  'TRAFFIC_OR_WEATHER_DELAY',
  'PICKUP_DELAY',
  'OTHER',
]);

const ALLOWED_LOCATION_SOURCES = new Set([
  'device-gps',
  'manual',
  'demo',
  'none',
]);

const processedRequestIds = new Map();

export const exceptionsRouter = express.Router();

exceptionsRouter.get('/', (_req, res) => {
  const list = readAllExceptions();
  res.json(list);
});

exceptionsRouter.get('/:id', (req, res) => {
  const list = readAllExceptions();
  const found = list.find((item) => item.ticketId === req.params.id);
  if (!found) {
    return res.status(404).json({ error: 'Demo ticket not found.' });
  }
  return res.json(found);
});

exceptionsRouter.post('/', (req, res) => {
  const requestId = req.header('X-Request-Id');
  if (requestId && processedRequestIds.has(requestId)) {
    return res.status(200).json(processedRequestIds.get(requestId));
  }

  const body = req.body ?? {};
  if (!ALLOWED_CATEGORIES.has(body.category)) {
    return res.status(400).json({ error: 'Invalid incident category.' });
  }

  const hasTranscript =
    typeof body.rawTranscript === 'string' && body.rawTranscript.trim().length > 0;
  const hasSummary =
    typeof body.summary === 'string' && body.summary.trim().length > 0;

  if (!hasTranscript && !hasSummary) {
    return res
      .status(400)
      .json({ error: 'Transcript or summary is required.' });
  }

  const locSource = body.location?.source ?? 'none';
  if (!ALLOWED_LOCATION_SOURCES.has(locSource)) {
    return res.status(400).json({ error: 'Invalid location source.' });
  }

  const existing = readAllExceptions();
  const ticketId = nextTicketId(existing);

  const savedRecord = {
    ticketId,
    category: body.category,
    secondaryCategory: ALLOWED_CATEGORIES.has(body.secondaryCategory)
      ? body.secondaryCategory
      : undefined,
    rawTranscript: String(body.rawTranscript ?? '').trim(),
    summary: String(body.summary ?? '').trim(),
    reportedAt: body.reportedAt || new Date().toISOString(),
    location: {
      source: locSource,
      latitude:
        locSource === 'device-gps' || locSource === 'demo'
          ? body.location?.latitude
          : undefined,
      longitude:
        locSource === 'device-gps' || locSource === 'demo'
          ? body.location?.longitude
          : undefined,
      accuracyMeters: body.location?.accuracyMeters,
      capturedAt: body.location?.capturedAt,
      label: String(body.location?.label ?? 'Not captured'),
    },
    callAttempts:
      typeof body.callAttempts === 'number' ? body.callAttempts : undefined,
    waitDuration:
      typeof body.waitDuration === 'string' ? body.waitDuration : undefined,
    gateOrBlock:
      typeof body.gateOrBlock === 'string' ? body.gateOrBlock : undefined,
    supportMessage: String(body.supportMessage ?? '').trim(),
    status: 'saved-demo',
    platformIntegration: 'none',
  };

  const updated = [savedRecord, ...existing];
  writeAllExceptions(updated);

  if (requestId) {
    processedRequestIds.set(requestId, savedRecord);
  }

  return res.status(201).json(savedRecord);
});

exceptionsRouter.delete('/:id', (req, res) => {
  const existing = readAllExceptions();
  const filtered = existing.filter((item) => item.ticketId !== req.params.id);
  if (filtered.length === existing.length) {
    return res.status(404).json({ error: 'Demo ticket not found.' });
  }
  writeAllExceptions(filtered);
  return res.status(200).json({ deleted: req.params.id });
});
