import type { PlayerId } from '@repo/game-contracts';
import type {
  LocalGameSessionBot,
  SessionParticipant,
} from '@repo/game-session';

import type { TcgMove, TcgState } from './types.ts';

function moveScore(move: TcgMove, state: TcgState): number {
  if (move.kind === 'attack') {
    return move.payload.targetPlayerId ? 400 : 300;
  }

  if (move.kind === 'play-card') {
    const card = state.hands[move.playerId]?.find(
      (candidate) => candidate.id === move.payload.cardId,
    );
    return card?.kind === 'creature'
      ? 200 + card.cost
      : 250 + (card?.cost ?? 0);
  }

  return 0;
}

export function createTcgBots(
  participants: readonly SessionParticipant[],
): Partial<Record<PlayerId, LocalGameSessionBot<TcgState, TcgMove>>> {
  return Object.fromEntries(
    participants
      .filter((participant) => participant.controller === 'bot')
      .map((participant) => {
        const bot: LocalGameSessionBot<TcgState, TcgMove> = {
          chooseMove({ legalMoves, playerId, state }) {
            const ownMoves = legalMoves.filter(
              (move) => move.playerId === playerId,
            );
            const proactiveMoves = ownMoves.filter(
              (move) => move.kind !== 'end-turn',
            );

            if (proactiveMoves.length > 0) {
              return (
                [...proactiveMoves].sort(
                  (left, right) =>
                    moveScore(right, state.state) -
                    moveScore(left, state.state),
                )[0] ?? null
              );
            }

            return ownMoves.find((move) => move.kind === 'end-turn') ?? null;
          },
        };

        return [participant.playerId, bot] as const;
      }),
  );
}
