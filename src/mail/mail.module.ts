import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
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
        configService: ConfigService,
        consoleMailer: ConsoleMailerService,
        smtpMailer: SmtpMailerService,
      ): MailerService =>
        configService.get<string>('NODE_ENV', 'development') === 'production'
          ? smtpMailer
          : consoleMailer,
      inject: [ConfigService, ConsoleMailerService, SmtpMailerService],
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
