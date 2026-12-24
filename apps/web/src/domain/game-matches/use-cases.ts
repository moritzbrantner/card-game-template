import type { GameId } from '@repo/game-contracts';
import { IllegalMoveError } from '@repo/game-engine';

import type { AppSession } from '@/src/auth';
import { getDb } from '@/src/db/client';
import {
  failure,
  success,
  type ServiceResult,
} from '@/src/domain/shared/result';

import type {
  CreatePokerMatchInput,
  CreateTcgMatchInput,
  CreateUnoMatchInput,
  GameMatchRealtimeInput,
  ListPokerMatchesResult,
  ListTcgMatchesResult,
  ListUnoMatchesResult,
  PersistedGameMatchRecord,
  PersistedGameMatchRealtimeDto,
  PersistedPokerMatchRealtimeDto,
  PersistedPokerMatchSnapshotDto,
  PersistedPokerReplayDto,
  PersistedTcgMatchRealtimeDto,
  PersistedTcgMatchSnapshotDto,
  PersistedTcgReplayDto,
  PersistedUnoMatchRecord,
  PersistedUnoMatchRealtimeDto,
  PersistedUnoMatchSnapshotDto,
  PersistedUnoReplayDto,
  PlayerGameHistoryDto,
  SubmitPokerMoveInput,
  SubmitTcgMoveInput,
  SubmitUnoMoveInput,
} from './contracts';
import {
  resolveExistingMatchOwnerIdentity,
  resolveOrCreateMatchOwnerIdentity,
} from './identity';
import {
  abandonGameMatch,
  appendGameMatchProgress,
  createGameMatch,
  listAccountGameHistoryMatches,
  listOwnedGameMatches,
  loadOwnedGameMatch,
  StaleMatchProgressError,
} from './repository';
import {
  buildMatchReplayDto,
  buildMatchSnapshotDto,
  buildMatchSummaryDto,
  buildUnoMatchSnapshotDto,
} from './match-dto';
import { buildMatchRealtimeDto } from './match-events';
import { toMoveRows, toNewMatchRows } from './match-record';
import { advanceMatch, startMatch } from './match-session';
import { getViewerPlayerId } from './participants';
import { buildPlayerGameHistory } from './player-history';
import { getRegisteredGameRuntime } from './runtime';

type MatchUseCaseError = {
  code: 'VALIDATION_ERROR' | 'NOT_FOUND' | 'CONFLICT';
  message: string;
};

type ListGameMatchesResult = {
  active: readonly unknown[];
  recent: readonly unknown[];
};

function isoNow() {
  return new Date().toISOString();
}

/**
 * Accepted moves are stamped with server time. Replays need non-decreasing
 * timestamps, so the clock never starts before the last accepted move.
 */
function createAcceptedAtClock(lastAcceptedAt: string | undefined) {
  let nextAcceptedAt = Math.max(
    Date.now(),
    lastAcceptedAt ? Date.parse(lastAcceptedAt) : 0,
  );

  return () => {
    const acceptedAt = new Date(nextAcceptedAt).toISOString();
    nextAcceptedAt += 1;
    return acceptedAt;
  };
}

function mapMissingMatch() {
  return failure<MatchUseCaseError>({
    code: 'NOT_FOUND',
    message: 'Match not found.',
  });
}

function mapStaleMatch() {
  return failure<MatchUseCaseError>({
    code: 'CONFLICT',
    message: 'Match was updated by another request. Reload and try again.',
  });
}

function splitSummaries(
  matches: readonly PersistedGameMatchRecord[],
): ListGameMatchesResult {
  return {
    active: matches
      .filter((match) => match.status === 'active')
      .map(buildMatchSummaryDto),
    recent: matches
      .filter((match) => match.status !== 'active')
      .map(buildMatchSummaryDto),
  };
}

