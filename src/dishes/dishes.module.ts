import { Module } from '@nestjs/common';
import { RestaurantsCoreModule } from '../restaurants/restaurants-core.module';
import { DishesController } from './dishes.controller';
import { DISH_REPOSITORY, InMemoryDishRepository } from './dishes.repository';
import { DishesService } from './dishes.service';
import { DishPolicyGuard } from './guards/dish-policy.guard';
import { DishPolicy } from './policies/dish.policy';

@Module({
  imports: [RestaurantsCoreModule],
  controllers: [DishesController],
  providers: [
    DishesService,
    DishPolicy,
    DishPolicyGuard,
    {
      provide: DISH_REPOSITORY,
      useClass: InMemoryDishRepository,
    },
  ],
  exports: [DISH_REPOSITORY, DishesService],
})
export class DishesModule {}
