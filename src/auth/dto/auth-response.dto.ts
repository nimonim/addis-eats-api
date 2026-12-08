import { ApiProperty } from '@nestjs/swagger';
import { USER_ROLES, UserRole } from '../../users/user.types';

export class AuthUserDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 'Almaz Tadesse' })
  name!: string;

  @ApiProperty({ example: 'almaz@example.et' })
  email!: string;

  @ApiProperty({ example: '+251911223344' })
  phone!: string;

  @ApiProperty({ enum: USER_ROLES, example: 'customer' })
  role!: UserRole;
}

export class AuthResponseDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken!: string;

  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  refreshToken!: string;

  @ApiProperty({ type: AuthUserDto })
  user!: AuthUserDto;
}
