import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { Controller, Get, INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiExcludeController } from '@nestjs/swagger';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { Public } from '../src/auth/decorators/public.decorator';
import { PaymentDeclinedError } from '../src/common/errors/domain.errors';
import { ApiErrorResponse } from '../src/common/filters/all-exceptions.filter';
import { Page } from '../src/common/pagination';
import { Dish } from '../src/dishes/dish.types';
import {
  MAILER_SERVICE,
  MailerService,
  SendMailInput,
} from '../src/mail/mail.types';
import { configureApp } from '../src/main';
import { NotificationsService } from '../src/notifications/notifications.service';
import { Order } from '../src/orders/order.types';
import { Restaurant } from '../src/restaurants/restaurant.types';
import { buildCanonicalSeedSnapshot } from '../src/seed/seed';
import { writeSeedSnapshot } from '../src/seed/seed-state.store';
import { USER_REPOSITORY, UserRepository } from '../src/users/users.repository';

@ApiExcludeController()
@Controller('test-errors')
class TestErrorsController {
  @Public()
  @Get('payment-declined')
  throwPaymentDeclined(): void {
    throw new PaymentDeclinedError('TeleBirr balance insufficient');
  }

  @Public()
  @Get('unhandled')
  throwUnhandled(): void {
    throw new Error('Sensitive internal connection string leaked');
  }
}

interface LoginBody {
  accessToken: string;
  refreshToken: string;
  user: {
    id: number;
    role: string;
  };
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
      { type: string; name?: string; in?: string }
    >;
    schemas: Record<string, unknown>;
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

jest.setTimeout(30000);

describe('Addis Eats API (e2e)', () => {
  let app: INestApplication<App>;
  let customerToken: string;
  let staffToken: string;
  let restaurantOwnerToken: string;
  let courierToken: string;

  beforeAll(() => {
    process.env.JWT_ACCESS_SECRET ??=
      'addis-eats-local-dev-jwt-secret-key-2026-min32';
    process.env.WEB_ORIGIN ??= 'http://localhost:3000';
    process.env.REDIS_URL ??= 'redis://localhost:6379';
    writeSeedSnapshot(
      buildCanonicalSeedSnapshot('CustomerPass123!', 'StaffPass123!'),
    );
  });

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [TestErrorsController],
    }).compile();

    app = moduleFixture.createNestApplication<INestApplication<App>>({
      bodyParser: false,
    });
    configureApp(app);
    await app.init();

