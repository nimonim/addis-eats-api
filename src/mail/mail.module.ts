import { Module } from '@nestjs/common';
import { ConsoleMailerService } from './console-mailer.service';
import { MailTemplateService } from './mail-template.service';
import { MAILER_SERVICE, MailerService } from './mail.types';
import { SmtpMailerService } from './smtp-mailer.service';

@Module({
  providers: [
    ConsoleMailerService,
    SmtpMailerService,
    MailTemplateService,
    {
      provide: MAILER_SERVICE,
      useFactory: (
        consoleMailer: ConsoleMailerService,
        smtpMailer: SmtpMailerService,
      ): MailerService =>
        process.env.NODE_ENV === 'production' ? smtpMailer : consoleMailer,
      inject: [ConsoleMailerService, SmtpMailerService],
    },
  ],
  exports: [
    MAILER_SERVICE,
    MailTemplateService,
    ConsoleMailerService,
    SmtpMailerService,
  ],
})
export class MailModule {}
