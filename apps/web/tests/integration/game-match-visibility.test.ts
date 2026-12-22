import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { eq } from 'drizzle-orm';
import type { MatchState } from '@repo/game-contracts';
import type { PokerState } from '@repo/game-poker';
import type { UnoState } from '@repo/game-uno';

import { getDb } from '@/src/db/client';
import {
  gameMatchMoves,
  gameMatchParticipants,
  gameMatches,
  gameRooms,
  gameRoomSeats,
} from '@/src/db/schema';

const HOST = 'guest-host';
const JOINER = 'guest-joiner';

async function clearTables() {
  const db = getDb();
  await db.delete(gameRoomSeats);
  await db.delete(gameRooms);
  await db.delete(gameMatchMoves);
  await db.delete(gameMatchParticipants);
  await db.delete(gameMatches);
}

async function as(guestId: string) {
  vi.resetModules();
  const resolved = {
    identity: { kind: 'guest', guestId },
    displayName: guestId,
  };
  vi.doMock('@/src/domain/game-matches/identity', () => ({
    resolveOrCreateMatchOwnerIdentity: vi.fn().mockResolvedValue(resolved),
    resolveExistingMatchOwnerIdentity: vi.fn().mockResolvedValue(resolved),
  }));

  return {
    ...(await import('@/src/domain/game-rooms/use-cases')),
    ...(await import('@/src/domain/game-matches/use-cases')),
  };
}

function unwrap<T>(
  result: { ok: true; data: T } | { ok: false; error: { message: string } },
): T {
  if (!result.ok) {
    throw new Error(result.error.message);
  }

  return result.data;
}

async function startRoomMatch(gameId: 'uno-style' | 'texas-holdem') {
  const { roomId } = unwrap(
    await (
      await as(HOST)
    ).createPrivateGameRoomUseCase(null, { gameId, maxPlayers: 2 }),
  );
  const joiner = await as(JOINER);
  unwrap(await joiner.joinPrivateGameRoomUseCase(null, roomId, {}));
  unwrap(await joiner.setGameRoomReadyUseCase(null, roomId, { ready: true }));
  const host = await as(HOST);
  unwrap(await host.setGameRoomReadyUseCase(null, roomId, { ready: true }));

  return unwrap(await host.startGameRoomUseCase(null, roomId)).activeMatchId!;
}

async function loadStoredState<TState>(matchId: string) {
  const [match] = await getDb()
    .select()
    .from(gameMatches)
    .where(eq(gameMatches.id, matchId));

  return match!.latestStateJson.state as TState & { seed: string };
}

function collect(value: unknown, keys = new Set<string>()) {
  const strings = new Set<string>();

  function visit(entry: unknown) {
    if (typeof entry === 'string') {
      strings.add(entry);
    } else if (Array.isArray(entry)) {
      entry.forEach(visit);
    } else if (entry && typeof entry === 'object') {
      for (const [key, nested] of Object.entries(entry)) {
        keys.add(key);
        visit(nested);
      }
    }
  }

  visit(value);
  return { keys, strings };
}

/** Everything the server knows but `viewerPlayerId` must not learn. */
function expectNoHiddenCards(
  payload: unknown,
  viewerPlayerId: string,
  state: { hands: UnoState['hands'] | PokerState['hands']; seed: string },
  pile: readonly { id: string }[],
) {
  const { keys, strings } = collect(payload);
  const hiddenIds = [
    ...Object.entries(state.hands)
      .filter(([playerId]) => playerId !== viewerPlayerId)
      .flatMap(([, hand]) => hand.map((card: { id: string }) => card.id)),
    ...pile.map((card) => card.id),
  ];

  expect(hiddenIds.length).toBeGreaterThan(0);
  expect(hiddenIds.filter((id) => strings.has(id))).toEqual([]);
  expect(strings.has(state.seed)).toBe(false);
  expect(
    ['match', 'legalMoves', 'hands', 'deck', 'drawPile', 'seed'].filter((key) =>
      keys.has(key),
    ),
  ).toEqual([]);
}

beforeEach(clearTables);

afterEach(async () => {
  await clearTables();
  vi.resetModules();
  vi.clearAllMocks();
  vi.doUnmock('@/src/domain/game-matches/identity');
});

