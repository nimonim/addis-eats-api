import { Module } from '@nestjs/common';
import { SupportMessagesController } from './support-messages.controller';
import {
  InMemorySupportMessageRepository,
  SUPPORT_MESSAGE_REPOSITORY,
} from './support-messages.repository';
import { SupportMessagesService } from './support-messages.service';

@Module({
  controllers: [SupportMessagesController],
  providers: [
    SupportMessagesService,
    {
      provide: SUPPORT_MESSAGE_REPOSITORY,
      useClass: InMemorySupportMessageRepository,
    },
  ],
})
export class SupportMessagesModule {}
