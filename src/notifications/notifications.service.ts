import { Inject, Injectable } from '@nestjs/common';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import {
  MailTemplateService,
  RenderedEmail,
} from '../mail/mail-template.service';
import { MAILER_SERVICE, MailerService, maskEmail } from '../mail/mail.types';
import { Order } from '../orders/order.types';
import { Restaurant } from '../restaurants/restaurant.types';
import {
  RESTAURANT_REPOSITORY,
  RestaurantRepository,
} from '../restaurants/restaurants.repository';

interface ResolvedOrderMeta {
  readonly customerName: string;
  readonly restaurantName: string;
  readonly deliveryArea: string;
  readonly recipient: string;
}

@Injectable()
export class NotificationsService {
  private readonly sentKeys = new Set<string>();

  constructor(
    @InjectPinoLogger(NotificationsService.name)
    private readonly logger: PinoLogger,
    @Inject(MAILER_SERVICE)
    private readonly mailer: MailerService,
    private readonly templateService: MailTemplateService,
    @Inject(RESTAURANT_REPOSITORY)
    private readonly restaurantRepository: RestaurantRepository,
  ) {}

  orderPlaced(order: Order): void {
    const idempotencyKey = `order-confirmed:${order.id}`;
    this.dispatchOrderEmail(order, idempotencyKey, (meta) =>
      this.templateService.renderOrderConfirmed({
        orderId: order.id,
        customerName: meta.customerName,
        restaurantName: meta.restaurantName,
        deliveryArea: meta.deliveryArea,
        lines: order.lines.map((line) => ({
          quantity: line.quantity,
          name: line.dishName,
          lineTotalSantim: line.lineTotalSantim,
        })),
        totalSantim: order.totalSantim,
      }),
    );
  }

  orderStatusChanged(order: Order, newStatus: string): void {
    const idempotencyKey = `order-status:${order.id}:${newStatus}`;
    this.dispatchOrderEmail(order, idempotencyKey, (meta) =>
      this.templateService.renderOrderStatusChanged({
        orderId: order.id,
        customerName: meta.customerName,
        restaurantName: meta.restaurantName,
        newStatus,
      }),
    );
  }

  private resolveOrderMeta(
    order: Order,
    restaurant: Restaurant | undefined,
  ): ResolvedOrderMeta | undefined {
    const recipient = order.user?.email ?? restaurant?.ownerEmail;
    if (!recipient) {
      return undefined;
    }

    return {
      customerName: order.user?.name ?? 'Valued Customer',
      restaurantName: restaurant?.name ?? `Restaurant #${order.restaurantId}`,
      deliveryArea: restaurant?.area ?? 'Addis Ababa',
      recipient,
    };
  }

  private dispatchOrderEmail(
    order: Order,
    idempotencyKey: string,
    render: (meta: ResolvedOrderMeta) => RenderedEmail,
  ): void {
    if (this.sentKeys.has(idempotencyKey)) {
      this.logger.info(
        { orderId: order.id, idempotencyKey },
        'Skipped duplicate order notification',
      );
      return;
    }

    const restaurant = this.restaurantRepository.byId(order.restaurantId);
    const meta = this.resolveOrderMeta(order, restaurant);
    if (!meta) {
      this.logger.warn(
        { orderId: order.id, restaurantId: order.restaurantId, idempotencyKey },
        'Skipped order notification: no recipient email resolved',
      );
      return;
    }

    try {
      const rendered = render(meta);
      this.sentKeys.add(idempotencyKey);

      this.logger.info(
        {
          orderId: order.id,
          to: maskEmail(meta.recipient),
          idempotencyKey,
        },
        'Dispatching order notification email',
      );

      void this.mailer
        .send({
          to: meta.recipient,
          subject: rendered.subject,
          html: rendered.html,
          text: rendered.text,
          idempotencyKey,
        })
        .catch((err: unknown) => {
          this.logger.error(
            {
              err: err instanceof Error ? err.message : String(err),
              orderId: order.id,
              idempotencyKey,
            },
            'Failed to send order notification email',
          );
        });
    } catch (err: unknown) {
      this.logger.error(
        {
          err: err instanceof Error ? err.message : String(err),
          orderId: order.id,
          idempotencyKey,
        },
        'Failed to render order notification email',
      );
    }
  }
}