/** Null when the game or the match is unknown or belongs to other players. */
async function loadMatchForSession(
  session: AppSession | null,
  gameId: GameId,
  matchId: string,
) {
  if (!getRegisteredGameRuntime(gameId)) {
    return null;
  }

  const { identity } = await resolveExistingMatchOwnerIdentity(session);

  if (!identity) {
    return null;
  }

  const match = await loadOwnedGameMatch<PersistedGameMatchRecord>(
    getDb(),
    identity,
    matchId,
    { gameId },
  );

  return match ? { identity, match } : null;
}

export async function listGameMatchesUseCase(
  session: AppSession | null,
  gameId: GameId,
): Promise<ServiceResult<ListGameMatchesResult, MatchUseCaseError>> {
  if (!getRegisteredGameRuntime(gameId)) {
    return mapMissingMatch();
  }

  const { identity } = await resolveOrCreateMatchOwnerIdentity(session);
  const matches = await listOwnedGameMatches<PersistedGameMatchRecord>(
    getDb(),
    identity,
    { gameId },
  );

  return success(splitSummaries(matches));
}

export async function createGameMatchUseCase(
  session: AppSession | null,
  gameId: GameId,
  input: unknown,
): Promise<ServiceResult<unknown, MatchUseCaseError>> {
  const runtime = getRegisteredGameRuntime(gameId);

  if (!runtime) {
    return mapMissingMatch();
  }

  const { identity, displayName } =
    await resolveOrCreateMatchOwnerIdentity(session);

  try {
    const chooseBotMove = await runtime.loadBotMoveChooser();
    const snapshot = await getDb().transaction(async (tx) => {
      const match = startMatch({
        gameId,
        createdAt: isoNow(),
        createdBy: identity,
        participants: runtime.buildParticipants({
          identity,
          fallbackDisplayName: displayName,
          input,
        }),
        chooseBotMove,
      });

      await createGameMatch(tx, toNewMatchRows(match));

      return buildMatchSnapshotDto(match, identity);
    });

    return success(snapshot);
  } catch (error) {
    return failure({
      code: 'VALIDATION_ERROR',
      message:
        error instanceof Error ? error.message : 'Unable to create match.',
    });
  }
}

export async function getGameMatchSnapshotUseCase(
  session: AppSession | null,
  gameId: GameId,
  matchId: string,
): Promise<ServiceResult<unknown, MatchUseCaseError>> {
  const owned = await loadMatchForSession(session, gameId, matchId);

  if (!owned) {
    return mapMissingMatch();
  }

  return success(buildMatchSnapshotDto(owned.match, owned.identity));
}

export async function getGameMatchRealtimeUseCase(
  session: AppSession | null,
  gameId: GameId,
  matchId: string,
  input: GameMatchRealtimeInput = {},
): Promise<
  ServiceResult<PersistedGameMatchRealtimeDto<unknown>, MatchUseCaseError>
> {
  const owned = await loadMatchForSession(session, gameId, matchId);

  if (!owned) {
    return mapMissingMatch();
  }

  return success(
    buildMatchRealtimeDto({
      match: owned.match,
      snapshot: buildMatchSnapshotDto(owned.match, owned.identity),
      realtimeInput: input,
    }),
  );
}

