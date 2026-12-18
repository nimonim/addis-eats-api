import { Inject, Injectable } from '@nestjs/common';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import {
  DishNotOnMenuError,
  InvalidTransitionError,
  OrderDeletionForbiddenError,
  OrderNotFoundError,
  RestaurantClosedError,
  RestaurantNotFoundError,
} from '../common/errors/domain.errors';
import {
  calculateLineTotalSantim,
  calculateOrderTotalSantim,
} from '../common/utils/money.util';
import { DISH_REPOSITORY, DishRepository } from '../dishes/dishes.repository';
import { NotificationsService } from '../notifications/notifications.service';
import { Restaurant } from '../restaurants/restaurant.types';
import {
  RESTAURANT_REPOSITORY,
  RestaurantRepository,
} from '../restaurants/restaurants.repository';
import { AuthenticatedUser } from '../users/user.types';
import { CreateOrderDto } from './dto/create-order.dto';
import {
  ORDER_TRANSITIONS,
  Order,
  OrderLine,
  OrderStatus,
  OrderUser,
} from './order.types';
import { ORDER_REPOSITORY, OrderRepository } from './orders.repository';

const CUSTOMER_DIRECTORY: Record<string, OrderUser> = {
  '+251911223344': { name: 'Almaz Tadesse', email: 'almaz@example.et' },
  '0911223344': { name: 'Almaz Tadesse', email: 'almaz@example.et' },
  '+251922334455': { name: 'Dawit Bekele', email: 'dawit@example.et' },
  '0922334455': { name: 'Dawit Bekele', email: 'dawit@example.et' },
};

@Injectable()
export class OrdersService {
  constructor(
    @InjectPinoLogger(OrdersService.name)
    private readonly logger: PinoLogger,
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: OrderRepository,
    @Inject(RESTAURANT_REPOSITORY)
    private readonly restaurantRepository: RestaurantRepository,
    @Inject(DISH_REPOSITORY)
    private readonly dishRepository: DishRepository,
    private readonly notificationsService: NotificationsService,
  ) {}

  findAll(currentUser?: AuthenticatedUser): Order[] {
    const allOrders = this.orderRepository.all();
    const visible =
      currentUser && currentUser.role === 'customer'
        ? allOrders.filter((order) => order.userId === currentUser.id)
        : allOrders;
    this.logger.info({ count: visible.length }, 'Fetched orders');
    return visible;
  }

  findOne(id: number, currentUser?: AuthenticatedUser): Order {
    const order = this.orderRepository.byId(id);
    if (!order) {
      this.logger.warn({ orderId: id }, 'Order not found');
      throw new OrderNotFoundError(id);
    }
    if (
      currentUser &&
      currentUser.role === 'customer' &&
      order.userId !== currentUser.id
    ) {
      this.logger.warn(
        { orderId: id, requesterId: currentUser.id },
        'Masked cross-customer order read as 404',
      );
      throw new OrderNotFoundError(id);
    }
    this.logger.info({ orderId: order.id }, 'Fetched order');
    return order;
  }

