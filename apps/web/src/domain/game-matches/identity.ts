import { randomUUID } from 'node:crypto';

import { cookies } from 'next/headers';

import type { AppSession } from '@/src/auth';
import { getEnv } from '@/src/config/env';

import type { MatchOwnerIdentity } from './contracts';
import {
  GUEST_COOKIE_NAME,
  parseSignedCookieValue,
  serializeSignedCookieValue,
} from './signed-cookie';

const GUEST_COOKIE_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;

function getSessionDisplayName(session: AppSession | null) {
  return (
    session?.user.name?.trim() || session?.user.tag?.trim() || 'Player One'
  );
}

export async function resolveExistingMatchOwnerIdentity(
  session: AppSession | null,
): Promise<{
  identity: MatchOwnerIdentity | null;
  displayName: string | null;
}> {
  if (session?.user.id) {
    return {
      identity: {
        kind: 'account',
        accountId: session.user.id,
      },
      displayName: getSessionDisplayName(session),
    };
  }

  const cookieStore = await cookies();
  const guestId = parseSignedCookieValue(
    cookieStore.get(GUEST_COOKIE_NAME)?.value,
  );

  return {
    identity: guestId
      ? {
          kind: 'guest',
          guestId,
        }
      : null,
    displayName: null,
  };
}

export async function resolveOrCreateMatchOwnerIdentity(
  session: AppSession | null,
): Promise<{
  identity: MatchOwnerIdentity;
  displayName: string | null;
}> {
  const existing = await resolveExistingMatchOwnerIdentity(session);

  if (existing.identity !== null) {
    return {
      identity: existing.identity,
      displayName: existing.displayName,
    };
  }

  const guestId = `guest-${randomUUID()}`;
  const cookieStore = await cookies();

  cookieStore.set({
    name: GUEST_COOKIE_NAME,
    value: serializeSignedCookieValue(guestId),
    httpOnly: true,
    sameSite: 'lax',
    secure: getEnv().isProduction,
    path: '/',
    maxAge: GUEST_COOKIE_MAX_AGE_SECONDS,
  });

  return {
    identity: {
      kind: 'guest',
      guestId,
    },
    displayName: null,
  };
}
