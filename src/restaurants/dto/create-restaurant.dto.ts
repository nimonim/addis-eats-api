import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional, IsString, Length } from 'class-validator';
import { AREAS, Area } from '../restaurant.types';

export class CreateRestaurantDto {
  /**
   * Name of the restaurant (2 to 80 characters).
   * @example "Totot Traditional Restaurant"
   */
  @IsString()
  @Length(2, 80)
  name!: string;

  /**
   * Addis Ababa neighborhood where the restaurant operates.
   * @example "Bole"
   */
  @IsIn(AREAS)
  area!: Area;

  /**
   * Whether the restaurant is currently accepting orders. Defaults to true.
   * @example true
   */
  @ApiPropertyOptional({
    description: 'Whether the restaurant is currently accepting orders.',
    example: true,
    default: true,
  })
  @IsBoolean()
  @IsOptional()
  isOpen?: boolean;
}
