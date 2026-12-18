import { ApiProperty } from '@nestjs/swagger';

export class DishDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 1 })
  restaurantId!: number;

  @ApiProperty({ example: 'Doro Wat' })
  name!: string;

  @ApiProperty({ example: 24000 })
  priceSantim!: number;

  @ApiProperty({ example: true })
  available!: boolean;
}
