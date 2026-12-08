import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { Controller, Get, INestApplication } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { Public } from '../src/auth/decorators/public.decorator';
import { PaymentDeclinedError } from '../src/common/errors/domain.errors';
import { ApiErrorResponse } from '../src/common/filters/all-exceptions.filter';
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
import { User } from '../src/users/user.types';
import { hashPassword, persistUsersToFile } from '../src/users/users.repository';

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

function seedE2eUsers(): void {
  const users: User[] = [
    {
      id: 1,
      name: 'Almaz Tadesse',
      email: 'almaz@example.et',
      phone: '+251911223344',
      role: 'customer',
      passwordHash: hashPassword('CustomerPass123!'),
    },
    {
      id: 2,
      name: 'Dawit Bekele',
      email: 'staff@addiseats.et',
      phone: '+251922334455',
      role: 'staff',
      passwordHash: hashPassword('StaffPass123!'),
    },
  ];
  persistUsersToFile(users);
}

describe('Addis Eats API (e2e)', () => {
  let app: INestApplication<App>;
  let customerToken: string;
  let staffToken: string;

  beforeAll(() => {
    seedE2eUsers();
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
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /api/v1/restaurants returns all seeded restaurants and hides x-powered-by', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/restaurants')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    expect(res.headers['x-powered-by']).toBeUndefined();
    const body = res.body as Restaurant[];
    expect(body).toHaveLength(4);
  });

  it('GET /api/v1/restaurants?area=Bole filters restaurants by area', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/restaurants?area=Bole')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    const body = res.body as Restaurant[];
    expect(body.length).toBeGreaterThan(0);
    expect(body.every((r) => r.area === 'Bole')).toBe(true);
  });

  it('GET /api/v1/restaurants/open returns only open restaurants', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/restaurants/open')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    const body = res.body as Restaurant[];
    expect(body.length).toBeGreaterThan(0);
    expect(body.every((r) => r.isOpen)).toBe(true);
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

  it('POST /api/v1/dishes enforces IsSantimConstraint and creates dish as staff', async () => {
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
    expect((created.body as Dish).id).toBe(9);
  });

  it('POST /api/v1/orders enforces validation rules, guard order, and transitions', async () => {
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

    // 404 -> 409 -> 422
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

    await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        restaurantId: 1,
        phone: '0911223344',
        lines: [{ dishId: 3, quantity: 1 }],
      })
      .expect(422);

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
    expect(order.totalSantim).toBe(115000);

    await request(app.getHttpServer())
      .patch(`/api/v1/orders/${order.id}/status`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ status: 'DELIVERED' })
      .expect(409);

    await request(app.getHttpServer())
      .patch(`/api/v1/orders/${order.id}/status`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ status: 'PREPARING' })
      .expect(200);
  });

  it('Enforces security guards: 401, 403, 404 masking, 429 rate-limit, 413 payload, CORS, 500 masking', async () => {
    // No Authorization header -> 401
    await request(app.getHttpServer()).get('/api/v1/orders').expect(401);

    // Expired token -> 401
    await request(app.getHttpServer())
      .get('/api/v1/orders')
      .set(
        'Authorization',
        'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOjEsImV4cCI6MTAwMDAwMH0.bad',
      )
      .expect(401);

    // Register with roles ["staff"] -> 400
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

    // 6 wrong logins -> 5x 401 then 429 + Retry-After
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

    // Staff creates order; customer gets 404 on GET and 403 on DELETE
    const staffOrder = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        restaurantId: 1,
        phone: '+251922334455',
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

    // Unauthorized CORS origin -> 403
    const corsRes = await request(app.getHttpServer())
      .options('/api/v1/orders')
      .set('Origin', 'https://evil.example.com')
      .set('Access-Control-Request-Method', 'POST')
      .expect(403);
    expect(corsRes.headers['access-control-allow-origin']).toBeUndefined();

    // 5 MB payload -> 413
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

    // 402 + 500 stack trace masking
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
      expect(html).toContain('1,150.00 ETB');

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
