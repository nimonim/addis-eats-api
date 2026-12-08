import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Injectable } from '@nestjs/common';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { MailerService, maskEmail, SendMailInput } from './mail.types';

@Injectable()
export class ConsoleMailerService implements MailerService {
  constructor(
    @InjectPinoLogger(ConsoleMailerService.name)
    private readonly logger: PinoLogger,
  ) {}

  async send(input: SendMailInput): Promise<void> {
    const mailDir = resolve(process.cwd(), 'tmp', 'mail');
    await mkdir(mailDir, { recursive: true });

    const filename = `${Date.now()}.html`;
    const filePath = resolve(mailDir, filename);
    await writeFile(filePath, input.html, 'utf8');

    this.logger.info(
      {
        to: maskEmail(input.to),
        subject: input.subject,
        idempotencyKey: input.idempotencyKey ?? null,
        previewFile: `./tmp/mail/${filename}`,
      },
      'Email written to local preview file',
    );
  }
}
