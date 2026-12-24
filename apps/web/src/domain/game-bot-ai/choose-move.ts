import type { GameMove } from '@repo/game-contracts';
import { createSeededRandom } from '@repo/game-engine';

type ScoreMoveInput<TMove extends GameMove> = {
  moves: readonly TMove[];
  seed: number | string;
  score: (move: TMove) => number;
};

export function chooseTopScoredMove<TMove extends GameMove>({
  moves,
  seed,
  score,
}: ScoreMoveInput<TMove>): TMove | null {
  if (moves.length === 0) {
    return null;
  }

  const scoredMoves = moves.map((move) => ({
    move,
    score: score(move),
  }));
  const topScore = Math.max(...scoredMoves.map((entry) => entry.score));
  const finalists = scoredMoves
    .filter((entry) => entry.score === topScore)
    .map((entry) => entry.move);

  if (finalists.length === 1) {
    return finalists[0] ?? null;
  }

  const fingerprint = finalists.map((move) => JSON.stringify(move)).join('|');
  const random = createSeededRandom(`${seed}:${fingerprint}`);
  const index = Math.floor(random() * finalists.length);

  return finalists[index] ?? finalists[0] ?? null;
}
