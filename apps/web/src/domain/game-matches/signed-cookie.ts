import { createHmac, timingSafeEqual } from 'node:crypto';

import { getEnv } from '@/src/config/env';

// The custom WebSocket server runs outside of Next.js and reads the same
// cookies, so this module must not import `next/headers`.

export const GUEST_COOKIE_NAME = 'game-guest-id';

function sign(encodedValue: string) {
  return createHmac('sha256', getEnv().auth.secret)
    .update(encodedValue)
    .digest('base64url');
}

export function serializeSignedCookieValue(value: string) {
  const encodedValue = Buffer.from(value, 'utf8').toString('base64url');
  return `${encodedValue}.${sign(encodedValue)}`;
}

/** Returns null unless the value carries this server's signature. */
export function parseSignedCookieValue(cookieValue: string | undefined) {
  const [encodedValue, providedSignature] = cookieValue?.split('.') ?? [];

  if (!encodedValue || !providedSignature) {
    return null;
  }

  const providedBuffer = Buffer.from(providedSignature);
  const expectedBuffer = Buffer.from(sign(encodedValue));

  if (
    providedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(providedBuffer, expectedBuffer)
  ) {
    return null;
  }

  return Buffer.from(encodedValue, 'base64url').toString('utf8');
}
