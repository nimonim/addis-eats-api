import { ConflictException } from '@nestjs/common';
import { UserRole } from '../users/user.types';
import { OrderStatus } from './order.types';

export type Transition = { to: OrderStatus; roles: UserRole[] };

export const TRANSITIONS: Record<OrderStatus, Transition[]> = {
  PENDING: [
    { to: 'PREPARING', roles: ['restaurant'] },
    { to: 'CANCELLED', roles: ['customer', 'restaurant'] },
  ],
  PREPARING: [
    { to: 'ON_THE_WAY', roles: ['courier'] },
    { to: 'CANCELLED', roles: ['restaurant'] },
  ],
  ON_THE_WAY: [{ to: 'DELIVERED', roles: ['courier'] }],
  DELIVERED: [],
  CANCELLED: [],
};

export function canTransition(
  from: OrderStatus,
  to: OrderStatus,
  userRoles: readonly UserRole[],
): boolean {
  const validTargets = TRANSITIONS[from] ?? [];
  const edge = validTargets.find((t) => t.to === to);
  if (!edge) {
    return false;
  }
  if (userRoles.includes('staff')) {
    return true;
  }
  return edge.roles.some((r) => userRoles.includes(r));
}

export function assertCanTransition(
  from: OrderStatus,
  to: OrderStatus,
  userRoles: readonly UserRole[],
): void {
  if (!canTransition(from, to, userRoles)) {
    throw new ConflictException(`Cannot move ${from} to ${to}`);
  }
}
