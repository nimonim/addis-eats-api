import { Controller, Get, INestApplication } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PaymentDeclinedError } from '../src/common/errors/domain.errors';
import { ApiErrorResponse } from '../src/common/filters/all-exceptions.filter';
import { Dish } from '../src/dishes/dish.types';
import { configureApp } from '../src/main';
import { Order } from '../src/orders/order.types';
import { Restaurant } from '../src/restaurants/restaurant.types';

@ApiExcludeController()
@Controller('test-errors')
class TestErrorsController {
  @Get('payment-declined')
  throwPaymentDeclined(): void {
    throw new PaymentDeclinedError('TeleBirr balance insufficient');
  }

  @Get('unhandled')
  throwUnhandled(): void {
    throw new Error('Sensitive internal connection string leaked');
  }
}

interface OpenApiDocumentShape {
  info: {
    title: string;
    description: string;
    version: string;
  };
  tags: Array<{ name: string }>;
  components: {
    securitySchemes: Record<
      string,
      { type: string; name: string; in: string }
    >;
  };
  paths: Record<string, Record<string, { summary?: string }>>;
}

function assertErrorShape(
  body: ApiErrorResponse,
  expectedStatus: number,
  expectedPath: string,
  expectedRequestId: string | null,
): void {
  expect(Object.keys(body).sort()).toEqual([
    'message',
    'path',
    'requestId',
    'statusCode',
    'timestamp',
  ]);
  expect(body.statusCode).toBe(expectedStatus);
  expect(body.path).toBe(expectedPath);
  expect(body.requestId).toBe(expectedRequestId);
  expect(Number.isNaN(Date.parse(body.timestamp))).toBe(false);
  expect(JSON.stringify(body)).not.toContain('at ');
}

