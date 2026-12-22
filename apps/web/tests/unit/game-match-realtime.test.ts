import { describe, expect, it, vi } from 'vitest';

import type { PersistedUnoMatchSnapshotDto } from '@/src/domain/game-matches/contracts';
import {
  publishUnoMatchChange,
  subscribeToUnoMatch,
} from '@/src/domain/game-matches/realtime';

function createSocket() {
  return { readyState: 1, send: vi.fn(), close: vi.fn() };
}

function snapshotFor(viewerPlayerId: string, lastSequence: number) {
  return {
    lastSequence,
    view: { viewerPlayerId },
  } as PersistedUnoMatchSnapshotDto;
}

function received(socket: ReturnType<typeof createSocket>) {
  return socket.send.mock.calls.map(([data]) => {
    const { snapshot } = JSON.parse(data as string);
    return [snapshot.view.viewerPlayerId, snapshot.lastSequence];
  });
}

describe('UNO match live updates', () => {
  it('sends every player their own view of a change', async () => {
    let sequence = 0;
    const alice = createSocket();
    const bob = createSocket();
    const unsubscribeAlice = subscribeToUnoMatch('match-1', alice, async () =>
      snapshotFor('alice', sequence),
    );
    const unsubscribeBob = subscribeToUnoMatch('match-1', bob, async () =>
      snapshotFor('bob', sequence),
    );
    await vi.waitFor(() => expect(bob.send).toHaveBeenCalledTimes(1));

    sequence = 1;
    await publishUnoMatchChange('match-1');
    unsubscribeAlice();
    sequence = 2;
    await publishUnoMatchChange('match-1');
    unsubscribeBob();
    await publishUnoMatchChange('match-1');

    expect(received(alice)).toEqual([
      ['alice', 0],
      ['alice', 1],
    ]);
    expect(received(bob)).toEqual([
      ['bob', 0],
      ['bob', 1],
      ['bob', 2],
    ]);
  });

  it('drops a snapshot that loads slower than a newer one', async () => {
    const pending: ((snapshot: PersistedUnoMatchSnapshotDto) => void)[] = [];
    const socket = createSocket();
    const unsubscribe = subscribeToUnoMatch(
      'match-2',
      socket,
      () => new Promise((resolve) => pending.push(resolve)),
    );
    const published = publishUnoMatchChange('match-2');

    pending[1]!(snapshotFor('alice', 1));
    await published;
    pending[0]!(snapshotFor('alice', 0));
    await Promise.resolve();
    unsubscribe();

    expect(received(socket)).toEqual([['alice', 1]]);
  });
});
