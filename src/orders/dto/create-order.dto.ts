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
  @IsInt()
  @IsPositive()
  restaurantId!: number;

  @IsTeleBirrNumber()
  phone!: string;

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => OrderLineDto)
  lines!: OrderLineDto[];

  @IsOptional()
  @IsBoolean()
  isScheduled?: boolean;

  @Type(() => Date)
  @ScheduledNeedsTime()
  scheduledFor?: Date;
}
