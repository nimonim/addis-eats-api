import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import {
  DishNotFoundError,
  DishNotOnMenuError,
  InvalidRestaurantReferenceError,
  InvalidTransitionError,
  OrderNotFoundError,
  PaymentDeclinedError,
  RestaurantClosedError,
  RestaurantNotFoundError,
} from '../errors/domain.errors';

export interface ApiErrorResponse {
  statusCode: number;
  message: string | string[];
  path: string;
  timestamp: string;
  requestId: string | null;
}

interface TranslatedError {
  statusCode: number;
  message: string | string[];
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === 'string')
  );
}

function isPayloadTooLargeError(exception: unknown): boolean {
  if (typeof exception !== 'object' || exception === null) {
    return false;
  }
  const err = exception as Record<string, unknown>;
  return (
    err.status === HttpStatus.PAYLOAD_TOO_LARGE ||
    err.statusCode === HttpStatus.PAYLOAD_TOO_LARGE ||
    err.type === 'entity.too.large'
  );
}

function extractHttpExceptionMessage(
  exception: HttpException,
): string | string[] {
  const response = exception.getResponse();

  if (typeof response === 'string') {
    return response;
  }

  if (typeof response === 'object' && response !== null && 'message' in response) {
    const candidate = (response as { message?: unknown }).message;
    if (typeof candidate === 'string' || isStringArray(candidate)) {
      return candidate;
    }
  }

  return exception.message;
}

function extractRequestId(request: Request): string | null {
  const header = request.headers['x-request-id'];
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

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();

    const translated = this.translateException(exception);

    if (translated.statusCode >= 500) {
      this.logger.error(
        `Unhandled exception on ${request.method} ${request.originalUrl}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const body: ApiErrorResponse = {
      statusCode: translated.statusCode,
      message: translated.message,
      path: request.originalUrl || request.url,
      timestamp: new Date().toISOString(),
      requestId: extractRequestId(request),
    };

    response.status(translated.statusCode).json(body);
  }

  private translateException(exception: unknown): TranslatedError {
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      if (statusCode >= 500) {
        return {
          statusCode,
          message: 'Internal server error',
        };
      }
      return {
        statusCode,
        message: extractHttpExceptionMessage(exception),
      };
    }

    if (isPayloadTooLargeError(exception)) {
      return {
        statusCode: HttpStatus.PAYLOAD_TOO_LARGE,
        message: 'Request entity too large',
      };
    }

    if (
      exception instanceof OrderNotFoundError ||
      exception instanceof RestaurantNotFoundError ||
      exception instanceof DishNotFoundError
    ) {
      return {
        statusCode: HttpStatus.NOT_FOUND,
        message: exception.message,
      };
    }

    if (
      exception instanceof InvalidTransitionError ||
      exception instanceof RestaurantClosedError
    ) {
      return {
        statusCode: HttpStatus.CONFLICT,
        message: exception.message,
      };
    }

    if (exception instanceof DishNotOnMenuError) {
      return {
        statusCode: HttpStatus.UNPROCESSABLE_ENTITY,
        message: exception.message,
      };
    }

    if (exception instanceof PaymentDeclinedError) {
      return {
        statusCode: HttpStatus.PAYMENT_REQUIRED,
        message: exception.message,
      };
    }

    if (exception instanceof InvalidRestaurantReferenceError) {
      return {
        statusCode: HttpStatus.BAD_REQUEST,
        message: exception.message,
      };
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
    };
  }
}
