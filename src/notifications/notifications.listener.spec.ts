import { Queue } from 'bullmq';
import { PinoLogger } from 'nestjs-pino';
import { OrderStatusChangedEvent } from '../common/events/domain-events';
import { NotificationsListener } from './notifications.listener';

function createLoggerStub(): PinoLogger {
  return {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  } as unknown as PinoLogger;
}

describe('NotificationsListener', () => {
  const event: OrderStatusChangedEvent = {
    orderId: 42,
    from: 'PENDING',
    to: 'PREPARING',
    customerId: 1,
    courierId: null,
  };

  it('enqueues order-status job with deterministic jobId order-status:${orderId}:${to}', async () => {
    const addMock = jest.fn().mockResolvedValue({ id: 'order-status:42:PREPARING' });
    const queue = { add: addMock, on: jest.fn() } as unknown as Queue<OrderStatusChangedEvent>;
    const listener = new NotificationsListener(createLoggerStub(), queue);

    await listener.handleOrderStatusChanged(event);

    expect(addMock).toHaveBeenCalledTimes(1);
    expect(addMock).toHaveBeenCalledWith(
      'order-status-changed',
      event,
      expect.objectContaining({
        jobId: 'order-status:42:PREPARING',
      }),
    );
  });

  it('logs warning without throwing if queue enqueue fails when Redis is offline', async () => {
    const logger = createLoggerStub();
    const queue = {
      add: jest.fn().mockRejectedValue(new Error('Connection is closed')),
      on: jest.fn(),
    } as unknown as Queue<OrderStatusChangedEvent>;
    const listener = new NotificationsListener(logger, queue);

    await expect(
      listener.handleOrderStatusChanged(event),
    ).resolves.toBeUndefined();
    expect(logger.warn).toHaveBeenCalled();
  });
});
