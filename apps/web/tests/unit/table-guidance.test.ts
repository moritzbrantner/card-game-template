import { describe, expect, it } from 'vitest';

import { describeRecentMoves } from '@/apps/showcase/components/game-session/table-guidance';

const players = [
  { displayName: 'Player One', playerId: 'p1' },
  { displayName: 'House Bot', playerId: 'p2' },
];

function historyOf(...events: string[]) {
  return events.map((lastEvent) => ({ state: { lastEvent } }));
}

describe('describeRecentMoves', () => {
  it('shows names instead of player ids and leaves out the start of the match', () => {
    expect(
      describeRecentMoves(
        historyOf('Opening discard: Green 2', 'p2 forced p1 to draw 2'),
        players,
      ),
    ).toEqual(['House Bot forced Player One to draw 2']);
  });

  it('keeps only the newest moves', () => {
    expect(
      describeRecentMoves(
        historyOf('start', 'one', 'two', 'three', 'four', 'five'),
        players,
      ),
    ).toEqual(['two', 'three', 'four', 'five']);
  });
});
