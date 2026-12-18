import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { DishNotFoundError } from '../../common/errors/domain.errors';
import { CHECK_POLICY_KEY } from '../decorators/check-policy.decorator';
import { setLoadedDish } from '../decorators/current-dish.decorator';
import { DISH_REPOSITORY, DishRepository } from '../dishes.repository';
import { DishPolicy, DishPolicyAction } from '../policies/dish.policy';

@Injectable()
export class DishPolicyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly dishPolicy: DishPolicy,
    @Inject(DISH_REPOSITORY)
    private readonly dishRepository: DishRepository,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const action = this.reflector.getAllAndOverride<
      DishPolicyAction | undefined
    >(CHECK_POLICY_KEY, [context.getHandler(), context.getClass()]);

    if (!action) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const rawId = request.params?.id;
    const id = Number(rawId);
    if (!Number.isInteger(id) || id < 1) {
      throw new BadRequestException('Validation failed (numeric string is expected)');
    }

    const dish = this.dishRepository.byId(id);
    if (!dish) {
      throw new DishNotFoundError(id);
    }

    if (!this.dishPolicy.can(request.user, action, dish)) {
      if (request.user?.role === 'restaurant') {
        throw new DishNotFoundError(id);
      }
      throw new ForbiddenException('You do not have permission to manage this dish');
    }

    setLoadedDish(request, dish);
    return true;
  }
}
