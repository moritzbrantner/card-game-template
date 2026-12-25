import { DrizzleQueryError } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { enqueueJob, log } = vi.hoisted(() => ({
  enqueueJob: vi.fn(),
  log: vi.fn(),
}));

vi.mock('@/src/observability/logger', () => ({
  getLogger: () => ({ info: log, warn: log, error: log }),
}));
vi.mock('@/src/jobs/service', () => ({ enqueueJob }));

import {
  requestPasswordReset,
  resetPasswordWithToken,
  signUpWithCredentials,
  verifyEmailByToken,
} from '@/src/auth/account-lifecycle';

type StoredToken = { identifier: string; token: string; expires: Date };

function createDeps() {
  const stored: StoredToken[] = [];

  return {
    stored,
    findUserByEmail: vi.fn(),
    findUserByTag: vi.fn(),
    findUserById: vi.fn(),
    createUser: vi.fn(),
    issueToken: vi.fn(async (token: StoredToken) => {
      stored.push(token);
    }),
    findToken: vi.fn(async (token: string, prefix: string) =>
      stored.find(
        (entry) => entry.token === token && entry.identifier.startsWith(prefix),
      ),
    ),
    deleteToken: vi.fn(),
    deleteTokensByIdentifierPrefix: vi.fn(),
    markEmailVerified: vi.fn(),
    updatePassword: vi.fn(),
    updateFailureState: vi.fn(),
    clearFailureState: vi.fn(),
    hashPassword: vi.fn().mockResolvedValue('hashed-password'),
  };
}

function expectNotReadable(stored: StoredToken[], rawToken: string) {
  expect(stored).toHaveLength(1);
  const token = stored[0]!.token;
  expect(token).not.toContain(rawToken);
  expect(Buffer.from(token, 'base64url').toString()).not.toContain(rawToken);
  expect(JSON.stringify(log.mock.calls)).not.toContain(rawToken);
}

describe('account tokens', () => {
  beforeEach(() => {
    log.mockClear();
    enqueueJob.mockReset().mockResolvedValue('queued-email-job');
  });

  it('keeps the verification token out of the database and the log', async () => {
    const deps = createDeps();
    const result = await signUpWithCredentials(
      { email: 'new@example.com', password: 'VerySecure123' },
      deps,
    );

    if (!result.ok) {
      throw new Error(result.error);
    }

    expect(log).toHaveBeenCalled();
    expectNotReadable(deps.stored, result.verificationToken);
    // What the database holds must not work as a link.
    expect((await verifyEmailByToken(deps.stored[0]!.token, deps)).ok).toBe(
      false,
    );
    expect(await verifyEmailByToken(result.verificationToken, deps)).toEqual({
      ok: true,
    });
  });

  it('keeps the password reset token out of the database and the log', async () => {
    const deps = createDeps();
    deps.findUserByEmail.mockResolvedValue({
      id: 'user_1',
      email: 'person@example.com',
    });
    const { token } = await requestPasswordReset('person@example.com', deps);

    if (!token) {
      throw new Error('Expected a password reset token.');
    }

    expect(log).toHaveBeenCalled();
    expectNotReadable(deps.stored, token);
    expect(
      (
        await resetPasswordWithToken(
          deps.stored[0]!.token,
          'AnotherSecure123',
          deps,
        )
      ).ok,
    ).toBe(false);
    expect(
      await resetPasswordWithToken(token, 'AnotherSecure123', deps),
    ).toEqual({ ok: true });
  });

  it('keeps the links out of the log when the email cannot be queued', async () => {
    const deps = createDeps();
    const failToStore = async (_name: string, payload: unknown) => {
      throw new DrizzleQueryError(
        'insert into "JobOutbox"',
        [JSON.stringify(payload)],
        new Error('connection refused'),
      );
    };
    enqueueJob.mockImplementation(failToStore);
    deps.findUserByEmail.mockResolvedValueOnce(undefined);
    const signup = await signUpWithCredentials(
      { email: 'new@example.com', password: 'VerySecure123' },
      deps,
    );
    deps.findUserByEmail.mockResolvedValue({
      id: 'user_1',
      email: 'person@example.com',
    });
    const reset = await requestPasswordReset('person@example.com', deps);

    if (!signup.ok || !reset.token) {
      throw new Error('Expected both tokens.');
    }

    const failures = log.mock.calls.filter(([entry]) => entry.err);
    expect(failures.map(([entry]) => entry.err.message)).toEqual([
      'connection refused',
      'connection refused',
    ]);
    expect(JSON.stringify(log.mock.calls)).not.toContain(
      signup.verificationToken,
    );
    expect(JSON.stringify(log.mock.calls)).not.toContain(reset.token);
  });
});
