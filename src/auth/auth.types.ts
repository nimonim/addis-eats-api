import { createHmac, timingSafeEqual } from 'node:crypto';
import { USER_ROLES, UserRole } from '../users/user.types';

export interface JwtPayload {
  readonly sub: number;
  readonly email: string;
  readonly name: string;
  readonly phone: string;
  readonly role: UserRole;
  readonly restaurantId?: number;
  readonly type: 'access' | 'refresh';
  readonly iat: number;
  readonly exp: number;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

function isUserRole(value: unknown): value is UserRole {
  return (
    typeof value === 'string' &&
    (USER_ROLES as readonly string[]).includes(value)
  );
}

function isJwtPayload(value: unknown): value is JwtPayload {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  const hasValidRestaurantId =
    obj.restaurantId === undefined || typeof obj.restaurantId === 'number';
  return (
    typeof obj.sub === 'number' &&
    typeof obj.email === 'string' &&
    typeof obj.name === 'string' &&
    typeof obj.phone === 'string' &&
    isUserRole(obj.role) &&
    hasValidRestaurantId &&
    (obj.type === 'access' || obj.type === 'refresh') &&
    typeof obj.iat === 'number' &&
    typeof obj.exp === 'number'
  );
}

export function signJwt(
  claims: Omit<JwtPayload, 'iat' | 'exp'>,
  ttlSeconds: number,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload: JwtPayload = {
    ...claims,
    iat: nowSeconds,
    exp: nowSeconds + ttlSeconds,
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${header}.${encodedPayload}`;
  const signature = createHmac('sha256', secret)
    .update(signingInput)
    .digest('base64url');
  return `${signingInput}.${signature}`;
}

export function verifyJwt(
  token: string,
  secret: string,
  expectedType: 'access' | 'refresh' = 'access',
): JwtPayload | null {
  const segments = token.split('.');
  if (segments.length !== 3) {
    return null;
  }
  const [header, payloadSegment, providedSignature] = segments;
  const signingInput = `${header}.${payloadSegment}`;
  const expectedSignature = createHmac('sha256', secret)
    .update(signingInput)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSignature, 'utf8');
  const expectedBuf = Buffer.from(expectedSignature, 'utf8');
  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(base64UrlDecode(payloadSegment));
    if (!isJwtPayload(parsed)) {
      return null;
    }
    if (parsed.type !== expectedType) {
      return null;
    }
    const nowSeconds = Math.floor(Date.now() / 1000);
    if (parsed.exp <= nowSeconds) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
