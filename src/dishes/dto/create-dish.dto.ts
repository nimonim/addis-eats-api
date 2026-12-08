import { IsInt, IsString, Length } from 'class-validator';
import { IsSantim } from '../../common/validators/is-santim.validator';

export class CreateDishDto {
  /**
   * Display name of the dish (2 to 80 characters).
   * @example "Doro Wat"
   */
  @IsString()
  @Length(2, 80)
  name!: string;

  /**
   * Dish price in santim (whole integer between 1 and 10,000,000; 100 santim = 1 ETB).
   * @example 45000
   */
  @IsSantim()
  priceSantim!: number;

  /**
   * Identifier of the restaurant offering this dish.
   * @example 1
   */
  @IsInt()
  restaurantId!: number;
}
