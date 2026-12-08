import { Inject, Injectable } from '@nestjs/common';
import { RestaurantNotFoundError } from '../common/errors/domain.errors';
import { CreateRestaurantDto } from './dto/create-restaurant.dto';
import { Area, Restaurant } from './restaurant.types';
import {
  RESTAURANT_REPOSITORY,
  RestaurantRepository,
} from './restaurants.repository';

@Injectable()
export class RestaurantsService {
  constructor(
    @Inject(RESTAURANT_REPOSITORY)
    private readonly restaurantRepository: RestaurantRepository,
  ) {}

  findAll(area?: Area): Restaurant[] {
    const restaurants = this.restaurantRepository.all();
    if (area) {
      return restaurants.filter((restaurant) => restaurant.area === area);
    }
    return restaurants;
  }

  findOpen(): Restaurant[] {
    return this.restaurantRepository
      .all()
      .filter((restaurant) => restaurant.isOpen);
  }

  findOne(id: number): Restaurant {
    const restaurant = this.restaurantRepository.byId(id);
    if (!restaurant) {
      throw new RestaurantNotFoundError(id);
    }
    return restaurant;
  }

  create(dto: CreateRestaurantDto): Restaurant {
    const existing = this.restaurantRepository.all();
    const nextId =
      existing.length === 0
        ? 1
        : Math.max(...existing.map((restaurant) => restaurant.id)) + 1;

    const restaurant: Restaurant = {
      id: nextId,
      name: dto.name,
      area: dto.area,
      isOpen: dto.isOpen ?? true,
    };

    return this.restaurantRepository.save(restaurant);
  }
}
