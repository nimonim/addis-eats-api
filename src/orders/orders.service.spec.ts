import { BadRequestException, ConflictException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PinoLogger } from 'nestjs-pino';
import {
  OrderDeletionForbiddenError,
  OrderNotFoundError,
  RestaurantClosedError,
  RestaurantNotFoundError,
} from '../common/errors/domain.errors';
import {
  DISH_UPDATED_EVENT,
  ORDER_STATUS_CHANGED_EVENT,
} from '../common/events/domain-events';
import { InMemoryDishRepository } from '../dishes/dishes.repository';
import { DishesService } from '../dishes/dishes.service';
import { NotificationsService } from '../notifications/notifications.service';
import { InMemoryRestaurantRepository } from '../restaurants/restaurants.repository';
import { AuthenticatedUser } from '../users/user.types';
import { InMemoryOrderRepository } from './orders.repository';
import { OrdersService } from './orders.service';

function createLoggerStub(): PinoLogger {
  return {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  } as unknown as PinoLogger;
}

describe('OrdersService', () => {
  let service: OrdersService;
  let dishesService: DishesService;
  let dishRepo: InMemoryDishRepository;
  let notifications: { orderPlaced: jest.Mock; orderStatusChanged: jest.Mock };
  let eventEmitter: { emit: jest.Mock };

  const courier1: AuthenticatedUser = {
    id: 3,
    name: 'Kebede Alemu',
    email: 'kebede@example.et',
    phone: '+251933445566',
    role: 'courier',
    roles: ['courier'],
  };

  const restaurantOwner2: AuthenticatedUser = {
    id: 99,
    name: 'Kategna Owner',
    email: 'kategna@example.et',
    phone: '+251966778899',
    role: 'restaurant',
    roles: ['restaurant'],
    restaurantId: 2,
  };

  const customer1: AuthenticatedUser = {
    id: 1,
    name: 'Almaz Tadesse',
    email: 'almaz@example.et',
    phone: '+251911223344',
    role: 'customer',
    roles: ['customer'],
  };

  const customer2: AuthenticatedUser = {
    id: 2,
    name: 'Dawit Bekele',
    email: 'dawit@example.et',
    phone: '+251922334455',
    role: 'customer',
    roles: ['customer'],
  };

  beforeEach(() => {
    notifications = {
      orderPlaced: jest.fn(),
      orderStatusChanged: jest.fn(),
    };
    eventEmitter = { emit: jest.fn() };
    const restaurantRepo = new InMemoryRestaurantRepository();
    dishRepo = new InMemoryDishRepository();
    dishesService = new DishesService(
      createLoggerStub(),
      dishRepo,
      restaurantRepo,
      eventEmitter as unknown as EventEmitter2,
    );
    service = new OrdersService(
      createLoggerStub(),
      new InMemoryOrderRepository(),
      restaurantRepo,
      dishesService,
      notifications as unknown as NotificationsService,
      eventEmitter as unknown as EventEmitter2,
    );
  });

  it('enforces create guard order (404 -> 409 -> 400 menu mismatch) and snapshots unitPriceSantim', () => {
    expect(() =>
      service.create(
        {
          restaurantId: 999,
          phone: '+251911223344',
          lines: [{ dishId: 999, quantity: 1 }],
        },
        undefined,
        customer1,
      ),
    ).toThrow(RestaurantNotFoundError);

    expect(() =>
      service.create(
        {
          restaurantId: 2,
          phone: '+251911223344',
          lines: [{ dishId: 999, quantity: 1 }],
        },
        undefined,
        customer1,
      ),
    ).toThrow(RestaurantClosedError);

    expect(() =>
      service.create(
        {
          restaurantId: 1,
          phone: '+251911223344',
          lines: [{ dishId: 4, quantity: 1 }],
        },
        undefined,
        customer1,
      ),
    ).toThrow(BadRequestException);

    const created = service.create(
      {
        restaurantId: 1,
        phone: '+251911223344',
        lines: [
          { dishId: 1, quantity: 2 },
          { dishId: 3, quantity: 1 },
        ],
      },
      undefined,
      customer1,
    );
    expect(created.totalSantim).toBe(60000);
    expect(created.lines[0].unitPriceSantim).toBe(24000);
    expect(notifications.orderPlaced).toHaveBeenCalledWith(created);

    // Updating catalogue price later must not alter existing order snapshot
    const dish1 = dishRepo.byId(1);
    expect(dish1).toBeDefined();
    if (dish1) {
      dishesService.update(dish1, { priceSantim: 35000 });
      expect(eventEmitter.emit).toHaveBeenCalledWith(DISH_UPDATED_EVENT, {
        dishId: 1,
        restaurantId: 1,
        priceSantim: 35000,
        available: true,
      });
    }
    const fetched = service.findOne(created.id, customer1);
    expect(fetched.lines[0].unitPriceSantim).toBe(24000);
    expect(fetched.totalSantim).toBe(60000);
  });

  it('enforces status transitions and customer ownership rules', () => {
    const order = service.create(
      {
        restaurantId: 1,
        phone: '+251911223344',
        lines: [{ dishId: 1, quantity: 1 }],
      },
      undefined,
      customer1,
    );

    expect(() => service.findOne(order.id, customer2)).toThrow(
      OrderNotFoundError,
    );
    expect(() => service.deleteOrCancel(order.id, customer2)).toThrow(
      OrderDeletionForbiddenError,
    );
    expect(() => service.updateStatus(order.id, 'DELIVERED')).toThrow(
      ConflictException,
    );

    const preparing = service.updateStatus(order.id, 'PREPARING');
    expect(preparing.status).toBe('PREPARING');
    expect(eventEmitter.emit).toHaveBeenCalledWith(ORDER_STATUS_CHANGED_EVENT, {
      orderId: order.id,
      from: 'PENDING',
      to: 'PREPARING',
      customerId: customer1.id,
      courierId: null,
    });
    expect(() => service.findOne(order.id, courier1)).toThrow(
      OrderNotFoundError,
    );
    expect(() => service.findOne(order.id, restaurantOwner2)).toThrow(
      OrderNotFoundError,
    );

    const onTheWay = service.updateStatus(order.id, 'ON_THE_WAY', courier1);
    expect(onTheWay.courierId).toBe(courier1.id);
    expect(service.findOne(order.id, courier1).id).toBe(order.id);
    expect(() => service.deleteOrCancel(order.id, customer1)).toThrow(
      OrderDeletionForbiddenError,
    );
  });
});
