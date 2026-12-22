import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { and, eq } from 'drizzle-orm';

import { getDb } from '@/src/db/client';
import {
  gameMatchParticipants,
  gameMatches,
  gameRoomSeats,
  gameRooms,
} from '@/src/db/schema';

async function clearRoomTables() {
  const db = getDb();
  await db.delete(gameMatchParticipants);
  await db.delete(gameMatches);
  await db.delete(gameRoomSeats);
  await db.delete(gameRooms);
}

function mockGuestIdentity(guestId: string, displayName: string | null = null) {
  vi.doMock('@/src/domain/game-matches/identity', () => ({
    resolveOrCreateMatchOwnerIdentity: vi.fn().mockResolvedValue({
      identity: {
        kind: 'guest',
        guestId,
      },
      displayName,
    }),
    resolveExistingMatchOwnerIdentity: vi.fn().mockResolvedValue({
      identity: {
        kind: 'guest',
        guestId,
      },
      displayName,
    }),
  }));
}

beforeEach(async () => {
  await clearRoomTables();
});

afterEach(async () => {
  await clearRoomTables();
  vi.resetModules();
  vi.clearAllMocks();
  vi.doUnmock('@/src/domain/game-matches/identity');
});

describe('game rooms', () => {
  it('lets two guest humans join a private room, ready up, and be started by the host', async () => {
    mockGuestIdentity('guest-host', 'Host Player');
    const { createPrivateGameRoomUseCase } =
      await import('@/src/domain/game-rooms/use-cases');

    const created = await createPrivateGameRoomUseCase(null, {
      gameId: 'uno-style',
      displayName: 'Alice',
      maxPlayers: 4,
    });

    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    expect(created.data).toEqual(
      expect.objectContaining({
        gameId: 'uno-style',
        status: 'open',
        visibility: 'private',
        maxPlayers: 4,
        activeMatchId: null,
      }),
    );
    expect(created.data.seats).toEqual([
      expect.objectContaining({
        seat: 1,
        displayName: 'Alice',
        ready: false,
      }),
    ]);

    vi.resetModules();
    mockGuestIdentity('guest-joiner', 'Joiner Player');
    const { joinPrivateGameRoomUseCase } =
      await import('@/src/domain/game-rooms/use-cases');

    const joined = await joinPrivateGameRoomUseCase(null, created.data.roomId, {
      displayName: 'Bob',
    });

    expect(joined.ok).toBe(true);
    if (!joined.ok) {
      return;
    }

    expect(joined.data.seats.map((seat) => seat.displayName)).toEqual([
      'Alice',
      'Bob',
    ]);
    expect(joined.data.canStart).toBe(false);

    vi.resetModules();
    mockGuestIdentity('guest-host', 'Host Player');
    const { setGameRoomReadyUseCase: setHostReady } =
      await import('@/src/domain/game-rooms/use-cases');
    const hostReady = await setHostReady(null, created.data.roomId, {
      ready: true,
    });

    expect(hostReady.ok).toBe(true);

    vi.resetModules();
    mockGuestIdentity('guest-joiner', 'Joiner Player');
    const { setGameRoomReadyUseCase: setJoinerReady } =
      await import('@/src/domain/game-rooms/use-cases');
    const joinerReady = await setJoinerReady(null, created.data.roomId, {
      ready: true,
    });

    expect(joinerReady.ok).toBe(true);
    if (!joinerReady.ok) {
      return;
    }
    expect(joinerReady.data.canStart).toBe(true);

    vi.resetModules();
    mockGuestIdentity('guest-host', 'Host Player');
    const { getGameRoomRealtimeUseCase } =
      await import('@/src/domain/game-rooms/use-cases');
    const roomUpdates = await getGameRoomRealtimeUseCase(
      null,
      created.data.roomId,
      {
        sinceUpdatedAt: '2000-01-01T00:00:00.000Z',
      },
    );

    expect(roomUpdates).toEqual({
      ok: true,
      data: expect.objectContaining({
        hasChanges: true,
        events: [
          expect.objectContaining({
            type: 'room.updated',
            roomId: created.data.roomId,
          }),
        ],
        room: expect.objectContaining({
          canStart: true,
          seats: expect.arrayContaining([
            expect.objectContaining({
              displayName: 'Bob',
              ready: true,
            }),
          ]),
        }),
      }),
    });

    if (roomUpdates.ok) {
      const unchanged = await getGameRoomRealtimeUseCase(
        null,
        created.data.roomId,
        {
          sinceUpdatedAt: roomUpdates.data.cursor.updatedAt,
        },
      );

      expect(unchanged).toEqual({
        ok: true,
        data: expect.objectContaining({
          hasChanges: false,
          events: [],
        }),
      });
    }

    vi.resetModules();
    mockGuestIdentity('guest-host', 'Host Player');
    const { startGameRoomUseCase: startAsHost } =
      await import('@/src/domain/game-rooms/use-cases');
    const started = await startAsHost(null, created.data.roomId);

    expect(started).toEqual({
      ok: true,
      data: expect.objectContaining({
        roomId: created.data.roomId,
        status: 'active',
        activeMatchId: expect.any(String),
        canStart: false,
      }),
    });

    const db = getDb();
    const [room] = await db
      .select()
      .from(gameRooms)
      .where(eq(gameRooms.id, created.data.roomId));
    const seats = await db
      .select()
      .from(gameRoomSeats)
      .where(eq(gameRoomSeats.roomId, created.data.roomId));

    expect(room?.status).toBe('active');
    expect(room?.activeMatchId).toBeTruthy();
    expect(seats).toHaveLength(2);
    expect(seats.every((seat) => seat.ready)).toBe(true);
  });

  it('reserves bot seats and turns a startable room into a persisted authoritative UNO match', async () => {
    mockGuestIdentity('guest-host', 'Host Player');
    const { createPrivateGameRoomUseCase } =
      await import('@/src/domain/game-rooms/use-cases');

    const created = await createPrivateGameRoomUseCase(null, {
      gameId: 'uno-style',
      displayName: 'Alice',
      maxPlayers: 4,
      botCount: 2,
    });

    expect(created).toEqual({
      ok: true,
      data: expect.objectContaining({
        gameId: 'uno-style',
        maxPlayers: 4,
        botCount: 2,
        canStart: false,
      }),
    });
    if (!created.ok) {
      return;
    }

    vi.resetModules();
    mockGuestIdentity('guest-joiner', 'Joiner Player');
    const { joinPrivateGameRoomUseCase } =
      await import('@/src/domain/game-rooms/use-cases');
    const joined = await joinPrivateGameRoomUseCase(null, created.data.roomId, {
      displayName: 'Bob',
    });

    expect(joined).toEqual({
      ok: true,
      data: expect.objectContaining({
        roomId: created.data.roomId,
        botCount: 2,
        canStart: false,
      }),
    });

    vi.resetModules();
    mockGuestIdentity('guest-third', 'Third Player');
    const { joinPrivateGameRoomUseCase: joinThirdSeat } =
      await import('@/src/domain/game-rooms/use-cases');
    const fullForHumans = await joinThirdSeat(null, created.data.roomId, {
      displayName: 'Cara',
    });

    expect(fullForHumans).toEqual({
      ok: false,
      error: expect.objectContaining({
        code: 'CONFLICT',
        message: 'This room is already full.',
      }),
    });

    vi.resetModules();
    mockGuestIdentity('guest-host', 'Host Player');
    const { setGameRoomReadyUseCase: setHostReady } =
      await import('@/src/domain/game-rooms/use-cases');
    const hostReady = await setHostReady(null, created.data.roomId, {
      ready: true,
    });
    expect(hostReady.ok).toBe(true);

    vi.resetModules();
    mockGuestIdentity('guest-joiner', 'Joiner Player');
    const { setGameRoomReadyUseCase: setJoinerReady } =
      await import('@/src/domain/game-rooms/use-cases');
    const joinerReady = await setJoinerReady(null, created.data.roomId, {
      ready: true,
    });
    expect(joinerReady).toEqual({
      ok: true,
      data: expect.objectContaining({
        canStart: true,
      }),
    });

    vi.resetModules();
    mockGuestIdentity('guest-host', 'Host Player');
    const { startGameRoomUseCase: startAsHost } =
      await import('@/src/domain/game-rooms/use-cases');
    const started = await startAsHost(null, created.data.roomId);

    expect(started).toEqual({
      ok: true,
      data: expect.objectContaining({
        roomId: created.data.roomId,
        status: 'active',
        activeMatchId: expect.any(String),
        botCount: 2,
      }),
    });
    if (!started.ok) {
      return;
    }

    const db = getDb();
    const [room] = await db
      .select()
      .from(gameRooms)
      .where(eq(gameRooms.id, created.data.roomId));
    const [match] = await db
      .select()
      .from(gameMatches)
      .where(eq(gameMatches.id, started.data.activeMatchId ?? ''));
    const participants = await db
      .select()
      .from(gameMatchParticipants)
      .where(
        eq(gameMatchParticipants.matchId, started.data.activeMatchId ?? ''),
      );

    expect(room?.status).toBe('active');
    expect(room?.activeMatchId).toBe(started.data.activeMatchId);
    expect(match?.gameId).toBe('uno-style');
    expect(participants).toHaveLength(4);
    expect(
      participants.filter((participant) => participant.isBot),
    ).toHaveLength(2);
    expect(participants.map((participant) => participant.displayName)).toEqual(
      expect.arrayContaining(['Alice', 'Bob']),
    );
  });

  it('rejects non-host start attempts and start attempts before every player is ready', async () => {
    mockGuestIdentity('guest-host', 'Host Player');
    const { createPrivateGameRoomUseCase } =
      await import('@/src/domain/game-rooms/use-cases');
    const created = await createPrivateGameRoomUseCase(null, {
      gameId: 'texas-holdem',
      displayName: 'Host',
      maxPlayers: 2,
    });

    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    vi.resetModules();
    mockGuestIdentity('guest-joiner', 'Joiner Player');
    const { joinPrivateGameRoomUseCase, startGameRoomUseCase } =
      await import('@/src/domain/game-rooms/use-cases');

    const joined = await joinPrivateGameRoomUseCase(null, created.data.roomId, {
      displayName: 'Joiner',
    });
    expect(joined.ok).toBe(true);

    const nonHostStart = await startGameRoomUseCase(null, created.data.roomId);
    expect(nonHostStart).toEqual({
      ok: false,
      error: expect.objectContaining({
        code: 'FORBIDDEN',
      }),
    });

    vi.resetModules();
    mockGuestIdentity('guest-host', 'Host Player');
    const { startGameRoomUseCase: startAsHost } =
      await import('@/src/domain/game-rooms/use-cases');
    const notReadyStart = await startAsHost(null, created.data.roomId);

    expect(notReadyStart).toEqual({
      ok: false,
      error: expect.objectContaining({
        code: 'CONFLICT',
        message: 'Every occupied seat must be ready before the room can start.',
      }),
    });

    const [room] = await getDb()
      .select()
      .from(gameRooms)
      .where(
        and(
          eq(gameRooms.id, created.data.roomId),
          eq(gameRooms.status, 'open'),
        ),
      );

    expect(room).toBeDefined();
  });

  it('rejects a move submitted for another seated player', async () => {
    async function as(guestId: string) {
      vi.resetModules();
      mockGuestIdentity(guestId, guestId);
      return {
        ...(await import('@/src/domain/game-rooms/use-cases')),
        ...(await import('@/src/domain/game-matches/use-cases')),
      };
    }

    const host = await as('guest-host');
    const created = await host.createPrivateGameRoomUseCase(null, {
      gameId: 'uno-style',
      maxPlayers: 2,
    });
    if (!created.ok) {
      throw new Error(created.error.message);
    }
    const { roomId } = created.data;

    const joiner = await as('guest-joiner');
    await joiner.joinPrivateGameRoomUseCase(null, roomId, {});
    await joiner.setGameRoomReadyUseCase(null, roomId, { ready: true });

    const hostAgain = await as('guest-host');
    await hostAgain.setGameRoomReadyUseCase(null, roomId, { ready: true });
    const started = await hostAgain.startGameRoomUseCase(null, roomId);
    if (!started.ok) {
      throw new Error(started.error.message);
    }
    const matchId = started.data.activeMatchId!;
    const opening = await hostAgain.getUnoMatchSnapshotUseCase(null, matchId);
    if (!opening.ok) {
      throw new Error(opening.error.message);
    }
    const hostMove = opening.data.view.legalActions[0]!.move;

    const joinerAgain = await as('guest-joiner');
    expect(
      await joinerAgain.submitUnoMoveUseCase(null, matchId, { move: hostMove }),
    ).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'CONFLICT' }),
    });

    const hostLast = await as('guest-host');
    expect(
      await hostLast.submitUnoMoveUseCase(null, matchId, { move: hostMove }),
    ).toEqual(expect.objectContaining({ ok: true }));
  });
});
