import type { LocalGameSessionProjectViewInput } from '@repo/game-session';

import type { PokerMove, PokerPlayerView, PokerState } from './types.ts';

function describeMove(move: PokerMove) {
  if (move.kind === 'bet') {
    return `Bet ${move.payload.amount}`;
  }

  return move.kind[0]!.toUpperCase() + move.kind.slice(1);
}

export function projectPokerPlayerView(
  input: LocalGameSessionProjectViewInput<PokerState, PokerMove>,
): PokerPlayerView {
  return {
    activePlayerId: input.state.activePlayerId,
    communityCards: input.state.state.communityCards,
    legalActions: input.viewerPlayerId
      ? input.legalMoves
          .filter((move) => move.playerId === input.viewerPlayerId)
          .map((move) => ({
            id: `${move.kind}:${JSON.stringify(move.payload)}`,
            label: describeMove(move),
            move,
          }))
      : [],
    matchResultBanner: input.matchResult
      ? `Winner: ${input.matchResult.winnerIds.join(', ')}`
      : null,
    phase: input.state.state.phase,
    players: input.participants.map((participant) => ({
      controller: participant.controller,
      displayName: participant.displayName,
      hasFolded: input.state.state.foldedPlayerIds.includes(
        participant.playerId,
      ),
      isActive: participant.playerId === input.state.activePlayerId,
      isViewer: participant.playerId === input.viewerPlayerId,
      playerId: participant.playerId,
      stack: input.state.state.stacks[participant.playerId] ?? 0,
      visibleCards:
        participant.playerId === input.viewerPlayerId ||
        input.state.state.phase === 'complete'
          ? [...(input.state.state.hands[participant.playerId] ?? [])]
          : [],
    })),
    pot: input.state.state.pot,
    status: input.state.state.lastEvent,
    viewerPlayerId: input.viewerPlayerId,
  };
}
