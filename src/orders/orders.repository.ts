import { Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readSeedSnapshot } from '../seed/seed-state.store';
import { Order } from './order.types';

export const ORDER_REPOSITORY = Symbol('ORDER_REPOSITORY');

export interface OrderRepository {
  all(): Order[];
  byId(id: number): Order | undefined;
  byIdempotencyKey(key: string): Order | undefined;
  save(order: Order, idempotencyKey?: string): Order;
}

@Injectable()
export class InMemoryOrderRepository implements OrderRepository {
  private readonly store = new Map<number, Order>();
  private readonly idempotencyIndex = new Map<string, number>();

  constructor(@Optional() configService?: ConfigService) {
    const snapshot = readSeedSnapshot(
      configService?.get<string>('SEED_STATE_PATH'),
    );
    if (snapshot) {
      for (const order of snapshot.orders) {
        this.store.set(order.id, { ...order });
      }
    }
  }

  all(): Order[] {
    return Array.from(this.store.values());
  }

  byId(id: number): Order | undefined {
    return this.store.get(id);
  }

  byIdempotencyKey(key: string): Order | undefined {
    const orderId = this.idempotencyIndex.get(key);
    if (orderId === undefined) {
      return undefined;
    }
    return this.store.get(orderId);
  }

  save(order: Order, idempotencyKey?: string): Order {
    this.store.set(order.id, order);
    if (idempotencyKey) {
      this.idempotencyIndex.set(idempotencyKey, order.id);
    }
    return order;
  }
}
