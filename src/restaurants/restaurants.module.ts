import { Module } from '@nestjs/common';
import { DishesModule } from '../dishes/dishes.module';
import { RestaurantsCoreModule } from './restaurants-core.module';
import { RestaurantsController } from './restaurants.controller';

@Module({
  imports: [RestaurantsCoreModule, DishesModule],
  controllers: [RestaurantsController],
  exports: [RestaurantsCoreModule],
})
export class RestaurantsModule {}
