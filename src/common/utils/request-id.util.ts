import { IncomingMessage } from 'node:http';

export function extractHeaderRequestId(req: IncomingMessage): string | null {
  const header = req.headers['x-request-id'];
  if (typeof header === 'string') {
    const trimmed = header.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (Array.isArray(header) && header.length > 0) {
    const first = header[0].trim();
    return first.length > 0 ? first : null;
  }
  return null;
}
