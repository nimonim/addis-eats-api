export const MAILER_SERVICE = Symbol('MAILER_SERVICE');

export interface SendMailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey?: string;
}

export interface MailerService {
  send(input: SendMailInput): Promise<void>;
}

export function maskEmail(email: string): string {
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0) {
    return '***';
  }
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  const prefixLength = Math.min(3, Math.max(1, local.length - 1));
  const prefix = local.slice(0, prefixLength);
  return `${prefix}***@${domain}`;
}
