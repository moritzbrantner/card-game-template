import { parseArgs } from 'node:util';

const DEFAULT_HOST = '0.0.0.0';
const DEFAULT_PORT = '3000';

function parsePort(value: string) {
  const port = Number(value);

  if (!/^\d+$/.test(value) || port < 1 || port > 65_535) {
    throw new Error(
      `Invalid server port "${value}": --port and PORT take a number from 1 to 65535.`,
    );
  }

  return port;
}

/** `--host` and `--port` win over HOST and PORT. */
export function readServerOptions(
  args: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
) {
  const { values } = parseArgs({
    args: [...args],
    options: {
      dev: { type: 'boolean', default: false },
      prod: { type: 'boolean', default: false },
      host: { type: 'string' },
      port: { type: 'string' },
    },
  });

  return {
    dev: values.dev || !values.prod,
    host: values.host ?? (env.HOST?.trim() || DEFAULT_HOST),
    port: parsePort(values.port ?? (env.PORT?.trim() || DEFAULT_PORT)),
  };
}
