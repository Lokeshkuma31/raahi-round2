import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_DATA_DIR =
  process.env.DATA_DIR || (process.env.VERCEL ? '/tmp/raahi-data' : '/app/data');
const DATA_FILE = path.join(DEFAULT_DATA_DIR, 'exceptions.json');

function ensureStore() {
  if (!fs.existsSync(DEFAULT_DATA_DIR)) {
    fs.mkdirSync(DEFAULT_DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2), 'utf8');
  }
}

export function readAllExceptions() {
  ensureStore();
  const raw = fs.readFileSync(DATA_FILE, 'utf8');
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeAllExceptions(list) {
  ensureStore();
  fs.writeFileSync(DATA_FILE, JSON.stringify(list, null, 2), 'utf8');
}

export function nextTicketId(existing) {
  let maxNum = 0;
  for (const item of existing) {
    if (typeof item.ticketId === 'string') {
      const match = item.ticketId.match(/^RAAHI-(\d+)$/);
      if (match) {
        const n = Number.parseInt(match[1], 10);
        if (n > maxNum) maxNum = n;
      }
    }
  }
  return `RAAHI-${String(maxNum + 1).padStart(4, '0')}`;
}
