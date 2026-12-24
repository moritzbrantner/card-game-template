import { defineConfig, mergeConfig } from 'vitest/config';

import baseConfig from './vitest.config';

export default mergeConfig(
  baseConfig,
  defineConfig({
    test: {
      fileParallelism: false,
      // Several tests import whole pages and routes afresh, which takes seconds on a busy machine.
      testTimeout: 30_000,
      include: [
        'tests/integration/**/*.test.ts',
        'tests/integration/**/*.test.tsx',
      ],
    },
  }),
);
