import type { PlayerId } from '@repo/game-contracts';
import { createSeededRandom } from '@repo/game-engine';
import type {
  LocalGameSessionBot,
  SessionParticipant,
} from '@repo/game-session';

import { canonicalizeUnoMove } from './parsing.ts';
import type { UnoMove, UnoState } from './types.ts';

export function chooseRandomUnoLegalMove(input: {
  legalMoves: readonly UnoMove[];
  playerId: PlayerId;
  seed: number | string;
}): UnoMove | null {
  const ownLegalMoves = input.legalMoves.filter(
    (move) => move.playerId === input.playerId,
  );

  if (ownLegalMoves.length === 0) {
    return null;
  }

  const fingerprint = ownLegalMoves
    .map((move) => JSON.stringify(canonicalizeUnoMove(move)))
    .join('|');
  const random = createSeededRandom(
    `${input.seed}:${input.playerId}:${fingerprint}`,
  );
  const index = Math.floor(random() * ownLegalMoves.length);

  return ownLegalMoves[index] ?? null;
}

export function createUnoBots(
  participants: readonly SessionParticipant[],
  seed: number | string = 'uno-bot',
): Partial<Record<PlayerId, LocalGameSessionBot<UnoState, UnoMove>>> {
  return Object.fromEntries(
    participants
      .filter((participant) => participant.controller === 'bot')
      .map((participant) => {
        const bot: LocalGameSessionBot<UnoState, UnoMove> = {
          chooseMove({ legalMoves, playerId, state }) {
            return chooseRandomUnoLegalMove({
              legalMoves,
              playerId,
              seed: `${seed}:${state.matchId}:${state.turn}`,
            });
          },
        };

        return [participant.playerId, bot] as const;
      }),
  );
}
