import { Module } from '@nestjs/common';
import {
  InMemoryRestaurantRepository,
  RESTAURANT_REPOSITORY,
} from './restaurants.repository';
import { RestaurantsService } from './restaurants.service';

@Module({
  providers: [
    RestaurantsService,
    {
      provide: RESTAURANT_REPOSITORY,
      useClass: InMemoryRestaurantRepository,
    },
  ],
  exports: [RESTAURANT_REPOSITORY, RestaurantsService],
})
export class RestaurantsCoreModule {}
