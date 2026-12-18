import { PinoLogger } from 'nestjs-pino';
import {
  DishNotOnMenuError,
  InvalidTransitionError,
  OrderDeletionForbiddenError,
  OrderNotFoundError,
  RestaurantClosedError,
  RestaurantNotFoundError,
} from '../common/errors/domain.errors';
import { InMemoryDishRepository } from '../dishes/dishes.repository';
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
  let notifications: { orderPlaced: jest.Mock; orderStatusChanged: jest.Mock };

  const customer1: AuthenticatedUser = {
    id: 1,
    name: 'Almaz Tadesse',
    email: 'almaz@example.et',
    phone: '+251911223344',
    role: 'customer',
  };

  const customer2: AuthenticatedUser = {
    id: 2,
    name: 'Dawit Bekele',
    email: 'dawit@example.et',
    phone: '+251922334455',
    role: 'customer',
  };

  beforeEach(() => {
    notifications = {
      orderPlaced: jest.fn(),
      orderStatusChanged: jest.fn(),
    };
    service = new OrdersService(
      createLoggerStub(),
      new InMemoryOrderRepository(),
      new InMemoryRestaurantRepository(),
      new InMemoryDishRepository(),
      notifications as unknown as NotificationsService,
    );
  });

  it('enforces create guard order: 404 -> 409 -> 422 -> calculate & persist', () => {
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
    ).toThrow(DishNotOnMenuError);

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
    expect(created.status).toBe('PENDING');
    expect(notifications.orderPlaced).toHaveBeenCalledWith(created);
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
      InvalidTransitionError,
    );

    const preparing = service.updateStatus(order.id, 'PREPARING');
    expect(preparing.status).toBe('PREPARING');
    expect(() => service.deleteOrCancel(order.id, customer1)).toThrow(
      OrderDeletionForbiddenError,
    );
  });
});
