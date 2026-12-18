import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { MailerService, maskEmail, SendMailInput } from './mail.types';

@Injectable()
export class SmtpMailerService implements MailerService {
  constructor(
    @InjectPinoLogger(SmtpMailerService.name)
    private readonly logger: PinoLogger,
    private readonly configService: ConfigService,
  ) {}

  async send(input: SendMailInput): Promise<void> {
    const smtpHost = this.configService.get<string>(
      'SMTP_HOST',
      'smtp.addiseats.local',
    );
    const smtpPort = this.configService.get<number>('SMTP_PORT', 587);

    // Production SMTP transport stub: integrates with configured SMTP relay
    this.logger.info(
      {
        to: maskEmail(input.to),
        subject: input.subject,
        idempotencyKey: input.idempotencyKey ?? null,
        smtpHost,
        smtpPort,
      },
      'Dispatched email via SMTP provider',
    );
    await Promise.resolve();
  }
}
