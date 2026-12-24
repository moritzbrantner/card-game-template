import type { MatchState, PlayerId } from '@repo/game-contracts';

import { opponentOf } from './match-state.ts';
import type { TcgMove, TcgState } from './types.ts';

export function legalMovesForPlayer(
  state: MatchState<TcgState>,
  playerId: PlayerId,
): TcgMove[] {
  if (state.state.winnerPlayerId || state.activePlayerId !== playerId) {
    return [];
  }

  const moves: TcgMove[] = [];
  const opponentId = opponentOf(state.players, playerId);
  const mana = state.state.mana[playerId] ?? 0;
  const battlefield = state.state.battlefield[playerId] ?? [];

  for (const card of state.state.hands[playerId] ?? []) {
    if (card.cost > mana) {
      continue;
    }

    if (card.kind === 'creature') {
      if (battlefield.length >= state.state.rules.maxBattlefieldSize) {
        continue;
      }

      moves.push({
        playerId,
        kind: 'play-card',
        createdAt: '2026-04-21T12:00:00.000Z',
        payload: {
          cardId: card.id,
        },
      });
      continue;
    }

    if (card.effect === 'deal-2') {
      moves.push({
        playerId,
        kind: 'play-card',
        createdAt: '2026-04-21T12:00:00.000Z',
        payload: {
          cardId: card.id,
          targetPlayerId: opponentId,
        },
      });

      for (const unit of state.state.battlefield[opponentId] ?? []) {
        moves.push({
          playerId,
          kind: 'play-card',
          createdAt: '2026-04-21T12:00:00.000Z',
          payload: {
            cardId: card.id,
            targetUnitId: unit.id,
          },
        });
      }
    }

    if (card.effect === 'heal-2') {
      moves.push({
        playerId,
        kind: 'play-card',
        createdAt: '2026-04-21T12:00:00.000Z',
        payload: {
          cardId: card.id,
          targetPlayerId: playerId,
        },
      });
    }
  }

  for (const unit of battlefield) {
    if (state.state.exhaustedUnitIds.includes(unit.id)) {
      continue;
    }

    moves.push({
      playerId,
      kind: 'attack',
      createdAt: '2026-04-21T12:00:00.000Z',
      payload: {
        attackerUnitId: unit.id,
        targetPlayerId: opponentId,
      },
    });

    for (const target of state.state.battlefield[opponentId] ?? []) {
      moves.push({
        playerId,
        kind: 'attack',
        createdAt: '2026-04-21T12:00:00.000Z',
        payload: {
          attackerUnitId: unit.id,
          targetUnitId: target.id,
        },
      });
    }
  }

  moves.push({
    playerId,
    kind: 'end-turn',
    createdAt: '2026-04-21T12:00:00.000Z',
    payload: {},
  });

  return moves;
}
