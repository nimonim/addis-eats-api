import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsPositive,
  ValidateNested,
} from 'class-validator';
import { IsTeleBirrNumber } from '../../common/validators/is-telebirr-number.validator';
import { ScheduledNeedsTime } from '../../common/validators/scheduled-needs-time.validator';
import { OrderLineDto } from './order-line.dto';

export class CreateOrderDto {
  /**
   * Identifier of the restaurant fulfilling the order.
   * @example 1
   */
  @IsInt()
  @IsPositive()
  restaurantId!: number;

  /**
   * Customer TeleBirr phone number in Ethiopian mobile format (09xxxxxxxx or +2519xxxxxxxx).
   * @example "+251911223344"
   */
  @IsTeleBirrNumber()
  phone!: string;

  /**
   * Non-empty list of dish line items for this order.
   */
  @ApiProperty({
    description: 'Non-empty list of dish line items for this order.',
    type: [OrderLineDto],
    example: [
      { dishId: 1, quantity: 2 },
      { dishId: 2, quantity: 1 },
    ],
  })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => OrderLineDto)
  lines!: OrderLineDto[];

  /**
   * Whether the order is scheduled for a future delivery time.
   * @example false
   */
  @ApiPropertyOptional({
    description: 'Whether the order is scheduled for a future delivery time.',
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isScheduled?: boolean;

  /**
   * Future ISO-8601 timestamp for scheduled delivery; required when isScheduled is true.
   * @example "2027-01-01T12:00:00.000Z"
   */
  @ApiPropertyOptional({
    description:
      'Future ISO-8601 timestamp for scheduled delivery; required when isScheduled is true.',
    type: String,
    format: 'date-time',
    example: '2027-01-01T12:00:00.000Z',
  })
  @Type(() => Date)
  @ScheduledNeedsTime()
  scheduledFor?: Date;
}
