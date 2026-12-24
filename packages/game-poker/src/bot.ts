import type { PlayerId } from '@repo/game-contracts';
import { createSeededRandom } from '@repo/game-engine';
import type {
  LocalGameSessionBot,
  SessionParticipant,
} from '@repo/game-session';

import type { PokerBetMove, PokerMove, PokerState } from './types.ts';

export function createPokerBots(
  participants: readonly SessionParticipant[],
  seed: number | string = 'poker-bot',
): Partial<Record<PlayerId, LocalGameSessionBot<PokerState, PokerMove>>> {
  return Object.fromEntries(
    participants
      .filter((participant) => participant.controller === 'bot')
      .map((participant) => {
        const bot: LocalGameSessionBot<PokerState, PokerMove> = {
          chooseMove({ legalMoves, playerId, state }) {
            const ownMoves = legalMoves.filter(
              (move) => move.playerId === playerId,
            );
            const check = ownMoves.find((move) => move.kind === 'check');
            const call = ownMoves.find((move) => move.kind === 'call');
            const bets = ownMoves.filter(
              (move): move is PokerBetMove => move.kind === 'bet',
            );
            const random = createSeededRandom(
              `${seed}:${state.turn}:${playerId}`,
            );

            if (check && bets.length > 0 && random() > 0.72) {
              return bets[0] ?? null;
            }

            return (
              check ??
              call ??
              ownMoves.find((move) => move.kind === 'fold') ??
              null
            );
          },
        };

        return [participant.playerId, bot] as const;
      }),
  );
}
