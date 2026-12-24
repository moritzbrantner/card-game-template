import type { Config } from 'drizzle-kit';

export default {
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    // `generate` and `check` never connect. `migrate` and `studio` must fail
    // without DATABASE_URL instead of using some local database.
    url: process.env.DATABASE_URL ?? '',
  },
} satisfies Config;
