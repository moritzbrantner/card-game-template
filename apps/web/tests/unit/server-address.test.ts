import { describe, expect, it } from 'vitest';

import { readServerOptions } from '@/scripts/server-address';

describe('custom server address', () => {
  it('listens on every interface at port 3000 by default', () => {
    expect(readServerOptions([], {})).toEqual({
      dev: true,
      host: '0.0.0.0',
      port: 3000,
    });
    expect(readServerOptions([], { HOST: '', PORT: ' ' })).toMatchObject({
      host: '0.0.0.0',
      port: 3000,
    });
  });

  it('prefers arguments over HOST and PORT', () => {
    const env = { HOST: '10.0.0.1', PORT: '4000' };

    expect(readServerOptions(['--prod'], env)).toEqual({
      dev: false,
      host: '10.0.0.1',
      port: 4000,
    });
    expect(
      readServerOptions(
        ['--prod', '--host', '127.0.0.1', '--port', '3006'],
        env,
      ),
    ).toEqual({ dev: false, host: '127.0.0.1', port: 3006 });
  });

  it.each(['abc', '0', '65536', '30.5', '-1'])(
    'rejects %s as a port',
    (value) => {
      expect(() => readServerOptions([], { PORT: value })).toThrow(
        `Invalid server port "${value}"`,
      );
    },
  );
});
