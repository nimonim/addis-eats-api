import { Injectable } from '@nestjs/common';
import { Dish } from './dish.types';
import { DISHES_SEED } from './dishes.seed';

export const DISH_REPOSITORY = Symbol('DISH_REPOSITORY');

export interface DishRepository {
  all(): Dish[];
  byId(id: number): Dish | undefined;
  byRestaurantId(restaurantId: number): Dish[];
  save(d: Dish): Dish;
}

@Injectable()
export class InMemoryDishRepository implements DishRepository {
  private readonly store = new Map<number, Dish>();

  constructor() {
    for (const dish of DISHES_SEED) {
      this.store.set(dish.id, { ...dish });
    }
  }

  all(): Dish[] {
    return Array.from(this.store.values());
  }

  byId(id: number): Dish | undefined {
    return this.store.get(id);
  }

  byRestaurantId(restaurantId: number): Dish[] {
    return this.all().filter((dish) => dish.restaurantId === restaurantId);
  }

  save(d: Dish): Dish {
    this.store.set(d.id, d);
    return d;
  }
}
