import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

import { afterEach, describe, expect, it } from 'vitest';

import {
  assertNoPublicSecrets,
  getEnv,
  resetEnvForTests,
} from '@/src/config/env';

const originalEnv = { ...process.env };

function restoreEnv() {
  for (const key of Object.keys(process.env)) {
    if (!(key in originalEnv)) {
      delete process.env[key];
    }
  }

  Object.assign(process.env, originalEnv);
  resetEnvForTests();
}

describe('env parsing', () => {
  afterEach(() => {
    restoreEnv();
  });

  it('fails fast when DATABASE_URL is missing outside gh-pages builds', () => {
    delete process.env.DATABASE_URL;
    delete process.env.NEXT_DEPLOY_TARGET;
    process.env.AUTH_SECRET = 'test-secret';

    expect(() => getEnv()).toThrowError(/DATABASE_URL is required/);
  });

  it('allows gh-pages builds without a database url', () => {
    delete process.env.DATABASE_URL;
    process.env.NEXT_DEPLOY_TARGET = 'gh-pages';
    process.env.AUTH_SECRET = 'test-secret';

    expect(getEnv().database.url).toBeNull();
  });

  it('allows production gh-pages builds without an auth secret', () => {
    delete process.env.DATABASE_URL;
    delete process.env.AUTH_SECRET;
    Object.assign(process.env, {
      NODE_ENV: 'production',
      NEXT_DEPLOY_TARGET: 'gh-pages',
    });

    expect(getEnv().auth.secret).toBe('local-build-secret-local-build-secret');
  });

  describe('public example secrets', () => {
    const own = {
      AUTH_SECRET: 'own-auth-secret',
      INTERNAL_CRON_SECRET: 'own-cron-secret',
      PROFILE_IMAGE_STORAGE_SECRET_ACCESS_KEY: 'own-storage-secret',
      PROFILE_IMAGE_STORAGE_ENDPOINT: 'https://storage.example.com',
    };
    const example = parseEnv(readFileSync('.env.example', 'utf8'));

    it.each([
      ['AUTH_SECRET', example.AUTH_SECRET],
      ['AUTH_SECRET', 'local-build-secret-local-build-secret'],
      ['INTERNAL_CRON_SECRET', example.INTERNAL_CRON_SECRET],
      [
        'PROFILE_IMAGE_STORAGE_SECRET_ACCESS_KEY',
        example.PROFILE_IMAGE_STORAGE_SECRET_ACCESS_KEY,
      ],
    ])('refuses the public value of %s: %s', (key, value) => {
      Object.assign(process.env, own, { [key]: value });

      expect(() => assertNoPublicSecrets()).toThrowError(
        new RegExp(`${key} still has the public example value`),
      );
    });

    it('accepts own secrets, and the bundled storage on the same machine', () => {
      Object.assign(process.env, own);
      expect(() => assertNoPublicSecrets()).not.toThrow();

      Object.assign(process.env, {
        PROFILE_IMAGE_STORAGE_ENDPOINT: example.PROFILE_IMAGE_STORAGE_ENDPOINT,
        PROFILE_IMAGE_STORAGE_SECRET_ACCESS_KEY:
          example.PROFILE_IMAGE_STORAGE_SECRET_ACCESS_KEY,
      });
      expect(() => assertNoPublicSecrets()).not.toThrow();
    });
  });
});
