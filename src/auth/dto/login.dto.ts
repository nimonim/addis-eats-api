import { IsEmail, IsString, MinLength } from 'class-validator';

export class LoginDto {
  /**
   * Registered account email address.
   * @example "almaz@example.et"
   */
  @IsEmail()
  email!: string;

  /**
   * Account password.
   * @example "CustomerPass123!"
   */
  @IsString()
  @MinLength(1)
  password!: string;
}