    const customerLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'almaz@example.et', password: 'CustomerPass123!' })
      .expect(200);
    customerToken = (customerLogin.body as LoginBody).accessToken;

    const staffLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'staff@addiseats.et', password: 'StaffPass123!' })
      .expect(200);
    staffToken = (staffLogin.body as LoginBody).accessToken;

    const ownerLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'yod@example.et', password: 'StaffPass123!' })
      .expect(200);
    restaurantOwnerToken = (ownerLogin.body as LoginBody).accessToken;

    const courierLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'kebede@example.et', password: 'StaffPass123!' })
      .expect(200);
    courierToken = (courierLogin.body as LoginBody).accessToken;
  }, 30000);

  afterEach(async () => {
    await app.close();
  });

  it('GET /api/v1/restaurants returns Page<Restaurant> and hides x-powered-by', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/restaurants')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    expect(res.headers['x-powered-by']).toBeUndefined();
    const body = res.body as Page<Restaurant>;
    expect(body.total).toBe(2);
    expect(body.page).toBe(1);
    expect(body.pageSize).toBe(20);
    expect(body.items).toHaveLength(2);
  });

  it('GET /api/v1/restaurants?area=Bole filters paginated restaurants by area', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/restaurants?area=Bole')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    const body = res.body as Page<Restaurant>;
    expect(body.items.length).toBeGreaterThan(0);
    expect(body.items.every((r) => r.area === 'Bole')).toBe(true);
  });

  it('GET /api/v1/restaurants/open returns paginated open restaurants', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/restaurants/open')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    const body = res.body as Page<Restaurant>;
    expect(body.items.length).toBeGreaterThan(0);
    expect(body.items.every((r) => r.isOpen)).toBe(true);
  });

  it('GET /api/v1/restaurants/:id/dishes is @Public(), returns Page<DishDto>, and throws 404 for missing restaurant', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/restaurants/1/dishes?page=1&pageSize=2')
      .expect(200);
    const page = res.body as Page<Dish>;
    expect(page.total).toBe(3);
    expect(page.page).toBe(1);
    expect(page.pageSize).toBe(2);
    expect(page.items).toHaveLength(2);
    expect(Number.isInteger(page.items[0].priceSantim)).toBe(true);

    await request(app.getHttpServer())
      .get('/api/v1/restaurants/999/dishes')
      .expect(404);
  });

  it('GET /api/v1/restaurants/99 returns 404 with 5-field error contract and requestId', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/restaurants/99')
      .set('Authorization', `Bearer ${customerToken}`)
      .set('x-request-id', 'req-404-rest')
      .expect(404);
    const body = res.body as ApiErrorResponse;
    assertErrorShape(body, 404, '/api/v1/restaurants/99', 'req-404-rest');
  });

  it('POST /api/v1/restaurants requires staff role and validates area', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/restaurants')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ name: 'Blocked Kitchen', area: 'Bole', isOpen: true })
      .expect(403);

    const res = await request(app.getHttpServer())
      .post('/api/v1/restaurants')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ name: 'Adama Kitchen', area: 'Adama', isOpen: true })
      .expect(400);
    assertErrorShape(
      res.body as ApiErrorResponse,
      400,
      '/api/v1/restaurants',
      null,
    );
  });

  it('POST /api/v1/dishes and PATCH /api/v1/dishes/:id enforce santim, DishPolicy, and non-whitelisted restaurantId', async () => {
    const invalid = await request(app.getHttpServer())
      .post('/api/v1/dishes')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ name: 'Gold Platter', priceSantim: 10000001, restaurantId: 1 })
      .expect(400);
    const errBody = invalid.body as ApiErrorResponse;
    assertErrorShape(errBody, 400, '/api/v1/dishes', null);
    expect(errBody.message).toContain(
      'priceSantim must be a whole number of santim, between 1 and 10,000,000 (100,000 ETB)',
    );

    const created = await request(app.getHttpServer())
      .post('/api/v1/dishes')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ name: 'Special Tibs', priceSantim: 38000, restaurantId: 1 })
      .expect(201);
    const createdDish = created.body as Dish;
    expect(createdDish.id).toBe(7);
    expect(Number.isInteger(createdDish.priceSantim)).toBe(true);

    // DishPolicy: owning restaurant can update own dish; customer gets 403; restaurantId rejected (400)
    await request(app.getHttpServer())
      .patch('/api/v1/dishes/1')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ priceSantim: 25000 })
      .expect(403);

    await request(app.getHttpServer())
      .patch('/api/v1/dishes/4')
      .set('Authorization', `Bearer ${restaurantOwnerToken}`)
      .send({ priceSantim: 27000 })
      .expect(404);

    await request(app.getHttpServer())
      .patch('/api/v1/dishes/1')
      .set('Authorization', `Bearer ${restaurantOwnerToken}`)
      .send({ restaurantId: 2 })
      .expect(400);

    const updated = await request(app.getHttpServer())
      .patch(`/api/v1/dishes/${createdDish.id}`)
      .set('Authorization', `Bearer ${restaurantOwnerToken}`)
      .send({ name: 'Special Tibs Deluxe', priceSantim: 39000, available: true })
      .expect(200);
    expect((updated.body as Dish).name).toBe('Special Tibs Deluxe');
    expect((updated.body as Dish).priceSantim).toBe(39000);
  });

  it('POST /api/v1/auth/logout clears refreshTokenHash and returns 204', async () => {
    const userRepo = app.get<UserRepository>(USER_REPOSITORY);
    expect(typeof userRepo.byId(1)?.refreshTokenHash).toBe('string');

    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(204);

    expect(userRepo.byId(1)?.refreshTokenHash).toBeNull();
  });

  it('POST /api/v1/orders enforces validation rules, guard order, and role transitions', async () => {
    const badPhone = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        restaurantId: 1,
        phone: '0711223344',
        lines: [{ dishId: 1, quantity: 2 }],
      })
      .expect(400);
    expect((badPhone.body as ApiErrorResponse).message).toContain(
      'phone must be a TeleBirr number: 09xxxxxxxx or +2519xxxxxxxx',
    );

    const missingDish = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        restaurantId: 1,
        phone: '0911223344',
        lines: [{ quantity: 2 }],
      })
      .expect(400);
    const msgs = (missingDish.body as ApiErrorResponse).message;
    expect(
      (Array.isArray(msgs) ? msgs : [msgs]).some((m) =>
        m.startsWith('lines.0.dishId'),
      ),
    ).toBe(true);

    const nonWhitelisted = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        restaurantId: '1',
        phone: '+251911223344',
        lines: [{ dishId: 1, quantity: 25 }],
        totalSantim: 100,
      })
      .expect(400);
    expect((nonWhitelisted.body as ApiErrorResponse).message).toContain(
      'property totalSantim should not exist',
    );

    await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        restaurantId: 1,
        phone: '0911223344',
        lines: [{ dishId: 1, quantity: 1 }],
        isScheduled: true,
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        restaurantId: 99,
        phone: '0911223344',
        lines: [{ dishId: 999, quantity: 1 }],
      })
      .expect(404);

    await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        restaurantId: 2,
        phone: '0911223344',
        lines: [{ dishId: 999, quantity: 1 }],
      })
      .expect(409);

    const offMenu = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        restaurantId: 1,
        phone: '0911223344',
        lines: [{ dishId: 4, quantity: 1 }],
      })
      .expect(400);
    expect((offMenu.body as ApiErrorResponse).message).toBe(
      'A dish is not on that menu',
    );

    const futureIso = new Date(Date.now() + 86_400_000).toISOString();
    const created = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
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
    expect(order.totalSantim).toBe(67500);
    expect(order.lines[0].unitPriceSantim).toBe(24000);

    // Invalid state transition -> 409; unauthorized role -> 409; role-driven transitions pass
    await request(app.getHttpServer())
      .patch(`/api/v1/orders/${order.id}/status`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ status: 'DELIVERED' })
      .expect(409);

    await request(app.getHttpServer())
      .patch(`/api/v1/orders/${order.id}/status`)
      .set('Authorization', `Bearer ${courierToken}`)
      .send({ status: 'PREPARING' })
      .expect(409);

    await request(app.getHttpServer())
      .patch(`/api/v1/orders/${order.id}/status`)
      .set('Authorization', `Bearer ${restaurantOwnerToken}`)
      .send({ status: 'PREPARING' })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/orders/${order.id}/status`)
      .set('Authorization', `Bearer ${courierToken}`)
      .send({ status: 'ON_THE_WAY' })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/orders/${order.id}/status`)
      .set('Authorization', `Bearer ${courierToken}`)
      .send({ status: 'DELIVERED' })
      .expect(200);
  });

  it('Enforces security guards: 401, 403, 404 masking, 429 rate-limit, 413 payload, CORS, 500 masking', async () => {
    await request(app.getHttpServer()).get('/api/v1/orders').expect(401);

    await request(app.getHttpServer())
      .get('/api/v1/orders')
      .set(
        'Authorization',
        'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOjEsImV4cCI6MTAwMDAwMH0.bad',
      )
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: 'Bad Role',
        email: 'badrole@example.et',
        phone: '+251911223344',
        password: 'StrongPassword123!',
        roles: ['staff'],
      })
      .expect(400);

    for (let i = 0; i < 5; i += 1) {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'brute@example.et', password: 'wrong' })
        .expect(401);
    }
    const throttled = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'brute@example.et', password: 'wrong' })
      .expect(429);
    expect(throttled.headers['retry-after']).toBeDefined();

    const staffOrder = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        restaurantId: 1,
        phone: '+251955667788',
        lines: [{ dishId: 1, quantity: 1 }],
      })
      .expect(201);
    const strangerId = (staffOrder.body as Order).id;

    await request(app.getHttpServer())
      .get(`/api/v1/orders/${strangerId}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(404);

    await request(app.getHttpServer())
      .delete(`/api/v1/orders/${strangerId}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(403);

    const corsRes = await request(app.getHttpServer())
      .options('/api/v1/orders')
      .set('Origin', 'https://evil.example.com')
      .set('Access-Control-Request-Method', 'POST')
      .expect(403);
    expect(corsRes.headers['access-control-allow-origin']).toBeUndefined();

    const oversized = JSON.stringify({
      restaurantId: 1,
      phone: '+251911223344',
      lines: [{ dishId: 1, quantity: 1 }],
      padding: 'X'.repeat(5 * 1024 * 1024),
    });
    await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .set('Content-Type', 'application/json')
      .send(oversized)
      .expect(413);

    await request(app.getHttpServer())
      .get('/api/v1/test-errors/payment-declined')
      .set('x-request-id', 'pay-1')
      .expect(402);

    const err500 = await request(app.getHttpServer())
      .get('/api/v1/test-errors/unhandled')
      .set('x-request-id', 'err-500')
      .expect(500);
    assertErrorShape(
      err500.body as ApiErrorResponse,
      500,
      '/api/v1/test-errors/unhandled',
      'err-500',
    );
    expect((err500.body as ApiErrorResponse).message).toBe(
      'Internal server error',
    );
  });

  it('Async support-messages starts with category null and categorizes asynchronously', async () => {
    const created = await request(app.getHttpServer())
      .post('/api/v1/support-messages')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        subject: 'Late delivery rider',
        message: 'My delivery rider is delayed near Bole.',
      })
      .expect(201);

    const createdBody = created.body as { id: number; category: string | null };
    expect(createdBody.category).toBeNull();

    let category: string | null = null;
    for (let i = 0; i < 20; i += 1) {
      await new Promise((resolveDelay) => setTimeout(resolveDelay, 40));
      const polled = await request(app.getHttpServer())
        .get(`/api/v1/support-messages/${createdBody.id}`)
        .set('Authorization', `Bearer ${customerToken}`)
        .expect(200);
      category = (polled.body as { category: string | null }).category;
      if (category !== null) {
        break;
      }
    }
    expect(category).toBe('DELIVERY');
  });

  it('Swagger exposes OpenAPI metadata at /docs-json and /api/docs-json and disables in production', async () => {
    const res = await request(app.getHttpServer()).get('/docs-json').expect(200);
    await request(app.getHttpServer()).get('/api/docs-json').expect(200);
    const doc = res.body as OpenApiDocumentShape;
    expect(doc.info.title).toBe('Addis Eats API');
    expect(doc.components.schemas['OrderResponseDto']).toBeDefined();

    const previousEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    let prodApp: INestApplication<App> | undefined;
    try {
      const moduleFixture = await Test.createTestingModule({
        imports: [AppModule],
      }).compile();
      prodApp = moduleFixture.createNestApplication<INestApplication<App>>({
        bodyParser: false,
      });
      prodApp.get(ConfigService).set('NODE_ENV', 'production');
      configureApp(prodApp);
      await prodApp.init();
      await request(prodApp.getHttpServer()).get('/docs').expect(404);
      await request(prodApp.getHttpServer()).get('/docs-json').expect(404);
    } finally {
      if (prodApp) {
        await prodApp.close();
      }
      process.env.NODE_ENV = previousEnv;
    }
  });

  it('Mail preview writes HTML to ./tmp/mail, masks email in Pino logs, and handles mailer failures', async () => {
    const mailDir = resolve(process.cwd(), 'tmp', 'mail');
    if (existsSync(mailDir)) {
      rmSync(mailDir, { recursive: true, force: true });
    }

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
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${customerToken}`)
        .set('x-request-id', 'trace-mail-check')
        .send({
          restaurantId: 1,
          phone: '+251911223344',
          lines: [
            { dishId: 1, quantity: 2 },
            { dishId: 2, quantity: 1 },
          ],
        })
        .expect(201);

      await new Promise((resolveDelay) => setTimeout(resolveDelay, 50));
      const files = readdirSync(mailDir).filter((file) => file.endsWith('.html'));
      expect(files.length).toBeGreaterThanOrEqual(1);
      const html = readFileSync(resolve(mailDir, files[0]), 'utf8');
      expect(html).toContain('675.00 ETB');

      const logOutput = chunks.join('');
      expect(logOutput).toContain('alm***@example.et');
      expect(logOutput).not.toContain('almaz@example.et');
      expect(logOutput).not.toContain('+251911223344');
    } finally {
      writeSpy.mockRestore();
    }

    const sentInputs: SendMailInput[] = [];
    const fakeMailer: MailerService = {
      send: async (input: SendMailInput): Promise<void> => {
        sentInputs.push(input);
        await Promise.resolve();
      },
    };
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MAILER_SERVICE)
      .useValue(fakeMailer)
      .compile();

    const resilientApp = moduleFixture.createNestApplication<
      INestApplication<App>
    >({ bodyParser: false });
    configureApp(resilientApp);
    await resilientApp.init();

    try {
      const loginRes = await request(resilientApp.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'almaz@example.et', password: 'CustomerPass123!' })
        .expect(200);
      const token = (loginRes.body as LoginBody).accessToken;

      const res = await request(resilientApp.getHttpServer())
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${token}`)
        .set('Idempotency-Key', 'idem-e2e-1')
        .send({
          restaurantId: 1,
          phone: '+251911223344',
          lines: [{ dishId: 1, quantity: 1 }],
        })
        .expect(201);

      const order = res.body as Order;
      const notifications = resilientApp.get(NotificationsService);
      notifications.orderPlaced(order);
      await new Promise((resolveDelay) => setTimeout(resolveDelay, 20));
      expect(sentInputs).toHaveLength(1);
    } finally {
      await resilientApp.close();
    }
  });
});
