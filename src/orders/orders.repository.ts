import { Injectable } from '@nestjs/common';
import { Order } from './order.types';

export const ORDER_REPOSITORY = Symbol('ORDER_REPOSITORY');

export interface OrderRepository {
  all(): Order[];
  byId(id: number): Order | undefined;
  save(order: Order): Order;
}

@Injectable()
export class InMemoryOrderRepository implements OrderRepository {
  private readonly store = new Map<number, Order>();

  all(): Order[] {
    return Array.from(this.store.values());
  }

  byId(id: number): Order | undefined {
    return this.store.get(id);
  }

  save(order: Order): Order {
    this.store.set(order.id, order);
    return order;
  }
}
