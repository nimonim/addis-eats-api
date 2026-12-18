import { randomUUID } from 'node:crypto';
import { IncomingMessage } from 'node:http';
import { ConfigService } from '@nestjs/config';
import { Params } from 'nestjs-pino';
import { DestinationStream } from 'pino';
import { Options } from 'pino-http';
import { extractHeaderRequestId } from '../utils/request-id.util';

const requestIds = new WeakMap<IncomingMessage, string>();

export function resolveRequestId(req: IncomingMessage): string {
  const cached = requestIds.get(req);
  if (cached !== undefined) {
    return cached;
  }

  const resolved = extractHeaderRequestId(req) ?? randomUUID();
  requestIds.set(req, resolved);
  return resolved;
}

export function createLoggerOptions(
  configService: ConfigService,
  stream?: DestinationStream,
): Params {
  const level = configService.get<string>('LOG_LEVEL', 'info');
  const nodeEnv = configService.get<string>('NODE_ENV', 'development');
  const isDevelopment = nodeEnv === 'development';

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
