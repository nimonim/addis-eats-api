import { ApiProperty } from '@nestjs/swagger';
import { ORDER_STATUSES, OrderStatus } from '../order.types';

export class OrderUserResponseDto {
  @ApiProperty({ example: 'Almaz Tadesse' })
  name!: string;

  @ApiProperty({ example: 'almaz@example.et' })
  email!: string;
}

export class OrderLineResponseDto {
  @ApiProperty({ example: 1 })
  dishId!: number;

  @ApiProperty({ example: 'Doro Wat' })
  dishName!: string;

  @ApiProperty({ example: 45000 })
  unitPriceSantim!: number;

  @ApiProperty({ example: 2 })
  quantity!: number;

  @ApiProperty({ example: 90000 })
  lineTotalSantim!: number;
}

export class OrderResponseDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 1, required: false })
  userId?: number;

  @ApiProperty({ type: Number, nullable: true, example: null, required: false })
  courierId?: number | null;

  @ApiProperty({ example: 1 })
  restaurantId!: number;

  @ApiProperty({ example: '+251911223344' })
  phone!: string;

  @ApiProperty({ type: OrderUserResponseDto, required: false })
  user?: OrderUserResponseDto;

  @ApiProperty({ type: [OrderLineResponseDto] })
  lines!: OrderLineResponseDto[];

  @ApiProperty({ example: 115000 })
  totalSantim!: number;

  @ApiProperty({ enum: ORDER_STATUSES, example: 'PENDING' })
  status!: OrderStatus;

  @ApiProperty({ example: false })
  isScheduled!: boolean;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    example: null,
  })
  scheduledFor!: Date | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-12-08T03:00:00.000Z',
  })
  createdAt!: Date;
}
