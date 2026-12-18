import { ConfigModule, ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import * as Joi from 'joi';
import {
  calculateLineTotalSantim,
  calculateOrderTotalSantim,
} from '../common/utils/money.util';
import { DISHES_SEED } from '../dishes/dishes.seed';
import { Order } from '../orders/order.types';
import { RESTAURANTS_SEED } from '../restaurants/restaurants.seed';
import { SupportMessage } from '../support-messages/support-message.types';
import { User } from '../users/user.types';
import { hashPassword } from '../users/users.repository';
import { SeedStateSnapshot, writeSeedSnapshot } from './seed-state.store';

const seedEnvSchema = Joi.object({
  SEED_STATE_PATH: Joi.string().min(1).default('./tmp/seed-state.json'),
  CUSTOMER_PASSWORD: Joi.string().min(8).default('CustomerPass123!'),
  STAFF_PASSWORD: Joi.string().min(8).default('StaffPass123!'),
});

export function buildCanonicalSeedSnapshot(
  customerPassword: string,
  staffPassword: string,
): SeedStateSnapshot {
  const users: User[] = [
    {
      id: 1,
      name: 'Almaz Tadesse',
      email: 'almaz@example.et',
      phone: '+251911223344',
      role: 'customer',
      passwordHash: hashPassword(customerPassword),
    },
    {
      id: 2,
      name: 'Dawit Bekele',
      email: 'dawit@example.et',
      phone: '+251922334455',
      role: 'customer',
      passwordHash: hashPassword(customerPassword),
    },
    {
      id: 3,
      name: 'Kebede Alemu',
      email: 'kebede@example.et',
      phone: '+251933445566',
      role: 'courier',
      passwordHash: hashPassword(staffPassword),
    },
    {
      id: 4,
      name: 'Yod Abyssinia Owner',
      email: 'yod@example.et',
      phone: '+251944556677',
      role: 'restaurant',
      restaurantId: 1,
      passwordHash: hashPassword(staffPassword),
    },
    {
      id: 5,
      name: 'Addis Eats Staff',
      email: 'staff@addiseats.et',
      phone: '+251955667788',
      role: 'staff',
      passwordHash: hashPassword(staffPassword),
    },
  ];

  const now = new Date('2026-12-18T00:00:00.000Z');
  const doroLine = {
    dishId: 1,
    dishName: 'Doro Wat',
    unitPriceSantim: 24000,
    quantity: 1,
    lineTotalSantim: calculateLineTotalSantim(24000, 1),
  };
  const tibsLine = {
    dishId: 2,
    dishName: 'Tibs',
    unitPriceSantim: 19500,
    quantity: 1,
    lineTotalSantim: calculateLineTotalSantim(19500, 1),
  };
  const shiroDoubleLine = {
    dishId: 3,
    dishName: 'Shiro',
    unitPriceSantim: 12000,
    quantity: 2,
    lineTotalSantim: calculateLineTotalSantim(12000, 2),
  };
  const shiroSingleLine = {
    dishId: 3,
    dishName: 'Shiro',
    unitPriceSantim: 12000,
    quantity: 1,
    lineTotalSantim: calculateLineTotalSantim(12000, 1),
  };

  const orders: Order[] = [
    {
      id: 1,
      userId: 1,
      courierId: null,
      restaurantId: 1,
      phone: '+251911223344',
      user: { name: 'Almaz Tadesse', email: 'almaz@example.et' },
      lines: [doroLine],
      totalSantim: calculateOrderTotalSantim([doroLine.lineTotalSantim]),
      status: 'PENDING',
      isScheduled: false,
      scheduledFor: null,
      createdAt: now,
    },
    {
      id: 2,
      userId: 1,
      courierId: null,
      restaurantId: 1,
      phone: '+251911223344',
      user: { name: 'Almaz Tadesse', email: 'almaz@example.et' },
      lines: [tibsLine],
      totalSantim: calculateOrderTotalSantim([tibsLine.lineTotalSantim]),
      status: 'PREPARING',
      isScheduled: false,
      scheduledFor: null,
      createdAt: now,
    },
    {
      id: 3,
      userId: 2,
      courierId: 3,
      restaurantId: 1,
      phone: '+251922334455',
      user: { name: 'Dawit Bekele', email: 'dawit@example.et' },
      lines: [shiroDoubleLine],
      totalSantim: calculateOrderTotalSantim([shiroDoubleLine.lineTotalSantim]),
      status: 'ON_THE_WAY',
      isScheduled: false,
      scheduledFor: null,
      createdAt: now,
    },
    {
      id: 4,
      userId: 2,
      courierId: 3,
      restaurantId: 1,
      phone: '+251922334455',
      user: { name: 'Dawit Bekele', email: 'dawit@example.et' },
      lines: [doroLine, shiroSingleLine],
      totalSantim: calculateOrderTotalSantim([
        doroLine.lineTotalSantim,
        shiroSingleLine.lineTotalSantim,
      ]),
      status: 'DELIVERED',
      isScheduled: false,
      scheduledFor: null,
      createdAt: now,
    },
  ];

  const supportMessages: SupportMessage[] = [
    {
      id: 1,
      userId: 1,
      orderId: 1,
      subject: 'Delivery ETA question',
      message: 'Please let me know when my rider leaves Bole.',
      category: null,
      createdAt: now,
      categorizedAt: null,
    },
  ];

  return {
    users,
    restaurants: [...RESTAURANTS_SEED],
    dishes: [...DISHES_SEED],
    orders,
    supportMessages,
  };
}

export async function runSeed(): Promise<void> {
  const ctx = await NestFactory.createApplicationContext(
    ConfigModule.forRoot({
      envFilePath: ['.env', '.env.local'],
      validationSchema: seedEnvSchema,
    }),
    { logger: false },
  );

  try {
    const configService = ctx.get(ConfigService);
    const customerPassword = configService.get<string>(
      'CUSTOMER_PASSWORD',
      'CustomerPass123!',
    );
    const staffPassword = configService.get<string>(
      'STAFF_PASSWORD',
      'StaffPass123!',
    );
    const snapshotPath = configService.get<string>(
      'SEED_STATE_PATH',
      './tmp/seed-state.json',
    );

    const snapshot = buildCanonicalSeedSnapshot(customerPassword, staffPassword);
    const writtenPath = writeSeedSnapshot(snapshot, snapshotPath);

    console.log(
      `Seeded ${snapshot.users.length} users, ${snapshot.restaurants.length} restaurants, ${snapshot.dishes.length} dishes, ${snapshot.orders.length} orders, and ${snapshot.supportMessages.length} support message into ${writtenPath}.`,
    );
  } finally {
    await ctx.close();
  }
}

if (require.main === module) {
  void runSeed();
}
