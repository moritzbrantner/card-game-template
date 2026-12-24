import type { PokerCard, PokerRank, PokerSuit } from './types.ts';

const SUITS: readonly PokerSuit[] = ['clubs', 'diamonds', 'hearts', 'spades'];
const RANKS: readonly PokerRank[] = [
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
  'K',
  'A',
];
export const RANK_VALUES = new Map<PokerRank, number>(
  RANKS.map((rank, index) => [rank, index + 2]),
);

export function createDeck(): PokerCard[] {
  return SUITS.flatMap((suit) =>
    RANKS.map((rank) => ({
      id: `${rank.toLowerCase()}-${suit}`,
      label: `${rank} ${suit}`,
      rank,
      suit,
    })),
  );
}
