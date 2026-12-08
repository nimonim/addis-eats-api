import { Inject, Injectable } from '@nestjs/common';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import {
  DishNotOnMenuError,
  InvalidTransitionError,
  OrderNotFoundError,
  RestaurantClosedError,
  RestaurantNotFoundError,
} from '../common/errors/domain.errors';
import { DISH_REPOSITORY, DishRepository } from '../dishes/dishes.repository';
import {
  RESTAURANT_REPOSITORY,
  RestaurantRepository,
} from '../restaurants/restaurants.repository';
import { CreateOrderDto } from './dto/create-order.dto';
import {
  ORDER_TRANSITIONS,
  Order,
  OrderLine,
  OrderStatus,
} from './order.types';
import { ORDER_REPOSITORY, OrderRepository } from './orders.repository';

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
  ) {}

  findAll(): Order[] {
    const orders = this.orderRepository.all();
    this.logger.info({ count: orders.length }, 'Fetched orders');
    return orders;
  }

  findOne(id: number): Order {
    const order = this.orderRepository.byId(id);
    if (!order) {
      this.logger.warn({ orderId: id }, 'Order not found');
      throw new OrderNotFoundError(id);
    }
    this.logger.info({ orderId: order.id }, 'Fetched order');
    return order;
  }

  create(dto: CreateOrderDto): Order {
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
        lineTotalSantim: dish.priceSantim * lineDto.quantity,
      });
    }

    // 4. Perform calculation & persistence
    const totalSantim = resolvedLines.reduce(
      (sum, line) => sum + line.lineTotalSantim,
      0,
    );

    const existing = this.orderRepository.all();
    const nextId =
      existing.length === 0
        ? 1
        : Math.max(...existing.map((order) => order.id)) + 1;

    const isScheduled = dto.isScheduled ?? false;
    const order: Order = {
      id: nextId,
      restaurantId: restaurant.id,
      phone: dto.phone,
      lines: resolvedLines,
      totalSantim,
      status: 'PENDING',
      isScheduled,
      scheduledFor: isScheduled ? (dto.scheduledFor ?? null) : null,
      createdAt: new Date(),
    };

    const saved = this.orderRepository.save(order);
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
    return saved;
  }

  updateStatus(id: number, nextStatus: OrderStatus): Order {
    const order = this.findOne(id);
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
    return saved;
  }
}
