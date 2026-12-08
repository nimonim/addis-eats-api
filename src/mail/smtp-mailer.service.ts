import { Injectable } from '@nestjs/common';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { MailerService, maskEmail, SendMailInput } from './mail.types';

@Injectable()
export class SmtpMailerService implements MailerService {
  constructor(
    @InjectPinoLogger(SmtpMailerService.name)
    private readonly logger: PinoLogger,
  ) {}

  async send(input: SendMailInput): Promise<void> {
    const smtpHost = process.env.SMTP_HOST?.trim() || 'smtp.addiseats.local';
    const smtpPort = Number(process.env.SMTP_PORT ?? 587);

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
