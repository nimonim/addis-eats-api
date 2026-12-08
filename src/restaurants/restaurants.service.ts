import { Inject, Injectable } from '@nestjs/common';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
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
    @InjectPinoLogger(RestaurantsService.name)
    private readonly logger: PinoLogger,
    @Inject(RESTAURANT_REPOSITORY)
    private readonly restaurantRepository: RestaurantRepository,
  ) {}

  findAll(area?: Area): Restaurant[] {
    const restaurants = this.restaurantRepository.all();
    const filtered = area
      ? restaurants.filter((restaurant) => restaurant.area === area)
      : restaurants;
    this.logger.info(
      { area: area ?? null, count: filtered.length },
      'Fetched restaurants',
    );
    return filtered;
  }

  findOpen(): Restaurant[] {
    const openRestaurants = this.restaurantRepository
      .all()
      .filter((restaurant) => restaurant.isOpen);
    this.logger.info(
      { count: openRestaurants.length },
      'Fetched open restaurants',
    );
    return openRestaurants;
  }

  findOne(id: number): Restaurant {
    const restaurant = this.restaurantRepository.byId(id);
    if (!restaurant) {
      this.logger.warn({ restaurantId: id }, 'Restaurant not found');
      throw new RestaurantNotFoundError(id);
    }
    this.logger.info({ restaurantId: restaurant.id }, 'Fetched restaurant');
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

    const saved = this.restaurantRepository.save(restaurant);
    this.logger.info(
      { restaurantId: saved.id, area: saved.area, isOpen: saved.isOpen },
      'Created restaurant',
    );
    return saved;
  }
}
