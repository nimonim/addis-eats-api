import { Inject, Injectable, Optional } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import {
  DishNotFoundError,
  InvalidRestaurantReferenceError,
} from '../common/errors/domain.errors';
import {
  DISH_UPDATED_EVENT,
  DishUpdatedEvent,
} from '../common/events/domain-events';
import { Page, PageQueryDto, paginate } from '../common/pagination';
import {
  RESTAURANT_REPOSITORY,
  RestaurantRepository,
} from '../restaurants/restaurants.repository';
import { Dish } from './dish.types';
import { DISH_REPOSITORY, DishRepository } from './dishes.repository';
import { CreateDishDto } from './dto/create-dish.dto';
import { DishDto } from './dto/dish.dto';
import { UpdateDishDto } from './dto/update-dish.dto';

@Injectable()
export class DishesService {
  constructor(
    @InjectPinoLogger(DishesService.name)
    private readonly logger: PinoLogger,
    @Inject(DISH_REPOSITORY)
    private readonly dishRepository: DishRepository,
    @Inject(RESTAURANT_REPOSITORY)
    private readonly restaurantRepository: RestaurantRepository,
    @Optional()
    private readonly eventEmitter?: EventEmitter2,
  ) {}

  findAll(restaurantId?: number): Dish[] {
    const dishes =
      restaurantId !== undefined
        ? this.dishRepository.byRestaurantId(restaurantId)
        : this.dishRepository.all();
    this.logger.info(
      { restaurantId: restaurantId ?? null, count: dishes.length },
      'Fetched dishes',
    );
    return dishes;
  }

  findByRestaurant(restaurantId: number, q: PageQueryDto): Page<DishDto> {
    const dishes = this.dishRepository.byRestaurantId(restaurantId);
    this.logger.info(
      { restaurantId, count: dishes.length, page: q.page ?? 1 },
      'Fetched paginated menu dishes for restaurant',
    );
    return paginate(dishes, q);
  }

  findManyIn(restaurantId: number, dishIds: readonly number[]): Dish[] {
    const idSet = new Set(dishIds);
    return this.dishRepository
      .byRestaurantId(restaurantId)
      .filter((dish) => dish.available !== false && idSet.has(dish.id));
  }

  findOne(id: number): Dish {
    const dish = this.dishRepository.byId(id);
    if (!dish) {
      this.logger.warn({ dishId: id }, 'Dish not found');
      throw new DishNotFoundError(id);
    }
    this.logger.info({ dishId: dish.id }, 'Fetched dish');
    return dish;
  }

  create(dto: CreateDishDto): Dish {
    const restaurant = this.restaurantRepository.byId(dto.restaurantId);
    if (!restaurant) {
      this.logger.warn(
        { restaurantId: dto.restaurantId },
        'Invalid restaurant reference for dish creation',
      );
      throw new InvalidRestaurantReferenceError(dto.restaurantId);
    }

    const existing = this.dishRepository.all();
    const nextId =
      existing.length === 0
        ? 1
        : Math.max(...existing.map((dish) => dish.id)) + 1;

    const dish: Dish = {
      id: nextId,
      restaurantId: dto.restaurantId,
      name: dto.name,
      priceSantim: dto.priceSantim,
      available: true,
    };

    const saved = this.dishRepository.save(dish);
    this.logger.info(
      {
        dishId: saved.id,
        restaurantId: saved.restaurantId,
        priceSantim: saved.priceSantim,
      },
      'Created dish',
    );
    return saved;
  }

  update(dish: Dish, dto: UpdateDishDto): Dish {
    const updated: Dish = {
      ...dish,
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.priceSantim !== undefined
        ? { priceSantim: dto.priceSantim }
        : {}),
      ...(dto.available !== undefined ? { available: dto.available } : {}),
    };

    const saved = this.dishRepository.save(updated);
    const event: DishUpdatedEvent = {
      dishId: saved.id,
      restaurantId: saved.restaurantId,
      priceSantim: saved.priceSantim,
      available: saved.available ?? true,
    };
    this.eventEmitter?.emit(DISH_UPDATED_EVENT, event);
    this.logger.info(
      {
        dishId: saved.id,
        restaurantId: saved.restaurantId,
        priceSantim: saved.priceSantim,
        available: saved.available,
      },
      'Updated dish',
    );
    return saved;
  }
}
