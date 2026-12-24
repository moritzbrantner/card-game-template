import { execFileSync } from 'node:child_process';
import path from 'node:path';

export default async function globalTeardown() {
  execFileSync('./scripts/ci/bootstrap-e2e-db.sh', ['--teardown'], {
    cwd: path.resolve(import.meta.dirname, '../..'),
    stdio: 'inherit',
  });
}
