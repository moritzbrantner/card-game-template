import {
  createMatchReplay,
  MATCH_REPLAY_FORMAT_VERSION,
  summarizeMatchReplay,
  type GameId,
  type GameMove,
  type GameReplayMetadata,
} from '@repo/game-contracts';
import type { ServerGameSession } from '@repo/game-session';

import type {
  GameMatchParticipantRecord,
  GenericGameMatchAnalysisRecord,
  MatchOwnerIdentity,
  PersistedGameMatchRecord,
} from './contracts';

export function createReplayFromPersistedMatch<
  TState,
  TMove extends GameMove,
  TSetup = unknown,
>(
  match: PersistedGameMatchRecord<
    GameId,
    TState,
    TMove,
    GenericGameMatchAnalysisRecord,
    TSetup
  >,
) {
  return createMatchReplay({
    startedAt: match.startedAt,
    initialState: match.initialState,
    latestState: match.latestState,
    acceptedMoves: match.acceptedMoves,
    finishedAt: match.finishedAt,
    metadata: match.replayMetadata,
    result: match.result,
  });
}

export function buildPersistedGameMatchRecord<
  TGameId extends GameId = GameId,
  TState = unknown,
  TMove extends GameMove = GameMove,
  TAnalysis extends GenericGameMatchAnalysisRecord =
    GenericGameMatchAnalysisRecord,
  TSetup = unknown,
>(input: {
  createdAt: string;
  createdBy: MatchOwnerIdentity;
  participants: readonly GameMatchParticipantRecord[];
  session: ServerGameSession<TState, TMove>;
  analysis?: TAnalysis;
}): PersistedGameMatchRecord<TGameId, TState, TMove, TAnalysis, TSetup> {
  const replay = input.session.getReplay();

  return {
    matchId: replay.matchId,
    gameId: replay.gameId as TGameId,
    status: replay.result ? 'completed' : 'active',
    executionMode: 'server-authoritative' as const,
    replayFormatVersion: MATCH_REPLAY_FORMAT_VERSION,
    startedAt: replay.startedAt,
    finishedAt: replay.finishedAt,
    updatedAt: replay.acceptedMoves.at(-1)?.acceptedAt ?? input.createdAt,
    createdAt: input.createdAt,
    createdBy: input.createdBy,
    initialState: replay.initialState,
    latestState: replay.latestState,
    result: replay.result,
    analysis:
      input.analysis ??
      ({ generic: summarizeMatchReplay(replay) } as TAnalysis),
    replayMetadata: replay.metadata as GameReplayMetadata<TSetup> | null,
    lastSequence: replay.acceptedMoves.length,
    participants: input.participants,
    acceptedMoves: replay.acceptedMoves,
  };
}

export function toMoveRows(
  match: PersistedGameMatchRecord,
  afterSequence: number,
) {
  return match.acceptedMoves.slice(afterSequence).map((acceptedMove) => ({
    matchId: match.matchId,
    sequence: acceptedMove.sequence,
    acceptedAt: new Date(acceptedMove.acceptedAt),
    playerId: acceptedMove.move.playerId,
    moveKind: acceptedMove.move.kind,
    moveJson: acceptedMove.move,
  }));
}

/** The rows `createGameMatch` stores for a new match. */
export function toNewMatchRows(match: PersistedGameMatchRecord) {
  return {
    match: {
      id: match.matchId,
      gameId: match.gameId,
      status: match.status,
      executionMode: match.executionMode,
      replayFormatVersion: match.replayFormatVersion,
      startedAt: new Date(match.startedAt),
      finishedAt: match.finishedAt ? new Date(match.finishedAt) : null,
      updatedAt: new Date(match.updatedAt),
      createdAt: new Date(match.createdAt),
      createdByKind: match.createdBy.kind,
      createdByAccountId:
        match.createdBy.kind === 'account' ? match.createdBy.accountId : null,
      createdByGuestId:
        match.createdBy.kind === 'guest' ? match.createdBy.guestId : null,
      initialStateJson: match.initialState,
      latestStateJson: match.latestState,
      resultJson: match.result,
      analysisJson: match.analysis,
      lastSequence: match.lastSequence,
    },
    participants: match.participants.map((participant) => ({
      matchId: match.matchId,
      playerId: participant.playerId,
      seat: participant.seat,
      displayName: participant.displayName,
      identityKind: participant.identity.kind,
      accountId:
        participant.identity.kind === 'account'
          ? participant.identity.accountId
          : null,
      guestId:
        participant.identity.kind === 'guest'
          ? participant.identity.guestId
          : null,
      isBot: participant.isBot,
    })),
    moves: toMoveRows(match, 0),
  };
}
