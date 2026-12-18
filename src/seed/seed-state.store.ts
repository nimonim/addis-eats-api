import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { Dish } from '../dishes/dish.types';
import { Order } from '../orders/order.types';
import { Restaurant } from '../restaurants/restaurant.types';
import { SupportMessage } from '../support-messages/support-message.types';
import { User } from '../users/user.types';

export const DEFAULT_SEED_STATE_PATH = './tmp/seed-state.json';

export interface SeedStateSnapshot {
  readonly users: readonly User[];
  readonly restaurants: readonly Restaurant[];
  readonly dishes: readonly Dish[];
  readonly orders: readonly Order[];
  readonly supportMessages: readonly SupportMessage[];
}

export function resolveSnapshotPath(configuredPath?: string): string {
  return resolve(
    process.cwd(),
    configuredPath?.trim() || DEFAULT_SEED_STATE_PATH,
  );
}

export function writeSeedSnapshot(
  snapshot: SeedStateSnapshot,
  configuredPath?: string,
): string {
  const filePath = resolveSnapshotPath(configuredPath);
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
  return filePath;
}

export function readSeedSnapshot(
  configuredPath?: string,
): SeedStateSnapshot | null {
  const filePath = resolveSnapshotPath(configuredPath);
  if (!existsSync(filePath)) {
    return null;
  }

  try {
    const raw = readFileSync(filePath, 'utf8');
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return null;
    }
    const obj = parsed as Record<string, unknown>;
    if (
      !Array.isArray(obj.users) ||
      !Array.isArray(obj.restaurants) ||
      !Array.isArray(obj.dishes) ||
      !Array.isArray(obj.orders) ||
      !Array.isArray(obj.supportMessages)
    ) {
      return null;
    }

    const orders = (obj.orders as Order[]).map((order) => ({
      ...order,
      scheduledFor: order.scheduledFor ? new Date(order.scheduledFor) : null,
      createdAt: new Date(order.createdAt),
    }));

    const supportMessages = (obj.supportMessages as SupportMessage[]).map(
      (msg) => ({
        ...msg,
        createdAt: new Date(msg.createdAt),
        categorizedAt: msg.categorizedAt ? new Date(msg.categorizedAt) : null,
      }),
    );

    return {
      users: obj.users as User[],
      restaurants: obj.restaurants as Restaurant[],
      dishes: obj.dishes as Dish[],
      orders,
      supportMessages,
    };
  } catch {
    return null;
  }
}