export async function submitGameMoveUseCase(
  session: AppSession | null,
  gameId: GameId,
  matchId: string,
  input: { move: unknown },
): Promise<ServiceResult<unknown, MatchUseCaseError>> {
  const runtime = getRegisteredGameRuntime(gameId);

  if (!runtime) {
    return mapMissingMatch();
  }

  const { identity } = await resolveExistingMatchOwnerIdentity(session);

  if (!identity) {
    return mapMissingMatch();
  }

  try {
    const move = runtime.parseMove(input.move);
    const chooseBotMove = await runtime.loadBotMoveChooser();
    const snapshot = await getDb().transaction(async (tx) => {
      const persistedMatch = await loadOwnedGameMatch<PersistedGameMatchRecord>(
        tx,
        identity,
        matchId,
        { gameId },
      );

      if (!persistedMatch) {
        throw failure<MatchUseCaseError>({
          code: 'NOT_FOUND',
          message: 'Match not found.',
        });
      }

      if (persistedMatch.status !== 'active') {
        throw failure<MatchUseCaseError>({
          code: 'CONFLICT',
          message: 'Completed matches cannot accept more moves.',
        });
      }

      if (
        move.playerId !==
        getViewerPlayerId(persistedMatch.participants, identity)
      ) {
        throw failure<MatchUseCaseError>({
          code: 'CONFLICT',
          message: 'You can only submit moves for your own seat.',
        });
      }

      const updatedMatch = advanceMatch({
        match: persistedMatch,
        move,
        chooseBotMove,
        now: createAcceptedAtClock(
          persistedMatch.acceptedMoves.at(-1)?.acceptedAt,
        ),
      });

      await appendGameMatchProgress(tx, {
        matchId: updatedMatch.matchId,
        latestStateJson: updatedMatch.latestState,
        resultJson: updatedMatch.result,
        analysisJson: updatedMatch.analysis,
        status: updatedMatch.status,
        finishedAt: updatedMatch.finishedAt
          ? new Date(updatedMatch.finishedAt)
          : null,
        updatedAt: new Date(updatedMatch.updatedAt),
        lastSequence: updatedMatch.lastSequence,
        previousLastSequence: persistedMatch.lastSequence,
        moves: toMoveRows(updatedMatch, persistedMatch.lastSequence),
      });

      return buildMatchSnapshotDto(updatedMatch, identity);
    });

    return success(snapshot);
  } catch (error) {
    if (error instanceof IllegalMoveError) {
      return failure({
        code: 'CONFLICT',
        message: error.reason,
      });
    }

    if (error instanceof StaleMatchProgressError) {
      return mapStaleMatch();
    }

    if (
      error &&
      typeof error === 'object' &&
      'ok' in error &&
      error.ok === false
    ) {
      return error as ServiceResult<never, MatchUseCaseError>;
    }

    return failure({
      code: 'VALIDATION_ERROR',
      message:
        error instanceof Error ? error.message : 'Unable to submit move.',
    });
  }
}

export async function getGameReplayUseCase(
  session: AppSession | null,
  gameId: GameId,
  matchId: string,
): Promise<ServiceResult<unknown, MatchUseCaseError>> {
  const owned = await loadMatchForSession(session, gameId, matchId);

  if (!owned) {
    return mapMissingMatch();
  }

  // A replay holds every hand and the shuffle seed.
  if (owned.match.status === 'active') {
    return failure({
      code: 'CONFLICT',
      message: 'Replays are available once the match has ended.',
    });
  }

  return success(buildMatchReplayDto(owned.match));
}

export async function getPlayerGameHistoryUseCase(
  accountId: string,
): Promise<ServiceResult<PlayerGameHistoryDto, never>> {
  const matches = await listAccountGameHistoryMatches(getDb(), accountId);
  return success(buildPlayerGameHistory(accountId, matches));
}

export async function listPokerMatchesUseCase(
  session: AppSession | null,
): Promise<ServiceResult<ListPokerMatchesResult, never>> {
  return (await listGameMatchesUseCase(
    session,
    'texas-holdem',
  )) as ServiceResult<ListPokerMatchesResult, never>;
}

export async function createPokerMatchUseCase(
  session: AppSession | null,
  input: CreatePokerMatchInput,
): Promise<ServiceResult<PersistedPokerMatchSnapshotDto, MatchUseCaseError>> {
  return (await createGameMatchUseCase(
    session,
    'texas-holdem',
    input,
  )) as ServiceResult<PersistedPokerMatchSnapshotDto, MatchUseCaseError>;
}

export async function getPokerMatchSnapshotUseCase(
  session: AppSession | null,
  matchId: string,
): Promise<ServiceResult<PersistedPokerMatchSnapshotDto, MatchUseCaseError>> {
  return (await getGameMatchSnapshotUseCase(
    session,
    'texas-holdem',
    matchId,
  )) as ServiceResult<PersistedPokerMatchSnapshotDto, MatchUseCaseError>;
}

