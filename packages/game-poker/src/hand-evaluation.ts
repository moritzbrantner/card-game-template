import { RANK_VALUES } from './cards.ts';
import type { PokerCard, PokerHandEvaluation, PokerHandRank } from './types.ts';

const HAND_STRENGTH: Record<PokerHandRank, number> = {
  'high-card': 1,
  pair: 2,
  'two-pair': 3,
  'three-kind': 4,
  straight: 5,
  flush: 6,
  'full-house': 7,
  'four-kind': 8,
  'straight-flush': 9,
};

export function compareScores(
  left: readonly number[],
  right: readonly number[],
): number {
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const diff = (left[index] ?? 0) - (right[index] ?? 0);

    if (diff !== 0) {
      return diff;
    }
  }

  return 0;
}

function evaluateFiveCards(cards: readonly PokerCard[]): PokerHandEvaluation {
  const values = cards
    .map((card) => RANK_VALUES.get(card.rank) ?? 0)
    .sort((left, right) => right - left);
  const counts = new Map<number, number>();

  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }

  const countGroups = [...counts.entries()].sort(
    (left, right) => right[1] - left[1] || right[0] - left[0],
  );
  const isFlush = cards.every((card) => card.suit === cards[0]?.suit);
  const uniqueValues = [...new Set(values)].sort((left, right) => right - left);
  const straightHigh =
    uniqueValues.length === 5 && uniqueValues[0]! - uniqueValues[4]! === 4
      ? uniqueValues[0]!
      : uniqueValues.join(',') === '14,5,4,3,2'
        ? 5
        : null;

  if (isFlush && straightHigh) {
    return {
      description: 'Straight flush',
      rank: 'straight-flush',
      score: [HAND_STRENGTH['straight-flush'], straightHigh],
    };
  }

  if (countGroups[0]?.[1] === 4) {
    return {
      description: 'Four of a kind',
      rank: 'four-kind',
      score: [
        HAND_STRENGTH['four-kind'],
        countGroups[0][0],
        countGroups[1]?.[0] ?? 0,
      ],
    };
  }

  if (countGroups[0]?.[1] === 3 && countGroups[1]?.[1] === 2) {
    return {
      description: 'Full house',
      rank: 'full-house',
      score: [
        HAND_STRENGTH['full-house'],
        countGroups[0][0],
        countGroups[1][0],
      ],
    };
  }

  if (isFlush) {
    return {
      description: 'Flush',
      rank: 'flush',
      score: [HAND_STRENGTH.flush, ...values],
    };
  }

  if (straightHigh) {
    return {
      description: 'Straight',
      rank: 'straight',
      score: [HAND_STRENGTH.straight, straightHigh],
    };
  }

  if (countGroups[0]?.[1] === 3) {
    const kickers = countGroups
      .slice(1)
      .map(([value]) => value)
      .sort((left, right) => right - left);
    return {
      description: 'Three of a kind',
      rank: 'three-kind',
      score: [HAND_STRENGTH['three-kind'], countGroups[0][0], ...kickers],
    };
  }

  if (countGroups[0]?.[1] === 2 && countGroups[1]?.[1] === 2) {
    const pairs = countGroups
      .slice(0, 2)
      .map(([value]) => value)
      .sort((left, right) => right - left);
    return {
      description: 'Two pair',
      rank: 'two-pair',
      score: [HAND_STRENGTH['two-pair'], ...pairs, countGroups[2]?.[0] ?? 0],
    };
  }

  if (countGroups[0]?.[1] === 2) {
    const kickers = countGroups
      .slice(1)
      .map(([value]) => value)
      .sort((left, right) => right - left);
    return {
      description: 'Pair',
      rank: 'pair',
      score: [HAND_STRENGTH.pair, countGroups[0][0], ...kickers],
    };
  }

  return {
    description: 'High card',
    rank: 'high-card',
    score: [HAND_STRENGTH['high-card'], ...values],
  };
}

export function evaluateTexasHoldemHand(
  cards: readonly PokerCard[],
): PokerHandEvaluation {
  if (cards.length < 5) {
    throw new Error('Texas Holdem evaluation requires at least five cards.');
  }

  let best: PokerHandEvaluation | null = null;

  for (let first = 0; first < cards.length - 4; first += 1) {
    for (let second = first + 1; second < cards.length - 3; second += 1) {
      for (let third = second + 1; third < cards.length - 2; third += 1) {
        for (let fourth = third + 1; fourth < cards.length - 1; fourth += 1) {
          for (let fifth = fourth + 1; fifth < cards.length; fifth += 1) {
            const candidate = evaluateFiveCards([
              cards[first]!,
              cards[second]!,
              cards[third]!,
              cards[fourth]!,
              cards[fifth]!,
            ]);

            if (!best || compareScores(candidate.score, best.score) > 0) {
              best = candidate;
            }
          }
        }
      }
    }
  }

  return best!;
}
