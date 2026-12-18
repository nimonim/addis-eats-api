export const USER_ROLES = [
  'customer',
  'courier',
  'restaurant',
  'staff',
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export interface User {
  readonly id: number;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  restaurantId?: number;
  passwordHash: string;
  refreshTokenHash?: string | null;
}

export interface AuthenticatedUser {
  readonly id: number;
  readonly name: string;
  readonly email: string;
  readonly phone: string;
  readonly role: UserRole;
  readonly roles: readonly UserRole[];
  readonly restaurantId?: number;
}

export function toAuthenticatedUser(user: User): AuthenticatedUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    roles: [user.role],
    ...(user.restaurantId !== undefined
      ? { restaurantId: user.restaurantId }
      : {}),
  };
}
