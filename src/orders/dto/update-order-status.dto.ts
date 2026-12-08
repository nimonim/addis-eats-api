import { IsIn } from 'class-validator';
import { ORDER_STATUSES, OrderStatus } from '../order.types';

export class UpdateOrderStatusDto {
  /**
   * Target order status following the allowed state transitions.
   * @example "PREPARING"
   */
  @IsIn(ORDER_STATUSES)
  status!: OrderStatus;
}
