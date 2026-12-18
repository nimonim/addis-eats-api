import { SetMetadata } from '@nestjs/common';
import { DishPolicyAction } from '../policies/dish.policy';

export const CHECK_POLICY_KEY = 'checkPolicy';
export const CheckPolicy = (action: DishPolicyAction): MethodDecorator =>
  SetMetadata(CHECK_POLICY_KEY, action);
