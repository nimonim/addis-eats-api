import { Inject, Injectable } from '@nestjs/common';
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
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: OrderRepository,
    @Inject(RESTAURANT_REPOSITORY)
    private readonly restaurantRepository: RestaurantRepository,
    @Inject(DISH_REPOSITORY)
    private readonly dishRepository: DishRepository,
  ) {}

  findAll(): Order[] {
    return this.orderRepository.all();
  }

  findOne(id: number): Order {
    const order = this.orderRepository.byId(id);
    if (!order) {
      throw new OrderNotFoundError(id);
    }
    return order;
  }

  create(dto: CreateOrderDto): Order {
    // 1. Check existence (404)
    const restaurant = this.restaurantRepository.byId(dto.restaurantId);
    if (!restaurant) {
      throw new RestaurantNotFoundError(dto.restaurantId);
    }

    // 2. Check state (409)
    if (!restaurant.isOpen) {
      throw new RestaurantClosedError(restaurant.id);
    }

    // 3. Check relationships (422)
    const resolvedLines: OrderLine[] = [];
    for (const lineDto of dto.lines) {
      const dish = this.dishRepository.byId(lineDto.dishId);
      if (!dish || dish.restaurantId !== restaurant.id) {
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

    return this.orderRepository.save(order);
  }

  updateStatus(id: number, nextStatus: OrderStatus): Order {
    const order = this.findOne(id);
    const allowedTransitions = ORDER_TRANSITIONS[order.status];

    if (!allowedTransitions.includes(nextStatus)) {
      throw new InvalidTransitionError(order.status, nextStatus);
    }

    order.status = nextStatus;
    return this.orderRepository.save(order);
  }
}
