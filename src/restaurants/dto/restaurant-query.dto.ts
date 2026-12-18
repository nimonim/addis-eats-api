import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { PageQueryDto } from '../../common/pagination';
import { AREAS, Area } from '../restaurant.types';

export class RestaurantQueryDto extends PageQueryDto {
  /**
   * Optional Addis Ababa neighborhood filter.
   * @example "Bole"
   */
  @ApiPropertyOptional({ enum: AREAS })
  @IsOptional()
  @IsIn(AREAS)
  area?: Area;
}
