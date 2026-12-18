import { IncomingMessage } from 'node:http';
import {
  createParamDecorator,
  ExecutionContext,
  InternalServerErrorException,
} from '@nestjs/common';
import { Dish } from '../dish.types';

const loadedDishes = new WeakMap<IncomingMessage, Dish>();

export function setLoadedDish(req: IncomingMessage, dish: Dish): void {
  loadedDishes.set(req, dish);
}

export const CurrentDish = createParamDecorator(
  (_data: unknown, context: ExecutionContext): Dish => {
    const request = context.switchToHttp().getRequest<IncomingMessage>();
    const dish = loadedDishes.get(request);
    if (!dish) {
      throw new InternalServerErrorException('Dish was not preloaded by guard');
    }
    return dish;
  },
);