  create(
    dto: CreateOrderDto,
    idempotencyKey?: string,
    currentUser?: AuthenticatedUser,
  ): Order {
    const trimmedKey = idempotencyKey?.trim();
    if (trimmedKey) {
      const existingByKey = this.orderRepository.byIdempotencyKey(trimmedKey);
      if (existingByKey) {
        this.logger.info(
          { orderId: existingByKey.id, idempotencyKey: trimmedKey },
          'Returning existing order for idempotency key',
        );
        this.notificationsService.orderPlaced(existingByKey);
        return existingByKey;
      }
    }

    // 1. Check existence (404)
    const restaurant = this.restaurantRepository.byId(dto.restaurantId);
    if (!restaurant) {
      this.logger.warn(
        { restaurantId: dto.restaurantId },
        'Order rejected: restaurant not found',
      );
      throw new RestaurantNotFoundError(dto.restaurantId);
    }

    // 2. Check state (409)
    if (!restaurant.isOpen) {
      this.logger.warn(
        { restaurantId: restaurant.id },
        'Order rejected: restaurant is closed',
      );
      throw new RestaurantClosedError(restaurant.id);
    }

    // 3. Check relationships (422)
    const resolvedLines: OrderLine[] = [];
    for (const lineDto of dto.lines) {
      const dish = this.dishRepository.byId(lineDto.dishId);
      if (!dish || dish.restaurantId !== restaurant.id) {
        this.logger.warn(
          { dishId: lineDto.dishId, restaurantId: restaurant.id },
          'Order rejected: dish not on restaurant menu',
        );
        throw new DishNotOnMenuError(lineDto.dishId, restaurant.id);
      }

      resolvedLines.push({
        dishId: dish.id,
        dishName: dish.name,
        unitPriceSantim: dish.priceSantim,
        quantity: lineDto.quantity,
        lineTotalSantim: calculateLineTotalSantim(
          dish.priceSantim,
          lineDto.quantity,
        ),
      });
    }

    // 4. Perform calculation & persistence
    const totalSantim = calculateOrderTotalSantim(
      resolvedLines.map((line) => line.lineTotalSantim),
    );

    const existing = this.orderRepository.all();
    const nextId =
      existing.length === 0
        ? 1
        : Math.max(...existing.map((order) => order.id)) + 1;

    const isScheduled = dto.isScheduled ?? false;
    const order: Order = {
      id: nextId,
      userId: currentUser?.id,
      restaurantId: restaurant.id,
      phone: dto.phone,
      user: this.resolveOrderUser(dto.phone, restaurant, currentUser),
      lines: resolvedLines,
      totalSantim,
      status: 'PENDING',
      isScheduled,
      scheduledFor: isScheduled ? (dto.scheduledFor ?? null) : null,
      createdAt: new Date(),
    };

    const saved = this.orderRepository.save(order, trimmedKey || undefined);
    this.logger.info(
      {
        orderId: saved.id,
        restaurantId: saved.restaurantId,
        phone: saved.phone,
        totalSantim: saved.totalSantim,
        lineCount: saved.lines.length,
      },
      'Created order',
    );

    this.notificationsService.orderPlaced(saved);

    return saved;
  }

  updateStatus(
    id: number,
    nextStatus: OrderStatus,
    currentUser?: AuthenticatedUser,
  ): Order {
    const order = this.findOne(id, currentUser);
    const previousStatus = order.status;
    const allowedTransitions = ORDER_TRANSITIONS[previousStatus];

    if (!allowedTransitions.includes(nextStatus)) {
      this.logger.warn(
        { orderId: id, fromStatus: previousStatus, toStatus: nextStatus },
        'Invalid order status transition',
      );
      throw new InvalidTransitionError(previousStatus, nextStatus);
    }

    order.status = nextStatus;
    const saved = this.orderRepository.save(order);
    this.logger.info(
      { orderId: saved.id, fromStatus: previousStatus, toStatus: saved.status },
      'Updated order status',
    );

    this.notificationsService.orderStatusChanged(saved, saved.status);

    return saved;
  }

  deleteOrCancel(id: number, currentUser?: AuthenticatedUser): Order {
    const order = this.orderRepository.byId(id);
    if (!order) {
      this.logger.warn({ orderId: id }, 'Order not found for delete');
      throw new OrderNotFoundError(id);
    }

    if (currentUser && currentUser.role === 'customer') {
      if (order.userId !== currentUser.id) {
        this.logger.warn(
          { orderId: id, requesterId: currentUser.id },
          'Customer forbidden from deleting another user order',
        );
        throw new OrderDeletionForbiddenError(
          'Customers cannot delete this order',
        );
      }
      if (order.status !== 'PENDING') {
        this.logger.warn(
          { orderId: id, status: order.status },
          'Customer forbidden from deleting non-PENDING order',
        );
        throw new OrderDeletionForbiddenError(
          'Customers can only cancel orders while PENDING',
        );
      }
    }

    return this.updateStatus(id, 'CANCELLED', currentUser);
  }

  private resolveOrderUser(
    phone: string,
    restaurant: Restaurant,
    currentUser?: AuthenticatedUser,
  ): OrderUser {
    if (currentUser) {
      return { name: currentUser.name, email: currentUser.email };
    }
    const matched = CUSTOMER_DIRECTORY[phone];
    if (matched) {
      return matched;
    }
    return {
      name: 'Addis Eats Customer',
      email: restaurant.ownerEmail ?? 'customer@example.et',
    };
  }
}
