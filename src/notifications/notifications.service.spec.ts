import { ConfigService } from '@nestjs/config';
import { PinoLogger } from 'nestjs-pino';
import { MailTemplateService } from '../mail/mail-template.service';
import { MailerService } from '../mail/mail.types';
import { Order } from '../orders/order.types';
import { InMemoryRestaurantRepository } from '../restaurants/restaurants.repository';
import { NotificationsService } from './notifications.service';

function createLoggerStub(): PinoLogger {
  return {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  } as unknown as PinoLogger;
}

describe('NotificationsService', () => {
  const sampleOrder: Order = {
    id: 42,
    userId: 1,
    restaurantId: 1,
    phone: '+251911223344',
    user: { name: 'Almaz Tadesse', email: 'almaz@example.et' },
    lines: [
      {
        dishId: 1,
        dishName: 'Doro Wat',
        unitPriceSantim: 24000,
        quantity: 1,
        lineTotalSantim: 24000,
      },
    ],
    totalSantim: 24000,
    status: 'PENDING',
    isScheduled: false,
    scheduledFor: null,
    createdAt: new Date(),
  };

  it('sends confirmation email once per order idempotency key', async () => {
    const sendMock = jest.fn().mockResolvedValue(undefined);
    const mailer: MailerService = { send: sendMock };
    const config = new ConfigService({
      WEB_ORIGIN: 'http://localhost:3000',
      APP_URL: 'http://localhost:3000',
    });
    const service = new NotificationsService(
      createLoggerStub(),
      mailer,
      new MailTemplateService(config),
      new InMemoryRestaurantRepository(),
    );

    service.orderPlaced(sampleOrder);
    service.orderPlaced(sampleOrder);
    await Promise.resolve();

    expect(sendMock).toHaveBeenCalledTimes(1);
    expect(sendMock).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'almaz@example.et',
        idempotencyKey: 'order-confirmed:42',
        subject: 'Order #42 confirmed - Yod Abyssinia (Bole) (240.00 ETB)',
      }),
    );
  });

  it('logs mail delivery failures without throwing to the caller', async () => {
    const logger = createLoggerStub();
    const mailer: MailerService = {
      send: jest.fn().mockRejectedValue(new Error('SMTP timeout')),
    };
    const config = new ConfigService({
      WEB_ORIGIN: 'http://localhost:3000',
    });
    const service = new NotificationsService(
      logger,
      mailer,
      new MailTemplateService(config),
      new InMemoryRestaurantRepository(),
    );

    expect(() => service.orderPlaced(sampleOrder)).not.toThrow();
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(logger.error).toHaveBeenCalled();
  });
});
