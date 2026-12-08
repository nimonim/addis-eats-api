import { Injectable } from '@nestjs/common';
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
