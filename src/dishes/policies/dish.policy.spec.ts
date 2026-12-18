import { AuthenticatedUser } from '../../users/user.types';
import { Dish } from '../dish.types';
import { DishPolicy } from './dish.policy';

describe('DishPolicy', () => {
  const policy = new DishPolicy();
  const dish: Dish = {
    id: 1,
    restaurantId: 1,
    name: 'Doro Wat',
    priceSantim: 24000,
    available: true,
  };

  const staff: AuthenticatedUser = {
    id: 5,
    name: 'Staff',
    email: 'staff@addiseats.et',
    phone: '+251955667788',
    role: 'staff',
    roles: ['staff'],
  };

  const owner1: AuthenticatedUser = {
    id: 4,
    name: 'Yod Owner',
    email: 'yod@example.et',
    phone: '+251944556677',
    role: 'restaurant',
    roles: ['restaurant'],
    restaurantId: 1,
  };

  const owner2: AuthenticatedUser = {
    id: 6,
    name: 'Kategna Owner',
    email: 'kategna@example.et',
    phone: '+251966778899',
    role: 'restaurant',
    roles: ['restaurant'],
    restaurantId: 2,
  };

  const customer: AuthenticatedUser = {
    id: 1,
    name: 'Almaz',
    email: 'almaz@example.et',
    phone: '+251911223344',
    role: 'customer',
    roles: ['customer'],
  };

  it('allows staff to manage any dish', () => {
    expect(policy.can(staff, 'manage', dish)).toBe(true);
  });

  it('allows restaurant user to manage only dishes belonging to their restaurantId', () => {
    expect(policy.can(owner1, 'manage', dish)).toBe(true);
    expect(policy.can(owner2, 'manage', dish)).toBe(false);
  });

  it('denies customers and undefined users', () => {
    expect(policy.can(customer, 'manage', dish)).toBe(false);
    expect(policy.can(undefined, 'manage', dish)).toBe(false);
  });
});
