import { IsInt, IsString, Length } from 'class-validator';
import { IsSantim } from '../../common/validators/is-santim.validator';

export class CreateDishDto {
  @IsString()
  @Length(2, 80)
  name!: string;

  @IsSantim()
  priceSantim!: number;

  @IsInt()
  restaurantId!: number;
}