describe('Addis Eats API (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [TestErrorsController],
    }).compile();

    app = moduleFixture.createNestApplication<INestApplication<App>>();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /api/restaurants returns all seeded restaurants', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/restaurants')
      .expect(200);
    const body = res.body as Restaurant[];
    expect(body).toHaveLength(4);
  });

  it('GET /api/restaurants?area=Bole filters restaurants by area', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/restaurants?area=Bole')
      .expect(200);
    const body = res.body as Restaurant[];
    expect(body.length).toBeGreaterThan(0);
    expect(body.every((r) => r.area === 'Bole')).toBe(true);
  });

  it('GET /api/restaurants/open returns only open restaurants', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/restaurants/open')
      .expect(200);
    const body = res.body as Restaurant[];
    expect(body.length).toBeGreaterThan(0);
    expect(body.every((r) => r.isOpen)).toBe(true);
  });

  it('GET /api/restaurants/99 returns 404 with 5-field error contract and requestId', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/restaurants/99')
      .set('x-request-id', 'req-404-rest')
      .expect(404);
    const body = res.body as ApiErrorResponse;
    assertErrorShape(body, 404, '/api/restaurants/99', 'req-404-rest');
  });

  it('POST /api/restaurants with invalid area returns 400 with requestId null when omitted', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/restaurants')
      .send({
        name: 'Adama Kitchen',
        area: 'Adama',
        isOpen: true,
      })
      .expect(400);
    const body = res.body as ApiErrorResponse;
    assertErrorShape(body, 400, '/api/restaurants', null);
  });

  it('POST /api/dishes rejects priceSantim outside 1..10,000,000 via IsSantimConstraint', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/dishes')
      .send({
        name: 'Gold Platter',
        priceSantim: 10000001,
        restaurantId: 1,
      })
      .expect(400);
    const body = res.body as ApiErrorResponse;
    assertErrorShape(body, 400, '/api/dishes', null);
    expect(body.message).toContain(
      'priceSantim must be a whole number of santim, between 1 and 10,000,000 (100,000 ETB)',
    );
  });

  it('POST /api/dishes creates a dish with valid santim price', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/dishes')
      .send({
        name: 'Special Tibs',
        priceSantim: 38000,
        restaurantId: 1,
      })
      .expect(201);
    const body = res.body as Dish;
    expect(body.id).toBe(9);
  });

  it('POST /api/orders rejects invalid TeleBirr phone number', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        restaurantId: 1,
        phone: '0711223344',
        lines: [{ dishId: 1, quantity: 2 }],
      })
      .expect(400);
    const body = res.body as ApiErrorResponse;
    assertErrorShape(body, 400, '/api/orders', null);
    expect(body.message).toContain(
      'phone must be a TeleBirr number: 09xxxxxxxx or +2519xxxxxxxx',
    );
  });

  it('POST /api/orders rejects missing dishId in nested line targeting lines.0.dishId', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        restaurantId: 1,
        phone: '0911223344',
        lines: [{ quantity: 2 }],
      })
      .expect(400);
    const body = res.body as ApiErrorResponse;
    assertErrorShape(body, 400, '/api/orders', null);
    const messages = Array.isArray(body.message) ? body.message : [body.message];
    expect(messages.some((m) => m.startsWith('lines.0.dishId'))).toBe(true);
  });

  it('POST /api/orders rejects non-whitelisted totalSantim and disables implicit conversion', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        restaurantId: '1',
        phone: '+251911223344',
        lines: [{ dishId: 1, quantity: 25 }],
        totalSantim: 100,
      })
      .expect(400);
    const body = res.body as ApiErrorResponse;
    assertErrorShape(body, 400, '/api/orders', null);
    const messages = Array.isArray(body.message) ? body.message : [body.message];
    expect(messages).toContain('property totalSantim should not exist');
  });

  it('POST /api/orders enforces ScheduledNeedsTime cross-field rule', async () => {
    const missingTime = await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        restaurantId: 1,
        phone: '0911223344',
        lines: [{ dishId: 1, quantity: 1 }],
        isScheduled: true,
      })
      .expect(400);
    assertErrorShape(
      missingTime.body as ApiErrorResponse,
      400,
      '/api/orders',
      null,
    );

    const pastTime = await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        restaurantId: 1,
        phone: '0911223344',
        lines: [{ dishId: 1, quantity: 1 }],
        isScheduled: true,
        scheduledFor: '2020-01-01T00:00:00.000Z',
      })
      .expect(400);
    assertErrorShape(pastTime.body as ApiErrorResponse, 400, '/api/orders', null);
  });

  it('POST /api/orders enforces guard order: 404 -> 409 -> 422 -> calculate', async () => {
    const notFound = await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        restaurantId: 99,
        phone: '0911223344',
        lines: [{ dishId: 999, quantity: 1 }],
      })
      .expect(404);
    assertErrorShape(notFound.body as ApiErrorResponse, 404, '/api/orders', null);

    const closed = await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        restaurantId: 2,
        phone: '0911223344',
        lines: [{ dishId: 999, quantity: 1 }],
      })
      .expect(409);
    assertErrorShape(closed.body as ApiErrorResponse, 409, '/api/orders', null);

    const notOnMenu = await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        restaurantId: 1,
        phone: '0911223344',
        lines: [{ dishId: 3, quantity: 1 }],
      })
      .expect(422);
    assertErrorShape(
      notOnMenu.body as ApiErrorResponse,
      422,
      '/api/orders',
      null,
    );

    const futureIso = new Date(Date.now() + 86_400_000).toISOString();
    const created = await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        restaurantId: 1,
        phone: '+251911223344',
        lines: [
          { dishId: 1, quantity: 2 },
          { dishId: 2, quantity: 1 },
        ],
        isScheduled: true,
        scheduledFor: futureIso,
      })
      .expect(201);
    const order = created.body as Order;
    expect(order.id).toBe(1);
    expect(order.status).toBe('PENDING');
    expect(order.totalSantim).toBe(115000);
  });

  it('PATCH /api/orders/:id/status and POST /api/orders/:id/cancel enforce state transitions', async () => {
    const created = await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        restaurantId: 1,
        phone: '0911223344',
        lines: [{ dishId: 1, quantity: 1 }],
      })
      .expect(201);
    const order = created.body as Order;

    const invalidJump = await request(app.getHttpServer())
      .patch(`/api/orders/${order.id}/status`)
      .send({ status: 'DELIVERED' })
      .expect(409);
    assertErrorShape(
      invalidJump.body as ApiErrorResponse,
      409,
      `/api/orders/${order.id}/status`,
      null,
    );

    await request(app.getHttpServer())
      .patch(`/api/orders/${order.id}/status`)
      .send({ status: 'PREPARING' })
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/api/orders/${order.id}/status`)
      .send({ status: 'ON_THE_WAY' })
      .expect(200);
    const delivered = await request(app.getHttpServer())
      .patch(`/api/orders/${order.id}/status`)
      .send({ status: 'DELIVERED' })
      .expect(200);
    expect((delivered.body as Order).status).toBe('DELIVERED');

    const terminalErr = await request(app.getHttpServer())
      .post(`/api/orders/${order.id}/cancel`)
      .expect(409);
    assertErrorShape(
      terminalErr.body as ApiErrorResponse,
      409,
      `/api/orders/${order.id}/cancel`,
      null,
    );

    const secondOrder = await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        restaurantId: 1,
        phone: '0911223344',
        lines: [{ dishId: 1, quantity: 1 }],
      })
      .expect(201);
    const cancelled = await request(app.getHttpServer())
      .post(`/api/orders/${(secondOrder.body as Order).id}/cancel`)
      .expect(200);
    expect((cancelled.body as Order).status).toBe('CANCELLED');
  });

  it('AllExceptionsFilter maps PaymentDeclinedError to 402 and masks 500 stack traces', async () => {
    const paymentRes = await request(app.getHttpServer())
      .get('/api/test-errors/payment-declined')
      .set('x-request-id', 'pay-1')
      .expect(402);
    assertErrorShape(
      paymentRes.body as ApiErrorResponse,
      402,
      '/api/test-errors/payment-declined',
      'pay-1',
    );

    const serverErrRes = await request(app.getHttpServer())
      .get('/api/test-errors/unhandled')
      .set('x-request-id', 'err-500')
      .expect(500);
    const body = serverErrRes.body as ApiErrorResponse;
    assertErrorShape(body, 500, '/api/test-errors/unhandled', 'err-500');
    expect(body.message).toBe('Internal server error');
    expect(JSON.stringify(body)).not.toContain('Sensitive');
  });

  it('Swagger exposes all 12 endpoints with metadata and x-api-key scheme at /docs-json', async () => {
    const res = await request(app.getHttpServer()).get('/docs-json').expect(200);
    const doc = res.body as OpenApiDocumentShape;

    expect(doc.info.title).toBe('Addis Eats API');
    expect(doc.info.description).toBe(
      'Food delivery for Addis Ababa. Money is in santim; phone numbers are TeleBirr format.',
    );
    expect(doc.info.version).toBe('1.0');
    expect(doc.tags.map((tag) => tag.name)).toEqual([
      'restaurants',
      'dishes',
      'orders',
    ]);
    expect(doc.components.securitySchemes['x-api-key']).toMatchObject({
      type: 'apiKey',
      name: 'x-api-key',
      in: 'header',
    });

    const operations = Object.values(doc.paths).flatMap((pathItem) =>
      Object.values(pathItem),
    );
    expect(operations).toHaveLength(12);
    expect(
      operations.every(
        (op) => typeof op.summary === 'string' && op.summary.length > 0,
      ),
    ).toBe(true);
  });

  it('Swagger /docs is disabled when NODE_ENV === "production"', async () => {
    const previousEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    let prodApp: INestApplication<App> | undefined;

    try {
      const moduleFixture = await Test.createTestingModule({
        imports: [AppModule],
      }).compile();
      prodApp = moduleFixture.createNestApplication<INestApplication<App>>();
      configureApp(prodApp);
      await prodApp.init();

      await request(prodApp.getHttpServer()).get('/docs-json').expect(404);
    } finally {
      if (prodApp) {
        await prodApp.close();
      }
      process.env.NODE_ENV = previousEnv;
    }
  });

  it('Pino logs single-line JSON, propagates requestId, and redacts sensitive fields', async () => {
    const chunks: string[] = [];
    const writeSpy = jest
      .spyOn(process.stdout, 'write')
      .mockImplementation((chunk: string | Uint8Array): boolean => {
        chunks.push(
          typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8'),
        );
        return true;
      });

    try {
      await request(app.getHttpServer())
        .post('/api/orders')
        .set('x-request-id', 'trace-day60-123')
        .set('authorization', 'Bearer super-secret-token')
        .set('x-api-key', 'secret-api-key')
        .send({
          restaurantId: 1,
          phone: '+251911223344',
          lines: [{ dishId: 1, quantity: 1 }],
        })
        .expect(201);

      const rawOutput = chunks.join('');
      const lines = rawOutput
        .trim()
        .split('\n')
        .filter((line) => line.length > 0);

      expect(lines.length).toBeGreaterThanOrEqual(2);
      expect(rawOutput).not.toContain('+251911223344');
      expect(rawOutput).not.toContain('super-secret-token');
      expect(rawOutput).not.toContain('secret-api-key');

      const parsedLogs = lines.map(
        (line) => JSON.parse(line) as Record<string, unknown>,
      );
      const orderLogs = parsedLogs.filter(
        (entry) => entry.requestId === 'trace-day60-123',
      );
      expect(orderLogs.length).toBeGreaterThanOrEqual(2);
      expect(
        orderLogs.some(
          (entry) =>
            entry.context === 'OrdersService' && entry.phone === '[redacted]',
        ),
      ).toBe(true);
    } finally {
      writeSpy.mockRestore();
    }
  });
});
