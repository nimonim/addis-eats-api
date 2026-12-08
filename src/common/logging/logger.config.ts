import { randomUUID } from 'node:crypto';
import { IncomingMessage } from 'node:http';
import { Params } from 'nestjs-pino';
import { DestinationStream } from 'pino';
import { Options } from 'pino-http';

const requestIds = new WeakMap<IncomingMessage, string>();

export function resolveRequestId(req: IncomingMessage): string {
  const cached = requestIds.get(req);
  if (cached !== undefined) {
    return cached;
  }

  const header = req.headers['x-request-id'];
  let extracted: string | undefined;

  if (typeof header === 'string') {
    const trimmed = header.trim();
    if (trimmed.length > 0) {
      extracted = trimmed;
    }
  } else if (Array.isArray(header) && header.length > 0) {
    const first = header[0].trim();
    if (first.length > 0) {
      extracted = first;
    }
  }

  const resolved = extracted ?? randomUUID();
  requestIds.set(req, resolved);
  return resolved;
}

export function createLoggerOptions(stream?: DestinationStream): Params {
  const level = process.env.LOG_LEVEL?.trim() || 'info';
  const isDevelopment = process.env.NODE_ENV === 'development';

  const pinoHttpOptions: Options = {
    level,
    genReqId: (req: IncomingMessage): string => resolveRequestId(req),
    customProps: (req: IncomingMessage): Record<string, string> => ({
      requestId: resolveRequestId(req),
    }),
    redact: {
      paths: [
        'req.headers.authorization',
        "req.headers['x-api-key']",
        'req.body.password',
        '*.phone',
        'phone',
        'req.body.phone',
        '*.email',
        'email',
        'req.body.email',
      ],
      censor: '[redacted]',
    },
    transport:
      !stream && isDevelopment
        ? {
            target: 'pino-pretty',
            options: {
              singleLine: true,
              colorize: true,
            },
          }
        : undefined,
  };

  return {
    pinoHttp: stream ? [pinoHttpOptions, stream] : pinoHttpOptions,
  };
}
