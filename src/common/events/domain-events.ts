import { OrderStatus } from '../../orders/order.types';

export const ORDER_STATUS_CHANGED_EVENT = 'order.status.changed';
export const DISH_UPDATED_EVENT = 'dish.updated';

export interface OrderStatusChangedEvent {
  readonly orderId: number;
  readonly from: OrderStatus;
  readonly to: OrderStatus;
  readonly customerId: number | null;
  readonly courierId: number | null;
}

export interface DishUpdatedEvent {
  readonly dishId: number;
  readonly restaurantId: number;
  readonly priceSantim: number;
  readonly available: boolean;
}
