import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { Injectable } from '@nestjs/common';
import { User, USER_ROLES, UserRole } from './user.types';

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');

export interface UserRepository {
  all(): User[];
  byId(id: number): User | undefined;
  byEmail(email: string): User | undefined;
  save(user: User): User;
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

export function resolveSeedStorePath(): string {
  return (
    process.env.USER_STORE_PATH?.trim() ||
    resolve(process.cwd(), 'tmp', 'seeded-users.json')
  );
}

function isUserRole(value: unknown): value is UserRole {
  return (
    typeof value === 'string' &&
    (USER_ROLES as readonly string[]).includes(value)
  );
}

function isValidUserRecord(value: unknown): value is User {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === 'number' &&
    typeof record.name === 'string' &&
    typeof record.email === 'string' &&
    typeof record.phone === 'string' &&
    isUserRole(record.role) &&
    typeof record.passwordHash === 'string'
  );
}

export function persistUsersToFile(users: readonly User[]): void {
  const storePath = resolveSeedStorePath();
  mkdirSync(dirname(storePath), { recursive: true });
  writeFileSync(storePath, `${JSON.stringify(users, null, 2)}\n`, 'utf8');
}

@Injectable()
export class InMemoryUserRepository implements UserRepository {
  private readonly store = new Map<number, User>();

  constructor() {
    this.loadSeededUsers();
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
    this.loadSeededUsers();
    return this.all().find(
      (user) => user.email.trim().toLowerCase() === normalized,
    );
  }

  save(user: User): User {
    this.store.set(user.id, user);
    return user;
  }

  private loadSeededUsers(): void {
    const storePath = resolveSeedStorePath();
    if (!existsSync(storePath)) {
      return;
    }

    try {
      const raw = readFileSync(storePath, 'utf8');
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return;
      }
      for (const entry of parsed) {
        if (isValidUserRecord(entry)) {
          this.store.set(entry.id, entry);
        }
      }
    } catch {
      // Ignore malformed seed file on startup; defaults/registration can still populate users
    }
  }
}
