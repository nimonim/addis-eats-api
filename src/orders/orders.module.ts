import { Module } from '@nestjs/common';
import { DishesModule } from '../dishes/dishes.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { RestaurantsModule } from '../restaurants/restaurants.module';
import { OrdersController } from './orders.controller';
import { OrdersGateway } from './orders.gateway';
import { InMemoryOrderRepository, ORDER_REPOSITORY } from './orders.repository';
import { OrdersService } from './orders.service';

@Module({
  imports: [RestaurantsModule, DishesModule, NotificationsModule],
  controllers: [OrdersController],
  providers: [
    OrdersService,
    OrdersGateway,
    {
      provide: ORDER_REPOSITORY,
      useClass: InMemoryOrderRepository,
    },
  ],
  exports: [ORDER_REPOSITORY],
})
export class OrdersModule {}
