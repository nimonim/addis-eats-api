import { IsInt, IsPositive, Max, Min } from 'class-validator';

export class OrderLineDto {
  /**
   * Identifier of the dish being ordered.
   * @example 1
   */
  @IsInt()
  @IsPositive()
  dishId!: number;

  /**
   * Number of portions to order (1 to 20).
   * @example 2
   */
  @IsInt()
  @Min(1)
  @Max(20)
  quantity!: number;
}
