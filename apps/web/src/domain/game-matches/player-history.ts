import { defaultGameCatalog } from '@repo/game-catalog';

import type {
  PersistedGameMatchRecord,
  PlayerGameHistoryDto,
  PlayerGameHistoryTotalsDto,
  PlayerGameOutcome,
  PlayerGameStatsByGameDto,
  PlayerRecentGameMatchDto,
} from './contracts';

function createEmptyHistoryTotals(): PlayerGameHistoryTotalsDto {
  return {
    matches: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    abandoned: 0,
  };
}

function incrementHistoryTotals(
  totals: PlayerGameHistoryTotalsDto,
  outcome: PlayerGameOutcome,
) {
  totals.matches += 1;

  if (outcome === 'win') {
    totals.wins += 1;
  } else if (outcome === 'loss') {
    totals.losses += 1;
  } else if (outcome === 'draw') {
    totals.draws += 1;
  } else {
    totals.abandoned += 1;
  }
}

function resolveGameName(gameId: string) {
  return defaultGameCatalog.get(gameId)?.definition.name ?? gameId;
}

function resolveReplayHref(match: PersistedGameMatchRecord) {
  if (match.gameId === 'uno-style') {
    return `/past-games/${match.matchId}`;
  }

  if (match.gameId === 'texas-holdem') {
    return `/api/games/poker/matches/${match.matchId}/replay`;
  }

  if (match.gameId === 'arcane-duel') {
    return `/api/games/tcg/matches/${match.matchId}/replay`;
  }

  return null;
}

function resolvePlayerOutcome(
  match: PersistedGameMatchRecord,
  playerId: string,
): PlayerGameOutcome {
  if (match.status === 'abandoned') {
    return 'abandoned';
  }

  if (!match.result || match.result.winnerIds.length === 0) {
    return 'draw';
  }

  return match.result.winnerIds.includes(playerId) ? 'win' : 'loss';
}

function buildPlayerRecentMatch(
  match: PersistedGameMatchRecord,
  accountId: string,
): PlayerRecentGameMatchDto | null {
  const participant = match.participants.find(
    (candidate) =>
      !candidate.isBot &&
      candidate.identity.kind === 'account' &&
      candidate.identity.accountId === accountId,
  );

  if (!participant || match.status === 'active') {
    return null;
  }

  const outcome = resolvePlayerOutcome(match, participant.playerId);
  const playerAnalysis = match.analysis?.generic.players.find(
    (summary) => summary.playerId === participant.playerId,
  );
  const winnerDisplayNames =
    match.result?.winnerIds.map(
      (winnerId) =>
        match.participants.find((candidate) => candidate.playerId === winnerId)
          ?.displayName ?? winnerId,
    ) ?? [];

  return {
    matchId: match.matchId,
    gameId: match.gameId,
    gameName: resolveGameName(match.gameId),
    status: match.status,
    startedAt: match.startedAt,
    finishedAt: match.finishedAt,
    updatedAt: match.updatedAt,
    playerId: participant.playerId,
    playerDisplayName: participant.displayName,
    outcome,
    replayHref: resolveReplayHref(match),
    acceptedMoveCount:
      match.analysis?.generic.acceptedMoveCount ?? match.lastSequence,
    turnsCompleted: match.analysis?.generic.turnsCompleted ?? 0,
    durationMs: match.analysis?.generic.durationMs ?? null,
    playerMovesAccepted: playerAnalysis?.movesAccepted ?? 0,
    winnerDisplayNames,
    participants: match.participants,
  };
}

export function buildPlayerGameHistory(
  accountId: string,
  matches: readonly PersistedGameMatchRecord[],
): PlayerGameHistoryDto {
  const totals = createEmptyHistoryTotals();
  const byGame = new Map<string, PlayerGameStatsByGameDto>();
  const recent: PlayerRecentGameMatchDto[] = [];

  for (const match of matches) {
    const recentMatch = buildPlayerRecentMatch(match, accountId);

    if (!recentMatch) {
      continue;
    }

    recent.push(recentMatch);
    incrementHistoryTotals(totals, recentMatch.outcome);

    const gameTotals = byGame.get(recentMatch.gameId) ?? {
      ...createEmptyHistoryTotals(),
      gameId: recentMatch.gameId,
      gameName: recentMatch.gameName,
    };
    incrementHistoryTotals(gameTotals, recentMatch.outcome);
    byGame.set(recentMatch.gameId, gameTotals);
  }

  return {
    accountId,
    totals,
    byGame: [...byGame.values()].sort(
      (left, right) =>
        right.matches - left.matches ||
        left.gameName.localeCompare(right.gameName),
    ),
    recent: recent.slice(0, 10),
  };
}
