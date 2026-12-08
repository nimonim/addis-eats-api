import { Module } from '@nestjs/common';
import { MailModule } from '../mail/mail.module';
import { RestaurantsModule } from '../restaurants/restaurants.module';
import { NotificationsService } from './notifications.service';

@Module({
  imports: [MailModule, RestaurantsModule],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
