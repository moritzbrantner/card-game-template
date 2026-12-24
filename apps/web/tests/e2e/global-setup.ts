import { execFileSync } from 'node:child_process';
import path from 'node:path';

import { applyE2EEnvironment } from './environment';

const appRoot = path.resolve(import.meta.dirname, '../..');

export default async function globalSetup() {
  applyE2EEnvironment();

  execFileSync('./scripts/ci/bootstrap-e2e-db.sh', [], {
    cwd: appRoot,
    stdio: 'inherit',
  });
}
