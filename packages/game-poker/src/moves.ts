import type { MatchState, PlayerId } from '@repo/game-contracts';

import { canAct } from './betting.ts';
import type { PokerMove, PokerState } from './types.ts';

export function legalMovesForPlayer(
  state: MatchState<PokerState>,
  playerId: PlayerId,
): PokerMove[] {
  if (state.state.phase === 'complete' || !canAct(playerId, state.state)) {
    return [];
  }

  const committed = state.state.betsThisRound[playerId] ?? 0;
  const toCall = state.state.currentBet - committed;
  const moves: PokerMove[] = [];

  if (toCall > 0) {
    moves.push({
      playerId,
      kind: 'fold',
      createdAt: '2026-04-21T12:00:00.000Z',
      payload: {},
    });
    moves.push({
      playerId,
      kind: 'call',
      createdAt: '2026-04-21T12:00:00.000Z',
      payload: {},
    });
    return moves;
  }

  moves.push({
    playerId,
    kind: 'check',
    createdAt: '2026-04-21T12:00:00.000Z',
    payload: {},
  });

  for (const amount of state.state.rules.betSizes) {
    if (amount > 0 && amount <= (state.state.stacks[playerId] ?? 0)) {
      moves.push({
        playerId,
        kind: 'bet',
        createdAt: '2026-04-21T12:00:00.000Z',
        payload: {
          amount,
        },
      });
    }
  }

  return moves;
}
