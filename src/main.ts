import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import express, { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { ApiErrorResponse } from './common/filters/all-exceptions.filter';
import { extractHeaderRequestId } from './common/utils/request-id.util';
import { setupSwagger } from './swagger.setup';

function getAllowedOrigins(configService: ConfigService): Set<string> {
  const webOrigin = configService.getOrThrow<string>('WEB_ORIGIN');
  const configured = configService
    .get<string>('CORS_ORIGINS', '')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0 && origin !== '*');

  return new Set([webOrigin, ...configured]);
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
    requestId: extractHeaderRequestId(req),
  };
}

function createCorsMiddleware(configService: ConfigService) {
  const allowedOrigins = getAllowedOrigins(configService);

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
  const configService = app.get(ConfigService);

  app.useLogger(app.get(Logger));
  app.use(helmet());
  app.use(createCorsMiddleware(configService));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(createBodyErrorMiddleware());

  app.setGlobalPrefix('api/v1');
  setupSwagger(app, configService);
}

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
    bodyParser: false,
  });
  configureApp(app);

  const configService = app.get(ConfigService);
  if (configService.get<string>('EXPORT_OPENAPI', '0') === '1') {
    await app.init();
    await app.close();
    return;
  }

  const port = configService.get<number>('PORT', 3000);
  await app.listen(port);
}

if (require.main === module) {
  void bootstrap();
}
