import { describe, expect, it } from 'vitest';

import { recentMoveLines } from '@/apps/showcase/components/game-session/table-guidance';

describe('recentMoveLines', () => {
  it('puts the events of one move on one line and leaves out silent events', () => {
    expect(
      recentMoveLines([['played', 'drew'], ['won']], (event) =>
        event === 'won' ? null : `${event}.`,
      ),
    ).toEqual(['played. drew.']);
  });

  it('keeps only the newest moves', () => {
    expect(
      recentMoveLines(
        [['one'], ['two'], ['three'], ['four'], ['five']],
        (event) => event,
      ),
    ).toEqual(['two', 'three', 'four', 'five']);
  });
});
