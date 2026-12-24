import type { PlayerProfile } from '@repo/game-contracts';

export type SessionParticipant = PlayerProfile & {
  controller: 'human' | 'bot';
};

export function sortPlayersBySeat<TPlayer extends PlayerProfile>(
  players: readonly TPlayer[],
): TPlayer[] {
  return [...players].sort((left, right) => left.seat - right.seat);
}
