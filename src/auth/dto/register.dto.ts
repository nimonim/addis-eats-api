import { IsEmail, IsString, Length, MinLength } from 'class-validator';
import { IsTeleBirrNumber } from '../../common/validators/is-telebirr-number.validator';

export class RegisterDto {
  /**
   * Customer full name (2 to 80 characters).
   * @example "Abebe Bikila"
   */
  @IsString()
  @Length(2, 80)
  name!: string;

  /**
   * Customer email address.
   * @example "abebe@example.et"
   */
  @IsEmail()
  email!: string;

  /**
   * Customer TeleBirr phone number.
   * @example "+251911223344"
   */
  @IsTeleBirrNumber()
  phone!: string;

  /**
   * Account password (minimum 8 characters).
   * @example "StrongPass123!"
   */
  @IsString()
  @MinLength(8)
  password!: string;
}
