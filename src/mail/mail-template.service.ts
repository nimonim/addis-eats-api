import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Handlebars from 'handlebars';
import { formatEtb } from '../common/utils/money.util';
import { OrderStatus } from '../orders/order.types';

export interface OrderConfirmedLineContext {
  readonly quantity: number;
  readonly name: string;
  readonly lineTotalSantim: number;
}

export interface OrderConfirmedContext {
  readonly orderId: number;
  readonly customerName: string;
  readonly restaurantName: string;
  readonly deliveryArea: string;
  readonly lines: readonly OrderConfirmedLineContext[];
  readonly totalSantim: number;
}

export interface OrderStatusChangedContext {
  readonly orderId: number;
  readonly customerName: string;
  readonly restaurantName: string;
  readonly newStatus: OrderStatus | string;
}

export interface RenderedEmail {
  readonly subject: string;
  readonly html: string;
  readonly text: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveTemplatePath(filename: string): string {
  const distPath = resolve(__dirname, 'templates', filename);
  if (existsSync(distPath)) {
    return distPath;
  }
  return resolve(process.cwd(), 'src', 'mail', 'templates', filename);
}

@Injectable()
export class MailTemplateService {
  private readonly hbs = Handlebars.create();
  private readonly orderConfirmedHtml: HandlebarsTemplateDelegate<
    OrderConfirmedContext & { orderUrl: string }
  >;
  private readonly orderConfirmedText: HandlebarsTemplateDelegate<
    OrderConfirmedContext & { orderUrl: string }
  >;

  constructor(private readonly configService: ConfigService) {
    this.hbs.registerHelper('formatEtb', (value: unknown): string => {
      if (typeof value !== 'number' || Number.isNaN(value)) {
        return '0.00 ETB';
      }
      return formatEtb(value);
    });

    const htmlSource = readFileSync(
      resolveTemplatePath('order-confirmed.hbs'),
      'utf8',
    );
    const textSource = readFileSync(
      resolveTemplatePath('order-confirmed.txt'),
      'utf8',
    );

    this.orderConfirmedHtml = this.hbs.compile<
      OrderConfirmedContext & { orderUrl: string }
    >(htmlSource);
    this.orderConfirmedText = this.hbs.compile<
      OrderConfirmedContext & { orderUrl: string }
    >(textSource, { noEscape: true });
  }

  renderOrderConfirmed(context: OrderConfirmedContext): RenderedEmail {
    const orderUrl = this.buildOrderUrl(context.orderId);
    const formattedTotal = formatEtb(context.totalSantim);
    const subject = `Order #${context.orderId} confirmed - ${context.restaurantName} (${formattedTotal})`;

    const templateData = { ...context, orderUrl };
    return {
      subject,
      html: this.orderConfirmedHtml(templateData),
      text: this.orderConfirmedText(templateData),
    };
  }

  renderOrderStatusChanged(context: OrderStatusChangedContext): RenderedEmail {
    const orderUrl = this.buildOrderUrl(context.orderId);
    const subject = `Order #${context.orderId} status update - ${context.newStatus}`;

    const html = `<!DOCTYPE html>
<html lang="en">
  <body style="font-family:Arial,Helvetica,sans-serif;color:#1f2937;padding:24px;">
    <h2>Addis Eats - Order Update</h2>
    <p>Selam ${escapeHtml(context.customerName)},</p>
    <p>Your order <strong>#${context.orderId}</strong> from <strong>${escapeHtml(context.restaurantName)}</strong> is now <strong>${escapeHtml(String(context.newStatus))}</strong>.</p>
    <p><a href="${escapeHtml(orderUrl)}">View Order #${context.orderId}</a></p>
  </body>
</html>`;

    const text = [
      'Addis Eats - Order Update',
      '',
      `Selam ${context.customerName},`,
      `Your order #${context.orderId} from ${context.restaurantName} is now ${context.newStatus}.`,
      '',
      `Track your order: ${orderUrl}`,
    ].join('\n');

    return { subject, html, text };
  }

  private buildOrderUrl(orderId: number): string {
    const base =
      this.configService.get<string>('APP_URL')?.trim() ||
      this.configService.getOrThrow<string>('WEB_ORIGIN');
    return `${base.replace(/\/+$/, '')}/orders/${orderId}`;
  }
}
