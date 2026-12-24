import type {
  GameMatchRealtimeInput,
  PersistedGameMatchRealtimeDto,
  PersistedGameMatchRecord,
} from './contracts';

export function isNewerTimestamp(current: string, previous?: string | null) {
  if (!previous) {
    return true;
  }

  return new Date(current).getTime() > new Date(previous).getTime();
}

export function buildMatchRealtimeDto<TSnapshot>(input: {
  match: PersistedGameMatchRecord;
  snapshot: TSnapshot;
  realtimeInput?: GameMatchRealtimeInput;
}): PersistedGameMatchRealtimeDto<TSnapshot> {
  const afterSequence = Math.max(input.realtimeInput?.afterSequence ?? 0, 0);
  const hasCursor =
    input.realtimeInput?.afterSequence != null ||
    input.realtimeInput?.sinceUpdatedAt != null;
  const hasSequenceChanges = input.match.lastSequence > afterSequence;
  const hasTimestampChanges =
    input.realtimeInput?.sinceUpdatedAt != null
      ? isNewerTimestamp(
          input.match.updatedAt,
          input.realtimeInput.sinceUpdatedAt,
        )
      : false;
  const hasChanges = !hasCursor || hasSequenceChanges || hasTimestampChanges;
  const moveEvents = input.match.acceptedMoves
    .filter((acceptedMove) => acceptedMove.sequence > afterSequence)
    .map((acceptedMove) => ({
      type: 'move.accepted' as const,
      matchId: input.match.matchId,
      gameId: input.match.gameId,
      occurredAt: acceptedMove.acceptedAt,
      sequence: acceptedMove.sequence,
      playerId: acceptedMove.move.playerId,
      moveKind: acceptedMove.move.kind,
    }));

  return {
    snapshot: input.snapshot,
    cursor: {
      lastSequence: input.match.lastSequence,
      updatedAt: input.match.updatedAt,
    },
    events: hasChanges
      ? [
          {
            type: 'match.updated',
            matchId: input.match.matchId,
            gameId: input.match.gameId,
            occurredAt: input.match.updatedAt,
            lastSequence: input.match.lastSequence,
          },
          ...moveEvents,
          ...(input.match.status !== 'active'
            ? [
                {
                  type: 'match.finished' as const,
                  matchId: input.match.matchId,
                  gameId: input.match.gameId,
                  occurredAt: input.match.finishedAt ?? input.match.updatedAt,
                  winnerIds: input.match.result?.winnerIds ?? [],
                },
              ]
            : []),
        ]
      : [],
    hasChanges,
  };
}
