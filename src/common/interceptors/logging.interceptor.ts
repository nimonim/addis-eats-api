import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Request } from 'express';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { Observable, tap } from 'rxjs';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(
    @InjectPinoLogger(LoggingInterceptor.name)
    private readonly logger: PinoLogger,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<Request>();
    const startedAt = Date.now();

    return next.handle().pipe(
      tap({
        next: () => {
          this.logger.debug(
            {
              method: request.method,
              path: request.originalUrl || request.url,
              durationMs: Date.now() - startedAt,
            },
            'Request completed via LoggingInterceptor',
          );
        },
        error: () => {
          this.logger.debug(
            {
              method: request.method,
              path: request.originalUrl || request.url,
              durationMs: Date.now() - startedAt,
            },
            'Request failed via LoggingInterceptor',
          );
        },
      }),
    );
  }
}
