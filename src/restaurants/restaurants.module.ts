import { Module } from '@nestjs/common';
import { DishesModule } from '../dishes/dishes.module';
import { RestaurantsCoreModule } from './restaurants-core.module';
import { RestaurantsController } from './restaurants.controller';
import { RestaurantsGateway } from './restaurants.gateway';

@Module({
  imports: [RestaurantsCoreModule, DishesModule],
  controllers: [RestaurantsController],
  providers: [RestaurantsGateway],
  exports: [RestaurantsCoreModule],
})
export class RestaurantsModule {}
