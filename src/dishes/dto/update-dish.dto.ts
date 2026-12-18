import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Min,
} from 'class-validator';

export class UpdateDishDto {
  /**
   * Updated display name of the dish (2 to 80 characters).
   * @example "Special Doro Wat"
   */
  @ApiPropertyOptional({ example: 'Special Doro Wat', minLength: 2, maxLength: 80 })
  @IsOptional()
  @IsString()
  @Length(2, 80)
  name?: string;

  /**
   * Updated integer price in santim (minimum 1).
   * @example 25500
   */
  @ApiPropertyOptional({ example: 25500, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  priceSantim?: number;

  /**
   * Whether the dish is currently available on the menu.
   * @example false
   */
  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  available?: boolean;
}
