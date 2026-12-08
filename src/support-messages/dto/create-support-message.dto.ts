import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsPositive, IsString, Length } from 'class-validator';

export class CreateSupportMessageDto {
  /**
   * Optional related order ID.
   * @example 1
   */
  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  @IsPositive()
  orderId?: number;

  /**
   * Brief subject of the support request.
   * @example "Late delivery question"
   */
  @IsString()
  @Length(3, 120)
  subject!: string;

  /**
   * Detailed support message body.
   * @example "My delivery rider has not arrived yet near Bole."
   */
  @IsString()
  @Length(5, 2000)
  message!: string;
}
