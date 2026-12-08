export const SUPPORT_CATEGORIES = [
  'DELIVERY',
  'PAYMENT',
  'ORDER_ISSUE',
  'GENERAL',
] as const;

export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];

export interface SupportMessage {
  readonly id: number;
  readonly userId: number;
  readonly orderId: number | null;
  readonly subject: string;
  readonly message: string;
  category: SupportCategory | null;
  readonly createdAt: Date;
  categorizedAt: Date | null;
}
