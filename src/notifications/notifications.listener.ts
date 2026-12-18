import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, OnModuleDestroy, Optional } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { Queue } from 'bullmq';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import {
  ORDER_STATUS_CHANGED_EVENT,
  OrderStatusChangedEvent,
} from '../common/events/domain-events';

export const ORDER_STATUS_QUEUE = 'order-status';

@Injectable()
export class NotificationsListener implements OnModuleDestroy {
  constructor(
    @InjectPinoLogger(NotificationsListener.name)
    private readonly logger: PinoLogger,
    @Optional()
    @InjectQueue(ORDER_STATUS_QUEUE)
    private readonly orderStatusQueue?: Queue<OrderStatusChangedEvent>,
  ) {
    this.orderStatusQueue?.on('error', (err: Error) => {
      this.logger.warn(
        { err: err.message },
        'Order status queue connection warning',
      );
    });
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.orderStatusQueue) {
      return;
    }
    try {
      await this.orderStatusQueue.client;
    } catch {
      // Allow in-flight Redis connection initialization to settle before BullMQ closes
    }
  }

  @OnEvent(ORDER_STATUS_CHANGED_EVENT)
  async handleOrderStatusChanged(
    event: OrderStatusChangedEvent,
  ): Promise<void> {
    const jobId = `order-status:${event.orderId}:${event.to}`;
    if (!this.orderStatusQueue) {
      this.logger.info(
        { jobId, orderId: event.orderId, to: event.to },
        'Order status queue not registered; skipped enqueue',
      );
      return;
    }

    try {
      await this.orderStatusQueue.add('order-status-changed', event, {
        jobId,
        removeOnComplete: true,
        attempts: 3,
        backoff: { type: 'exponential', delay: 1000 },
      });
      this.logger.info(
        { jobId, orderId: event.orderId, to: event.to },
        'Enqueued order-status job',
      );
    } catch (err: unknown) {
      this.logger.warn(
        {
          jobId,
          orderId: event.orderId,
          err: err instanceof Error ? err.message : String(err),
        },
        'Failed to enqueue order-status job',
      );
    }
  }
}
