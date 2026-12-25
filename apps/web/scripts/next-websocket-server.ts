import { createServer, type IncomingMessage } from 'node:http';
import { createRequire } from 'node:module';
import type { Duplex } from 'node:stream';

import next from 'next';

import { readServerOptions } from '@/scripts/server-address';
import { assertNoPublicSecrets, getEnv } from '@/src/config/env';
import { getDb } from '@/src/db/client';
import type {
  MatchOwnerIdentity,
  PersistedUnoMatchRecord,
} from '@/src/domain/game-matches/contracts';
import { buildUnoMatchSnapshotDto } from '@/src/domain/game-matches/match-dto';
import { subscribeToUnoMatch } from '@/src/domain/game-matches/realtime';
import { loadOwnedGameMatch } from '@/src/domain/game-matches/repository';
import {
  GUEST_COOKIE_NAME,
  parseSignedCookieValue,
} from '@/src/domain/game-matches/signed-cookie';

const require = createRequire(import.meta.url);

type MatchWebSocket = {
  readyState: number;
  close(code?: number, reason?: string): void;
  on(event: 'close', listener: () => void): void;
  send(data: string): void;
};

type WebSocketServerInstance = {
  handleUpgrade(
    request: IncomingMessage,
    socket: Duplex,
    head: Buffer,
    callback: (webSocket: MatchWebSocket) => void,
  ): void;
};

type WebSocketModule = {
  Server: new (options: { noServer: boolean }) => WebSocketServerInstance;
};

const WebSocket = require('ws') as WebSocketModule;
const SESSION_COOKIE_NAME = 'app-session';

const { dev, host, port } = readServerOptions(
  process.argv.slice(2),
  process.env,
);
if (!dev) {
  // Next sets this later; the configuration below already depends on it.
  Object.assign(process.env, { NODE_ENV: 'production' });
  assertNoPublicSecrets();
}
// Fails at start instead of at the first request when a variable is missing.
getEnv();
const wsServer = new WebSocket.Server({ noServer: true });

function getCookieValue(cookieHeader: string | undefined, cookieName: string) {
  if (!cookieHeader) {
    return undefined;
  }

  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim();

    if (!trimmed.startsWith(`${cookieName}=`)) {
      continue;
    }

    return decodeURIComponent(trimmed.slice(cookieName.length + 1));
  }

  return undefined;
}

function parseSessionUserId(cookieValue: string | undefined) {
  const payload = parseSignedCookieValue(cookieValue);

  if (!payload) {
    return null;
  }

  try {
    const session = JSON.parse(payload) as { user?: { id?: string } };
    return session.user?.id ?? null;
  } catch {
    return null;
  }
}

function getMatchIdFromUrl(url: string | undefined) {
  if (!url) {
    return null;
  }

  const pathname = new URL(url, 'http://127.0.0.1').pathname;
  const match = pathname.match(/^\/ws\/games\/uno\/matches\/([^/]+)$/);
  return match?.[1] ?? null;
}

function loadUnoMatch(identity: MatchOwnerIdentity, matchId: string) {
  return loadOwnedGameMatch<PersistedUnoMatchRecord>(
    getDb(),
    identity,
    matchId,
    { gameId: 'uno-style' },
  );
}

async function authorizeMatchSocket(request: IncomingMessage) {
  const matchId = getMatchIdFromUrl(request.url);

  if (!matchId) {
    return null;
  }

  const cookieHeader = request.headers.cookie;
  const accountId = parseSessionUserId(
    getCookieValue(cookieHeader, SESSION_COOKIE_NAME),
  );
  const guestId = parseSignedCookieValue(
    getCookieValue(cookieHeader, GUEST_COOKIE_NAME),
  );
  const identity = accountId
    ? {
        kind: 'account' as const,
        accountId,
      }
    : guestId
      ? {
          kind: 'guest' as const,
          guestId,
        }
      : null;

  if (!identity) {
    return null;
  }

  const match = await loadUnoMatch(identity, matchId);

  return match ? { identity, matchId } : null;
}

const app = next({
  dev,
  hostname: host,
  port,
  // At the first page request Next.js adds its own 'upgrade' listener to this server, by default
  // the one that received the request. There it would answer the match sockets too and close them.
  // This one never listens, so the 'upgrade' listener in main() stays the only one.
  httpServer: createServer(),
});

async function main() {
  await app.prepare();
  const handle = app.getRequestHandler();
  const handleUpgrade = app.getUpgradeHandler();

  const server = createServer((request, response) => {
    void handle(request, response);
  });

  server.on('upgrade', (request, socket, head) => {
    const matchId = getMatchIdFromUrl(request.url);

    if (!matchId) {
      void handleUpgrade(request, socket, head);
      return;
    }

    void authorizeMatchSocket(request)
      .then((authorized) => {
        if (!authorized) {
          socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
          socket.destroy();
          return;
        }

        wsServer.handleUpgrade(request, socket, head, (webSocket) => {
          const unsubscribe = subscribeToUnoMatch(
            authorized.matchId,
            webSocket,
            async () => {
              const match = await loadUnoMatch(
                authorized.identity,
                authorized.matchId,
              );

              return match
                ? buildUnoMatchSnapshotDto(match, authorized.identity)
                : null;
            },
          );

          webSocket.on('close', () => {
            unsubscribe();
          });
        });
      })
      .catch(() => {
        socket.write('HTTP/1.1 500 Internal Server Error\r\n\r\n');
        socket.destroy();
      });
  });

  server.listen(port, host, () => {
    process.stdout.write(
      `> Ready on http://${host}:${port}${dev ? ' (dev)' : ' (prod)'}\n`,
    );
  });

  for (const event of ['SIGINT', 'SIGTERM'] as const) {
    process.on(event, () => {
      server.close(() => {
        process.exit(0);
      });
    });
  }
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
