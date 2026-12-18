import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readSeedSnapshot } from '../seed/seed-state.store';
import { User } from './user.types';

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');

export interface UserRepository {
  all(): User[];
  byId(id: number): User | undefined;
  byEmail(email: string): User | undefined;
  save(user: User): User;
  setRefreshHash(userId: number, hash: string | null): Promise<void>;
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) {
    return false;
  }
  const [salt, originalHex] = parts;
  const candidate = scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (candidate.length !== original.length) {
    return false;
  }
  return timingSafeEqual(candidate, original);
}

@Injectable()
export class InMemoryUserRepository implements UserRepository {
  private readonly store = new Map<number, User>();
  private readonly seedPath?: string;

  constructor(@Optional() configService?: ConfigService) {
    this.seedPath = configService?.get<string>('SEED_STATE_PATH');
    this.loadFromSnapshot();
  }

  all(): User[] {
    return Array.from(this.store.values());
  }

  byId(id: number): User | undefined {
    return this.store.get(id);
  }

  byEmail(email: string): User | undefined {
    const normalized = email.trim().toLowerCase();
    const existing = this.all().find(
      (user) => user.email.trim().toLowerCase() === normalized,
    );
    if (existing) {
      return existing;
    }
    this.loadFromSnapshot();
    return this.all().find(
      (user) => user.email.trim().toLowerCase() === normalized,
    );
  }

  save(user: User): User {
    this.store.set(user.id, user);
    return user;
  }

  async setRefreshHash(userId: number, hash: string | null): Promise<void> {
    const user = this.store.get(userId);
    if (user) {
      user.refreshTokenHash = hash;
      this.store.set(userId, user);
    }
    await Promise.resolve();
  }

  private loadFromSnapshot(): void {
    const snapshot = readSeedSnapshot(this.seedPath);
    if (!snapshot) {
      return;
    }
    for (const user of snapshot.users) {
      if (!this.store.has(user.id)) {
        this.store.set(user.id, { ...user });
      }
    }
  }
}
