import { expect, it, vi } from 'vitest';

const findMany = vi.hoisted(() => vi.fn());

vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
  unstable_cache: vi.fn(),
}));
vi.mock('@/src/db/client', () => ({
  getDb: () => ({ query: { featureFlags: { findMany } } }),
}));

import { listFeatureFlags } from '@/src/site-config/feature-flags';

it('lists a flag as an operator stored it, and otherwise its default', async () => {
  findMany.mockResolvedValue([
    { key: 'marketing.blog', enabled: 0, description: 'Paused' },
    { key: 'marketing.changelog', enabled: 1, description: null },
  ]);

  expect(await listFeatureFlags()).toEqual([
    { key: 'marketing.blog', enabled: false, description: 'Paused' },
    { key: 'marketing.changelog', enabled: true, description: null },
    { key: 'marketing.announcements', enabled: true, description: null },
    { key: 'analytics.pageVisits', enabled: true, description: null },
  ]);
});
