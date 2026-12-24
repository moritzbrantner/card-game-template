import {
  getComposeDatabaseUrl,
  getComposePostgresPort,
} from '@/tests/environment';

const DEFAULT_E2E_BASE_URL = 'http://127.0.0.1:3006';
const DEFAULT_AUTH_SECRET = 'e2e-auth-secret-0123456789abcdef';
const DEFAULT_MAILPIT_UI_PORT = '8025';
const DEFAULT_INTERNAL_CRON_SECRET = 'e2e-internal-cron-secret';
const DEFAULT_S3_HOST = '127.0.0.1';
const DEFAULT_S3_API_PORT = '9000';
const DEFAULT_S3_CONSOLE_PORT = '9001';
const DEFAULT_S3_ROOT_USER = 'rustfsadmin';
const DEFAULT_S3_ROOT_PASSWORD = 'rustfsadmin';
const DEFAULT_PROFILE_IMAGE_STORAGE_BUCKET = 'profile-images';
const DEFAULT_PROFILE_IMAGE_STORAGE_REGION = 'us-east-1';

export function getE2EBaseURL() {
  return process.env.E2E_BASE_URL ?? DEFAULT_E2E_BASE_URL;
}

export function createE2EEnvironment(baseURL = getE2EBaseURL()) {
  const mailpitUiPort = process.env.MAILPIT_UI_PORT ?? DEFAULT_MAILPIT_UI_PORT;
  const storageApiPort = process.env.S3_API_PORT ?? DEFAULT_S3_API_PORT;
  const storageBucket =
    process.env.S3_BUCKET ?? DEFAULT_PROFILE_IMAGE_STORAGE_BUCKET;
  const storageEndpoint = `http://${DEFAULT_S3_HOST}:${storageApiPort}`;
  const storagePublicBaseUrl = `${storageEndpoint}/${storageBucket}`;
  const storageRootUser = process.env.S3_ROOT_USER ?? DEFAULT_S3_ROOT_USER;
  const storageRootPassword =
    process.env.S3_ROOT_PASSWORD ?? DEFAULT_S3_ROOT_PASSWORD;

  return {
    ...process.env,
    E2E_BASE_URL: baseURL,
    DATABASE_URL: process.env.DATABASE_URL ?? getComposeDatabaseUrl(),
    AUTH_SECRET: DEFAULT_AUTH_SECRET,
    SITE_URL: baseURL,
    AUTH_URL: baseURL,
    NEXTAUTH_URL: baseURL,
    EMAIL_PROVIDER: 'mailpit',
    MAILPIT_UI_PORT: mailpitUiPort,
    MAILPIT_BASE_URL:
      process.env.MAILPIT_BASE_URL ?? `http://127.0.0.1:${mailpitUiPort}`,
    INTERNAL_CRON_SECRET: DEFAULT_INTERNAL_CRON_SECRET,
    E2E_MANAGED_DATABASE: process.env.E2E_MANAGED_DATABASE ?? '1',
    POSTGRES_PORT: process.env.POSTGRES_PORT ?? getComposePostgresPort(),
    S3_API_PORT: storageApiPort,
    S3_CONSOLE_PORT:
      process.env.S3_CONSOLE_PORT ?? DEFAULT_S3_CONSOLE_PORT,
    S3_ROOT_USER: storageRootUser,
    S3_ROOT_PASSWORD: storageRootPassword,
    S3_BUCKET: storageBucket,
    PROFILE_IMAGE_STORAGE_BUCKET: storageBucket,
    PROFILE_IMAGE_STORAGE_REGION: DEFAULT_PROFILE_IMAGE_STORAGE_REGION,
    PROFILE_IMAGE_STORAGE_ENDPOINT: storageEndpoint,
    PROFILE_IMAGE_STORAGE_ACCESS_KEY_ID: storageRootUser,
    PROFILE_IMAGE_STORAGE_SECRET_ACCESS_KEY: storageRootPassword,
    PROFILE_IMAGE_PUBLIC_BASE_URL: storagePublicBaseUrl,
    PROFILE_IMAGE_STORAGE_FORCE_PATH_STYLE: 'true',
  };
}

export function applyE2EEnvironment(baseURL = getE2EBaseURL()) {
  Object.assign(process.env, createE2EEnvironment(baseURL));
}
