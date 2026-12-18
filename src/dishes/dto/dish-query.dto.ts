import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional } from 'class-validator';
import { PageQueryDto } from '../../common/pagination';

export class DishQueryDto extends PageQueryDto {
  /**
   * Optional restaurant identifier filter.
   * @example 1
   */
  @ApiPropertyOptional({ type: Number, example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  restaurantId?: number;
}
