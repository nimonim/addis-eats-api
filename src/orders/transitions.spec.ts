import { ConflictException } from '@nestjs/common';
import { UserRole } from '../users/user.types';
import { ORDER_STATUSES, OrderStatus } from './order.types';
import { assertCanTransition } from './transitions';

const VALID_STATE_PAIRS = new Set<string>([
  'PENDING->PREPARING',
  'PENDING->CANCELLED',
  'PREPARING->ON_THE_WAY',
  'PREPARING->CANCELLED',
  'ON_THE_WAY->DELIVERED',
]);

const ALL_25_PAIRS: Array<[OrderStatus, OrderStatus, boolean]> =
  ORDER_STATUSES.flatMap((from) =>
    ORDER_STATUSES.map((to): [OrderStatus, OrderStatus, boolean] => [
      from,
      to,
      VALID_STATE_PAIRS.has(`${from}->${to}`),
    ]),
  );

const ROLE_TRANSITIONS: Array<[OrderStatus, OrderStatus, UserRole, boolean]> = [
  ['PENDING', 'PREPARING', 'restaurant', true],
  ['PENDING', 'PREPARING', 'customer', false],
  ['PENDING', 'PREPARING', 'courier', false],
  ['PENDING', 'CANCELLED', 'customer', true],
  ['PENDING', 'CANCELLED', 'restaurant', true],
  ['PENDING', 'CANCELLED', 'courier', false],
  ['PREPARING', 'ON_THE_WAY', 'courier', true],
  ['PREPARING', 'ON_THE_WAY', 'restaurant', false],
  ['PREPARING', 'CANCELLED', 'restaurant', true],
  ['PREPARING', 'CANCELLED', 'customer', false],
  ['PREPARING', 'CANCELLED', 'courier', false],
  ['ON_THE_WAY', 'DELIVERED', 'courier', true],
  ['ON_THE_WAY', 'DELIVERED', 'restaurant', false],
  ['ON_THE_WAY', 'DELIVERED', 'customer', false],
];

describe('Order Status Transition Matrix (5x5 = 25 pairs + 6 role transitions)', () => {
  it.each(ALL_25_PAIRS)(
    '%s -> %s (allowed: %s)',
    (from, to, expectedAllowed) => {
      if (expectedAllowed) {
        expect(() => assertCanTransition(from, to, ['staff'])).not.toThrow();
      } else {
        expect(() => assertCanTransition(from, to, ['staff'])).toThrow(
          ConflictException,
        );
      }
    },
  );

  it.each(ROLE_TRANSITIONS)(
    'role check: %s -> %s as %s (allowed: %s)',
    (from, to, role, expectedAllowed) => {
      if (expectedAllowed) {
        expect(() => assertCanTransition(from, to, [role])).not.toThrow();
      } else {
        expect(() => assertCanTransition(from, to, [role])).toThrow(
          ConflictException,
        );
      }
    },
  );
});
