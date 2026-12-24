import { access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(__dirname, '..');
const nextBuildDir = path.join(appRoot, '.next');
const customServerEntry = path.join(
  nextBuildDir,
  'custom-server',
  'next-websocket-server.mjs',
);
const runWithNode = path.resolve(
  appRoot,
  '..',
  '..',
  'scripts',
  'run-with-node.sh',
);

try {
  await access(nextBuildDir);
  await access(customServerEntry);
} catch {
  console.error(
    `Missing build output at ${customServerEntry}. Run "bun run build" first.`,
  );
  process.exit(1);
}

const child = spawn(
  runWithNode,
  [
    './.next/custom-server/next-websocket-server.mjs',
    '--prod',
    ...process.argv.slice(2),
  ],
  {
    cwd: appRoot,
    env: process.env,
    stdio: 'inherit',
  },
);

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }

  process.exit(code ?? 0);
});

for (const event of ['SIGINT', 'SIGTERM']) {
  process.on(event, () => {
    child.kill(event);
  });
}