export async function getPokerMatchRealtimeUseCase(
  session: AppSession | null,
  matchId: string,
  input: GameMatchRealtimeInput = {},
): Promise<ServiceResult<PersistedPokerMatchRealtimeDto, MatchUseCaseError>> {
  return (await getGameMatchRealtimeUseCase(
    session,
    'texas-holdem',
    matchId,
    input,
  )) as ServiceResult<PersistedPokerMatchRealtimeDto, MatchUseCaseError>;
}

export async function submitPokerMoveUseCase(
  session: AppSession | null,
  matchId: string,
  input: SubmitPokerMoveInput | { move: unknown },
): Promise<ServiceResult<PersistedPokerMatchSnapshotDto, MatchUseCaseError>> {
  return (await submitGameMoveUseCase(
    session,
    'texas-holdem',
    matchId,
    input,
  )) as ServiceResult<PersistedPokerMatchSnapshotDto, MatchUseCaseError>;
}

export async function getPokerReplayUseCase(
  session: AppSession | null,
  matchId: string,
): Promise<ServiceResult<PersistedPokerReplayDto, MatchUseCaseError>> {
  return (await getGameReplayUseCase(
    session,
    'texas-holdem',
    matchId,
  )) as ServiceResult<PersistedPokerReplayDto, MatchUseCaseError>;
}

export async function listUnoMatchesUseCase(
  session: AppSession | null,
): Promise<ServiceResult<ListUnoMatchesResult, never>> {
  return (await listGameMatchesUseCase(session, 'uno-style')) as ServiceResult<
    ListUnoMatchesResult,
    never
  >;
}

export async function createUnoMatchUseCase(
  session: AppSession | null,
  input: CreateUnoMatchInput,
): Promise<ServiceResult<PersistedUnoMatchSnapshotDto, MatchUseCaseError>> {
  return (await createGameMatchUseCase(
    session,
    'uno-style',
    input,
  )) as ServiceResult<PersistedUnoMatchSnapshotDto, MatchUseCaseError>;
}

export async function getUnoMatchSnapshotUseCase(
  session: AppSession | null,
  matchId: string,
): Promise<ServiceResult<PersistedUnoMatchSnapshotDto, MatchUseCaseError>> {
  return (await getGameMatchSnapshotUseCase(
    session,
    'uno-style',
    matchId,
  )) as ServiceResult<PersistedUnoMatchSnapshotDto, MatchUseCaseError>;
}

export async function getUnoMatchRealtimeUseCase(
  session: AppSession | null,
  matchId: string,
  input: GameMatchRealtimeInput = {},
): Promise<ServiceResult<PersistedUnoMatchRealtimeDto, MatchUseCaseError>> {
  return (await getGameMatchRealtimeUseCase(
    session,
    'uno-style',
    matchId,
    input,
  )) as ServiceResult<PersistedUnoMatchRealtimeDto, MatchUseCaseError>;
}

export async function submitUnoMoveUseCase(
  session: AppSession | null,
  matchId: string,
  input: SubmitUnoMoveInput | { move: unknown },
): Promise<ServiceResult<PersistedUnoMatchSnapshotDto, MatchUseCaseError>> {
  return (await submitGameMoveUseCase(
    session,
    'uno-style',
    matchId,
    input,
  )) as ServiceResult<PersistedUnoMatchSnapshotDto, MatchUseCaseError>;
}

export async function getUnoReplayUseCase(
  session: AppSession | null,
  matchId: string,
): Promise<ServiceResult<PersistedUnoReplayDto, MatchUseCaseError>> {
  return (await getGameReplayUseCase(
    session,
    'uno-style',
    matchId,
  )) as ServiceResult<PersistedUnoReplayDto, MatchUseCaseError>;
}

export async function listTcgMatchesUseCase(
  session: AppSession | null,
): Promise<ServiceResult<ListTcgMatchesResult, never>> {
  return (await listGameMatchesUseCase(
    session,
    'arcane-duel',
  )) as ServiceResult<ListTcgMatchesResult, never>;
}

