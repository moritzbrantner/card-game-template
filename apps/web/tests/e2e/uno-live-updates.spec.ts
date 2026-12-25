import { expect, test } from '@playwright/test';

import { gotoAndWaitForHydration } from '@/tests/e2e/helpers';

test('an UNO match sends its changes over the live connection', async ({
  page,
}) => {
  // The page request comes first on purpose: from then on Next.js answers
  // upgrade requests of its own and must leave the match connection alone.
  await gotoAndWaitForHydration(page, '/en/uno');

  const statuses = await page.evaluate(async () => {
    const post = async (path: string, body?: unknown) => {
      const response = await fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body ?? {}),
      });
      if (!response.ok) {
        throw new Error(`${path}: ${response.status} ${await response.text()}`);
      }
      return (await response.json()) as { matchId: string };
    };

    const { matchId } = await post('/api/games/uno/matches', {
      presetId: 'bot-duel',
      displayName: 'Guest',
    });
    const url = new URL(
      `/ws/games/uno/matches/${matchId}`,
      window.location.href,
    );
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';

    return await new Promise<string[]>((resolve, reject) => {
      const received: string[] = [];
      const socket = new WebSocket(url);
      socket.addEventListener('close', () =>
        reject(new Error(`closed after ${received.length} updates`)),
      );
      socket.addEventListener('message', (event) => {
        const { snapshot } = JSON.parse(String(event.data)) as {
          snapshot: { status: string };
        };
        received.push(snapshot.status);

        if (received.length === 1) {
          post(`/api/games/uno/matches/${matchId}/abandon`).catch(reject);
        } else {
          resolve(received);
        }
      });
    });
  });

  expect(statuses).toEqual(['active', 'abandoned']);
});
