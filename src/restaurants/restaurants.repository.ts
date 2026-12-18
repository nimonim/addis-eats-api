import { Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readSeedSnapshot } from '../seed/seed-state.store';
import { Restaurant } from './restaurant.types';
import { RESTAURANTS_SEED } from './restaurants.seed';

export const RESTAURANT_REPOSITORY = Symbol('RESTAURANT_REPOSITORY');

export interface RestaurantRepository {
  all(): Restaurant[];
  byId(id: number): Restaurant | undefined;
  save(r: Restaurant): Restaurant;
}

@Injectable()
export class InMemoryRestaurantRepository implements RestaurantRepository {
  private readonly store = new Map<number, Restaurant>();

  constructor(@Optional() configService?: ConfigService) {
    const snapshot = readSeedSnapshot(
      configService?.get<string>('SEED_STATE_PATH'),
    );
    const seedList = snapshot?.restaurants ?? RESTAURANTS_SEED;
    for (const restaurant of seedList) {
      this.store.set(restaurant.id, { ...restaurant });
    }
  }

  all(): Restaurant[] {
    return Array.from(this.store.values());
  }

  byId(id: number): Restaurant | undefined {
    return this.store.get(id);
  }

  save(r: Restaurant): Restaurant {
    this.store.set(r.id, r);
    return r;
  }
}