describe('online match visibility', () => {
  it('never sends UNO players each other’s cards or the draw pile', async () => {
    const matchId = await startRoomMatch('uno-style');

    for (let turn = 0; turn < 4; turn += 1) {
      const state = await loadStoredState<UnoState>(matchId);

      for (const guestId of [HOST, JOINER]) {
        const viewer = await as(guestId);
        const snapshot = unwrap(
          await viewer.getUnoMatchSnapshotUseCase(null, matchId),
        );
        const viewerPlayerId = snapshot.view.viewerPlayerId!;
        const own = snapshot.view.players.find((player) => player.isViewer)!;

        expect(own.visibleCards.map((card) => card.id)).toEqual(
          state.hands[viewerPlayerId]!.map((card) => card.id),
        );
        expect(
          snapshot.view.legalActions.every(
            ({ move }) => move.playerId === viewerPlayerId,
          ),
        ).toBe(true);
        expect(snapshot.view.legalActions.length > 0).toBe(
          snapshot.view.activePlayerId === viewerPlayerId,
        );

        for (const payload of [
          snapshot,
          unwrap(await viewer.getUnoMatchRealtimeUseCase(null, matchId)),
          unwrap(await viewer.listUnoMatchesUseCase(null)),
        ]) {
          expectNoHiddenCards(payload, viewerPlayerId, state, state.drawPile);
        }

        const action = snapshot.view.legalActions.at(-1);
        if (action) {
          const submitted = unwrap(
            await viewer.submitUnoMoveUseCase(null, matchId, {
              move: action.move,
            }),
          );
          const next = await loadStoredState<UnoState>(matchId);
          expectNoHiddenCards(submitted, viewerPlayerId, next, next.drawPile);
          break;
        }
      }
    }
  });

  it('does not name the card an opponent drew', async () => {
    const matchId = await startRoomMatch('uno-style');
    const [match] = await getDb()
      .select()
      .from(gameMatches)
      .where(eq(gameMatches.id, matchId));
    const opened = match!.initialStateJson as MatchState<UnoState>;
    // Drawing is only legal without a playable card, so deal such a hand.
    const dealt: MatchState<UnoState> = {
      ...opened,
      state: {
        ...opened.state,
        currentColor: 'red',
        discardPile: [
          {
            id: 'red-9',
            label: 'Red 9',
            color: 'red',
            kind: 'number',
            value: 9,
          },
        ],
        hands: {
          ...opened.state.hands,
          [opened.activePlayerId]: [
            {
              id: 'blue-1',
              label: 'Blue 1',
              color: 'blue',
              kind: 'number',
              value: 1,
            },
          ],
        },
      },
    };
    await getDb()
      .update(gameMatches)
      .set({ initialStateJson: dealt, latestStateJson: dealt })
      .where(eq(gameMatches.id, matchId));
    const host = await as(HOST);
    const opening = unwrap(
      await host.getUnoMatchSnapshotUseCase(null, matchId),
    );
    const draw = opening.view.legalActions.find(
      ({ move }) => move.kind === 'draw-card',
    )!;
    unwrap(await host.submitUnoMoveUseCase(null, matchId, { move: draw.move }));

    const seen = unwrap(
      await (await as(JOINER)).getUnoMatchSnapshotUseCase(null, matchId),
    );

    expect(seen.view.status).toBe(`${draw.move.playerId} drew a card`);
  });

  it('never sends poker players each other’s cards or the deck', async () => {
    const matchId = await startRoomMatch('texas-holdem');
    const state = await loadStoredState<PokerState>(matchId);

    for (const guestId of [HOST, JOINER]) {
      const viewer = await as(guestId);
      const snapshot = unwrap(
        await viewer.getPokerMatchSnapshotUseCase(null, matchId),
      );
      const viewerPlayerId = snapshot.view.viewerPlayerId!;

      for (const payload of [
        snapshot,
        unwrap(await viewer.getPokerMatchRealtimeUseCase(null, matchId)),
        unwrap(await viewer.listPokerMatchesUseCase(null)),
      ]) {
        expectNoHiddenCards(payload, viewerPlayerId, state, state.deck);
      }
    }
  });

  it('never sends a TCG player the decks or the opposing hand', async () => {
    const player = await as(HOST);
    const created = unwrap(
      await player.createTcgMatchUseCase(null, {
        presetId: 'bot-rival',
        displayName: 'Arcane Guest',
      }),
    );
    const submitted = unwrap(
      await player.submitTcgMoveUseCase(null, created.matchId, {
        move: created.view.legalActions[0]!.move,
      }),
    );

    for (const payload of [
      created,
      submitted,
      unwrap(await player.getTcgMatchRealtimeUseCase(null, created.matchId)),
    ]) {
      const { keys } = collect(payload);
      expect(
        ['match', 'legalMoves', 'hands', 'decks', 'seed'].filter((key) =>
          keys.has(key),
        ),
      ).toEqual([]);
    }
    expect(
      submitted.view.players.find((entry) => !entry.isViewer)!.visibleHand,
    ).toEqual([]);
  });

  it('shuffles with a secret seed that the match id does not reveal', async () => {
    const unoId = await startRoomMatch('uno-style');
    const pokerId = await startRoomMatch('texas-holdem');
    const tcg = unwrap(
      await (
        await as(HOST)
      ).createTcgMatchUseCase(null, {
        presetId: 'bot-rival',
        displayName: 'Arcane Guest',
      }),
    );
    const uno = unwrap(
      await (
        await as(HOST)
      ).createUnoMatchUseCase(null, {
        presetId: 'bot-duel',
        displayName: 'Guest Player',
      }),
    );

    for (const matchId of [unoId, pokerId, tcg.matchId, uno.matchId]) {
      const { seed } = await loadStoredState<UnoState>(matchId);
      expect(seed).toMatch(/^[0-9a-f-]{36}$/);
      expect(seed).not.toBe(matchId);
    }
  });

  it('withholds the replay until the match is over, then shows it to its players only', async () => {
    const matchId = await startRoomMatch('uno-style');

    for (const guestId of [HOST, JOINER]) {
      expect(
        await (await as(guestId)).getUnoReplayUseCase(null, matchId),
      ).toEqual({
        ok: false,
        error: {
          code: 'CONFLICT',
          message: 'Replays are available once the match has ended.',
        },
      });
    }

    unwrap(await (await as(HOST)).abandonUnoMatchUseCase(null, matchId));

    const replay = unwrap(
      await (await as(JOINER)).getUnoReplayUseCase(null, matchId),
    );
    expect(Object.keys(replay.replay.initialState.state.hands)).toHaveLength(2);

    const outsider = await as('guest-outsider');
    for (const result of [
      await outsider.getUnoReplayUseCase(null, matchId),
      await outsider.getUnoMatchSnapshotUseCase(null, matchId),
      await outsider.getUnoMatchRealtimeUseCase(null, matchId),
    ]) {
      expect(result).toEqual({
        ok: false,
        error: { code: 'NOT_FOUND', message: 'Match not found.' },
      });
    }
  });
});
