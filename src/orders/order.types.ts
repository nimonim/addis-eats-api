export const ORDER_STATUSES = [
  'PENDING',
  'PREPARING',
  'ON_THE_WAY',
  'DELIVERED',
  'CANCELLED',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING: ['PREPARING', 'CANCELLED'],
  PREPARING: ['ON_THE_WAY', 'CANCELLED'],
  ON_THE_WAY: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

export interface OrderLine {
  readonly dishId: number;
  readonly dishName: string;
  readonly unitPriceSantim: number;
  readonly quantity: number;
  readonly lineTotalSantim: number;
}

export interface OrderUser {
  readonly name: string;
  readonly email: string;
}

export interface Order {
  readonly id: number;
  readonly userId?: number;
  courierId?: number | null;
  readonly restaurantId: number;
  readonly phone: string;
  readonly user?: OrderUser;
  readonly lines: readonly OrderLine[];
  readonly totalSantim: number;
  status: OrderStatus;
  readonly isScheduled: boolean;
  readonly scheduledFor: Date | null;
  readonly createdAt: Date;
}
