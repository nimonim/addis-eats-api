import { Injectable } from '@nestjs/common';
import { AuthenticatedUser } from '../../users/user.types';
import { Dish } from '../dish.types';

export type DishPolicyAction = 'manage';

@Injectable()
export class DishPolicy {
  can(
    user: AuthenticatedUser | undefined,
    action: DishPolicyAction,
    dish: Dish,
  ): boolean {
    if (!user || action !== 'manage') {
      return false;
    }

    if (user.role === 'staff') {
      return true;
    }

    if (user.role === 'restaurant') {
      return (
        user.restaurantId !== undefined &&
        dish.restaurantId === user.restaurantId
      );
    }

    return false;
  }
}
