import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { createLoggerOptions } from './common/logging/logger.config';
import { DishesModule } from './dishes/dishes.module';
import { MailModule } from './mail/mail.module';
import { NotificationsModule } from './notifications/notifications.module';
import { OrdersModule } from './orders/orders.module';
import { PaymentsModule } from './payments/payments.module';
import { RestaurantsModule } from './restaurants/restaurants.module';

@Module({
  imports: [
    LoggerModule.forRoot(createLoggerOptions()),
    MailModule,
    NotificationsModule,
    RestaurantsModule,
    DishesModule,
    OrdersModule,
    PaymentsModule,
  ],
})
export class AppModule {}
