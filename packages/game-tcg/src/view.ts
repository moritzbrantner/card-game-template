import type { LocalGameSessionProjectViewInput } from '@repo/game-session';

import { resolveTargetUnit } from './match-state.ts';
import type { TcgMove, TcgPlayerView, TcgState } from './types.ts';

function describeMove(move: TcgMove, state: TcgState): string {
  if (move.kind === 'end-turn') {
    return 'End turn';
  }

  if (move.kind === 'attack') {
    const attacker = resolveTargetUnit(state, move.payload.attackerUnitId);
    return `Attack with ${attacker?.card.label ?? move.payload.attackerUnitId}`;
  }

  const card = state.hands[move.playerId]?.find(
    (candidate) => candidate.id === move.payload.cardId,
  );
  return `Play ${card?.label ?? move.payload.cardId}`;
}

export function projectTcgPlayerView(
  input: LocalGameSessionProjectViewInput<TcgState, TcgMove>,
): TcgPlayerView {
  return {
    activePlayerId: input.state.activePlayerId,
    legalActions: input.viewerPlayerId
      ? input.legalMoves
          .filter((move) => move.playerId === input.viewerPlayerId)
          .map((move) => ({
            id: `${move.kind}:${JSON.stringify(move.payload)}`,
            label: describeMove(move, input.state.state),
            move,
          }))
      : [],
    matchResultBanner: input.matchResult
      ? `Winner: ${input.matchResult.winnerIds[0]}`
      : null,
    players: input.participants.map((participant) => ({
      battlefield: input.state.state.battlefield[participant.playerId] ?? [],
      controller: participant.controller,
      deckCount: input.state.state.decks[participant.playerId]?.length ?? 0,
      displayName: participant.displayName,
      handCount: input.state.state.hands[participant.playerId]?.length ?? 0,
      isActive: participant.playerId === input.state.activePlayerId,
      isViewer: participant.playerId === input.viewerPlayerId,
      life: input.state.state.life[participant.playerId] ?? 0,
      mana: input.state.state.mana[participant.playerId] ?? 0,
      maxMana: input.state.state.maxMana[participant.playerId] ?? 0,
      playerId: participant.playerId,
      visibleHand:
        participant.playerId === input.viewerPlayerId
          ? [...(input.state.state.hands[participant.playerId] ?? [])]
          : [],
    })),
    status: input.state.state.lastEvent,
    viewerPlayerId: input.viewerPlayerId,
  };
}
