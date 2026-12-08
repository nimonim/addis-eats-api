import { Module } from '@nestjs/common';
import { RestaurantsController } from './restaurants.controller';
import {
  InMemoryRestaurantRepository,
  RESTAURANT_REPOSITORY,
} from './restaurants.repository';
import { RestaurantsService } from './restaurants.service';

@Module({
  controllers: [RestaurantsController],
  providers: [
    RestaurantsService,
    {
      provide: RESTAURANT_REPOSITORY,
      useClass: InMemoryRestaurantRepository,
    },
  ],
  exports: [RESTAURANT_REPOSITORY],
})
export class RestaurantsModule {}
