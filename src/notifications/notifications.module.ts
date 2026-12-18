import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { MailModule } from '../mail/mail.module';
import { RestaurantsModule } from '../restaurants/restaurants.module';
import {
  NotificationsListener,
  ORDER_STATUS_QUEUE,
} from './notifications.listener';
import { NotificationsService } from './notifications.service';

@Module({
  imports: [
    MailModule,
    RestaurantsModule,
    BullModule.registerQueue({ name: ORDER_STATUS_QUEUE }),
  ],
  providers: [NotificationsService, NotificationsListener],
  exports: [NotificationsService],
})
export class NotificationsModule {}
