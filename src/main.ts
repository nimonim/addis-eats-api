import { INestApplication, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import express, { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import {
  AllExceptionsFilter,
  ApiErrorResponse,
} from './common/filters/all-exceptions.filter';
import { setupSwagger } from './swagger.setup';

const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
];

function getAllowedOrigins(): Set<string> {
  const configured = process.env.CORS_ORIGINS?.split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
  if (configured && configured.length > 0) {
    return new Set(configured);
  }
  return new Set(DEFAULT_ALLOWED_ORIGINS);
}

function getHeaderRequestId(req: Request): string | null {
  const header = req.headers['x-request-id'];
  if (typeof header === 'string' && header.trim().length > 0) {
    return header.trim();
  }
  if (Array.isArray(header) && header.length > 0 && header[0].trim().length > 0) {
    return header[0].trim();
  }
  return null;
}

function buildErrorBody(
  statusCode: number,
  message: string,
  req: Request,
): ApiErrorResponse {
  return {
    statusCode,
    message,
    path: req.originalUrl || req.url,
    timestamp: new Date().toISOString(),
    requestId: getHeaderRequestId(req),
  };
}

function createCorsMiddleware() {
  const allowedOrigins = getAllowedOrigins();

  return (req: Request, res: Response, next: NextFunction): void => {
    const originHeader = req.headers.origin;
    if (!originHeader) {
      next();
      return;
    }

    if (!allowedOrigins.has(originHeader)) {
      res
        .status(403)
        .json(buildErrorBody(403, 'Origin not allowed by CORS', req));
      return;
    }

    res.setHeader('Access-Control-Allow-Origin', originHeader);
    res.setHeader('Vary', 'Origin');
    res.setHeader(
      'Access-Control-Allow-Methods',
      'GET,POST,PATCH,PUT,DELETE,OPTIONS',
    );
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type,Authorization,x-api-key,x-request-id,Idempotency-Key',
    );

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    next();
  };
}

function createBodyErrorMiddleware() {
  return (
    err: unknown,
    req: Request,
    res: Response,
    next: NextFunction,
  ): void => {
    if (typeof err === 'object' && err !== null) {
      const record = err as Record<string, unknown>;
      if (
        record.status === 413 ||
        record.statusCode === 413 ||
        record.type === 'entity.too.large'
      ) {
        res
          .status(413)
          .json(buildErrorBody(413, 'Request entity too large', req));
        return;
      }
      if (record.status === 400 || record.type === 'entity.parse.failed') {
        res.status(400).json(buildErrorBody(400, 'Malformed JSON payload', req));
        return;
      }
    }
    next(err);
  };
}

export function configureApp(app: INestApplication): void {
  app.useLogger(app.get(Logger));
  app.use(helmet());
  app.use(createCorsMiddleware());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(createBodyErrorMiddleware());

  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
      stopAtFirstError: false,
      disableErrorMessages: false,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  setupSwagger(app);
}

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
    bodyParser: false,
  });
  configureApp(app);

  if (process.env.EXPORT_OPENAPI === '1') {
    await app.init();
    await app.close();
    return;
  }

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
}

if (require.main === module) {
  void bootstrap();
}
