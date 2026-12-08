import { Inject, Injectable } from '@nestjs/common';
import {
  DishNotFoundError,
  InvalidRestaurantReferenceError,
} from '../common/errors/domain.errors';
import {
  RESTAURANT_REPOSITORY,
  RestaurantRepository,
} from '../restaurants/restaurants.repository';
import { Dish } from './dish.types';
import { DISH_REPOSITORY, DishRepository } from './dishes.repository';
import { CreateDishDto } from './dto/create-dish.dto';

@Injectable()
export class DishesService {
  constructor(
    @Inject(DISH_REPOSITORY)
    private readonly dishRepository: DishRepository,
    @Inject(RESTAURANT_REPOSITORY)
    private readonly restaurantRepository: RestaurantRepository,
  ) {}

  findAll(restaurantId?: number): Dish[] {
    if (restaurantId !== undefined) {
      return this.dishRepository.byRestaurantId(restaurantId);
    }
    return this.dishRepository.all();
  }

  findOne(id: number): Dish {
    const dish = this.dishRepository.byId(id);
    if (!dish) {
      throw new DishNotFoundError(id);
    }
    return dish;
  }

  create(dto: CreateDishDto): Dish {
    const restaurant = this.restaurantRepository.byId(dto.restaurantId);
    if (!restaurant) {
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
    };

    return this.dishRepository.save(dish);
  }
}
