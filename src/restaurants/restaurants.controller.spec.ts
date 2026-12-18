import { ConfigService } from '@nestjs/config';
import { PinoLogger } from 'nestjs-pino';
import { RestaurantNotFoundError } from '../common/errors/domain.errors';
import { InMemoryDishRepository } from '../dishes/dishes.repository';
import { DishesService } from '../dishes/dishes.service';
import { RestaurantsController } from './restaurants.controller';
import { InMemoryRestaurantRepository } from './restaurants.repository';
import { RestaurantsService } from './restaurants.service';

function createLoggerStub(): PinoLogger {
  return {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  } as unknown as PinoLogger;
}

describe('RestaurantsController.findDishes', () => {
  let controller: RestaurantsController;

  beforeEach(() => {
    const config = new ConfigService({ SEED_STATE_PATH: './tmp/nonexistent-test-seed.json' });
    const restaurantRepo = new InMemoryRestaurantRepository(config);
    const dishRepo = new InMemoryDishRepository(config);
    const restaurantsService = new RestaurantsService(
      createLoggerStub(),
      restaurantRepo,
    );
    const dishesService = new DishesService(
      createLoggerStub(),
      dishRepo,
      restaurantRepo,
    );
    controller = new RestaurantsController(restaurantsService, dishesService);
  });

  it('returns paginated dishes for an existing restaurant', async () => {
    const page = await controller.findDishes(1, { page: 1, pageSize: 2 });
    expect(page.total).toBe(3);
    expect(page.page).toBe(1);
    expect(page.pageSize).toBe(2);
    expect(page.items).toHaveLength(2);
  });

  it('throws 404 RestaurantNotFoundError when parent restaurant does not exist', async () => {
    await expect(controller.findDishes(999, {})).rejects.toThrow(
      RestaurantNotFoundError,
    );
  });
});
