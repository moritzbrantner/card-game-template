import { resumeServerGameSession } from '@repo/game-session';

import type {
  MatchOwnerIdentity,
  PersistedGameMatchRecord,
  PersistedGameMatchSummaryDto,
  PersistedUnoMatchRecord,
  PersistedUnoMatchSnapshotDto,
} from './contracts';
import { createReplayFromPersistedMatch } from './match-record';
import { getViewerPlayerId, toSessionParticipants } from './participants';
import { getRegisteredGame } from './registry';

export function buildMatchSummaryDto(
  match: PersistedGameMatchRecord,
): PersistedGameMatchSummaryDto {
  return {
    matchId: match.matchId,
    gameId: match.gameId,
    status: match.status,
    startedAt: match.startedAt,
    finishedAt: match.finishedAt,
    updatedAt: match.updatedAt,
    participants: match.participants,
    result: match.result,
    analysis: match.analysis,
    lastSequence: match.lastSequence,
  };
}

/**
 * The match as one player may see it. The stored state holds every hand, the
 * draw pile and the seed, so only the projected view goes into the result.
 */
export function buildMatchSnapshotDto(
  match: PersistedGameMatchRecord,
  identity: MatchOwnerIdentity,
) {
  const { adapter, projectView } = getRegisteredGame(match.gameId);
  const participants = toSessionParticipants(match.participants);
  const current =
    match.status === 'active'
      ? resumeServerGameSession({
          adapter,
          participants,
          replay: createReplayFromPersistedMatch(match),
        }).getSnapshot()
      : {
          legalMoves: [],
          match: match.latestState,
          matchResult: match.result,
          selectedActorPlayerId: null,
        };

  return {
    ...buildMatchSummaryDto(match),
    executionMode: 'server-authoritative' as const,
    replayFormatVersion: match.replayFormatVersion,
    selectedActorPlayerId: current.selectedActorPlayerId,
    view: projectView({
      legalMoves: current.legalMoves,
      matchResult: current.matchResult,
      participants,
      pendingHotseatPlayerId: null,
      selectedActorPlayerId: current.selectedActorPlayerId,
      state: current.match,
      viewerPlayerId: getViewerPlayerId(match.participants, identity),
    }),
  };
}

export function buildUnoMatchSnapshotDto(
  match: PersistedUnoMatchRecord,
  identity: MatchOwnerIdentity,
) {
  return buildMatchSnapshotDto(match, identity) as PersistedUnoMatchSnapshotDto;
}

/** Holds every hand and the shuffle seed: only for matches that have ended. */
export function buildMatchReplayDto(match: PersistedGameMatchRecord) {
  const replay = createReplayFromPersistedMatch(match);
  const analysis =
    match.analysis ?? getRegisteredGame(match.gameId).analyzeReplay(replay);

  return {
    summary: buildMatchSummaryDto(match),
    replay,
    moves: replay.acceptedMoves,
    analysis: analysis.generic,
    ...('uno' in analysis ? { unoAnalysis: analysis.uno } : {}),
  };
}