export async function createTcgMatchUseCase(
  session: AppSession | null,
  input: CreateTcgMatchInput,
): Promise<ServiceResult<PersistedTcgMatchSnapshotDto, MatchUseCaseError>> {
  return (await createGameMatchUseCase(
    session,
    'arcane-duel',
    input,
  )) as ServiceResult<PersistedTcgMatchSnapshotDto, MatchUseCaseError>;
}

export async function getTcgMatchSnapshotUseCase(
  session: AppSession | null,
  matchId: string,
): Promise<ServiceResult<PersistedTcgMatchSnapshotDto, MatchUseCaseError>> {
  return (await getGameMatchSnapshotUseCase(
    session,
    'arcane-duel',
    matchId,
  )) as ServiceResult<PersistedTcgMatchSnapshotDto, MatchUseCaseError>;
}

export async function getTcgMatchRealtimeUseCase(
  session: AppSession | null,
  matchId: string,
  input: GameMatchRealtimeInput = {},
): Promise<ServiceResult<PersistedTcgMatchRealtimeDto, MatchUseCaseError>> {
  return (await getGameMatchRealtimeUseCase(
    session,
    'arcane-duel',
    matchId,
    input,
  )) as ServiceResult<PersistedTcgMatchRealtimeDto, MatchUseCaseError>;
}

export async function submitTcgMoveUseCase(
  session: AppSession | null,
  matchId: string,
  input: SubmitTcgMoveInput | { move: unknown },
): Promise<ServiceResult<PersistedTcgMatchSnapshotDto, MatchUseCaseError>> {
  return (await submitGameMoveUseCase(
    session,
    'arcane-duel',
    matchId,
    input,
  )) as ServiceResult<PersistedTcgMatchSnapshotDto, MatchUseCaseError>;
}

export async function getTcgReplayUseCase(
  session: AppSession | null,
  matchId: string,
): Promise<ServiceResult<PersistedTcgReplayDto, MatchUseCaseError>> {
  return (await getGameReplayUseCase(
    session,
    'arcane-duel',
    matchId,
  )) as ServiceResult<PersistedTcgReplayDto, MatchUseCaseError>;
}

export async function abandonUnoMatchUseCase(
  session: AppSession | null,
  matchId: string,
): Promise<ServiceResult<PersistedUnoMatchSnapshotDto, MatchUseCaseError>> {
  const { identity } = await resolveExistingMatchOwnerIdentity(session);

  if (!identity) {
    return mapMissingMatch();
  }

  const abandon = getDb().transaction(async (tx) => {
    const persistedMatch = await loadOwnedGameMatch<PersistedUnoMatchRecord>(
      tx,
      identity,
      matchId,
      { gameId: 'uno-style' },
    );

    if (!persistedMatch) {
      return failure<MatchUseCaseError>({
        code: 'NOT_FOUND',
        message: 'Match not found.',
      });
    }

    if (persistedMatch.status !== 'active') {
      return failure<MatchUseCaseError>({
        code: 'CONFLICT',
        message: 'Only active matches can be abandoned.',
      });
    }

    const finishedAt = isoNow();
    const abandonedMatch: PersistedUnoMatchRecord = {
      ...persistedMatch,
      status: 'abandoned',
      finishedAt,
      updatedAt: finishedAt,
    };

    await abandonGameMatch(tx, {
      matchId,
      lastSequence: persistedMatch.lastSequence,
      updatedAt: new Date(finishedAt),
      finishedAt: new Date(finishedAt),
      analysisJson: abandonedMatch.analysis,
      resultJson: abandonedMatch.result,
    });

    return success(buildUnoMatchSnapshotDto(abandonedMatch, identity));
  });

  return abandon.catch((error: unknown) => {
    if (error instanceof StaleMatchProgressError) {
      return mapStaleMatch();
    }

    throw error;
  });
}
