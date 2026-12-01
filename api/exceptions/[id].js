import {
  readAllExceptions,
  writeAllExceptions,
} from '../../server/storage/jsonStore.js';

export default function handler(req, res) {
  const { id } = req.query;

  if (req.method === 'GET') {
    const found = readAllExceptions().find((item) => item.ticketId === id);
    if (!found) {
      return res.status(404).json({ error: 'Demo ticket not found.' });
    }
    return res.status(200).json(found);
  }

  if (req.method === 'DELETE') {
    const existing = readAllExceptions();
    const filtered = existing.filter((item) => item.ticketId !== id);
    if (filtered.length === existing.length) {
      return res.status(404).json({ error: 'Demo ticket not found.' });
    }
    writeAllExceptions(filtered);
    return res.status(200).json({ deleted: id });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
