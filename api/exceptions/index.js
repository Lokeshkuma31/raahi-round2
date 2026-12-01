import {
  nextTicketId,
  readAllExceptions,
  writeAllExceptions,
} from '../../server/storage/jsonStore.js';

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

export default function handler(req, res) {
  if (req.method === 'GET') {
    return res.status(200).json(readAllExceptions());
  }

  if (req.method === 'POST') {
    const body = req.body ?? {};
    if (!ALLOWED_CATEGORIES.has(body.category)) {
      return res.status(400).json({ error: 'Invalid incident category.' });
    }

    const hasTranscript =
      typeof body.rawTranscript === 'string' &&
      body.rawTranscript.trim().length > 0;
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

    writeAllExceptions([savedRecord, ...existing]);
    return res.status(201).json(savedRecord);
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
