import assert from 'node:assert/strict';
import test from 'node:test';

import type { PlayerProfile } from '@repo/game-contracts';

import {
  choosePhase10Move,
  createPhase10Adapter,
  PHASE_10_EVENT_TYPES,
  type Phase10Event,
} from '../src/index.ts';

const adapter = createPhase10Adapter();
const players: readonly PlayerProfile[] = [
  { playerId: 'p1', displayName: 'Alice', seat: 1 },
  { playerId: 'p2', displayName: 'Bob', seat: 2 },
  { playerId: 'p3', displayName: 'Casey', seat: 3 },
];

test('every move of a bot match reports what it did as data, and the stored sentence stays as it was', () => {
  const seen = new Set<Phase10Event['type']>();

  for (const seed of ['events-1', 'events-2', 'events-3']) {
    let state = adapter.createInitialState({
      matchId: `match-${seed}`,
      players,
      setup: {
        seed,
        phases: [
          {
            id: 'phase-1',
            label: '',
            requirements: [{ type: 'set', size: 3 }],
          },
          {
            id: 'phase-2',
            label: '',
            requirements: [{ type: 'run', size: 4 }],
          },
        ],
      },
      executionMode: 'local',
    });

    for (
      let step = 0;
      step < 20_000 && !state.state.winnerPlayerId;
      step += 1
    ) {
      const playerId = state.activePlayerId;
      const move = choosePhase10Move({
        legalMoves: adapter.listLegalMoves(state),
        playerId,
        seed: `${seed}-${step}`,
        state,
      });

      assert.ok(move, `no move for ${playerId}`);

      const transition = adapter.applyMove(state, move);
      const next = transition.state;
      const [event, followUp, ...rest] = transition.events ?? [];
      const hand = state.state.hands[playerId] ?? [];

      assert.ok(event);
      assert.deepEqual(rest, []);
      seen.add(event.type);

      switch (move.kind) {
        case 'draw-card':
          if (move.payload.source === 'discard') {
            const card = state.state.discardPile.at(-1);

            assert.deepEqual(event, { type: 'discard-taken', playerId, card });
            assert.equal(
              next.state.lastEvent,
              `${playerId} picked up ${card?.label}`,
            );
          } else {
            assert.deepEqual(event, { type: 'card-drawn', playerId });
            assert.equal(
              next.state.lastEvent,
              `${playerId} drew from the pile`,
            );
          }
          break;
        case 'lay-phase':
          assert.deepEqual(event, {
            type: 'phase-laid',
            playerId,
            phaseNumber: state.state.phases[playerId]?.phaseNumber,
          });
          break;
        case 'hit-phase':
          assert.deepEqual(event, {
            type: 'phase-hit',
            playerId,
            targetPlayerId: move.payload.targetPlayerId,
            groupIndex: move.payload.groupIndex,
            card: hand.find((card) => card.id === move.payload.cardId),
          });
          break;
        case 'discard-card': {
          const card = hand.find(
            (candidate) => candidate.id === move.payload.cardId,
          );

          assert.deepEqual(
            event,
            move.payload.targetPlayerId
              ? {
                  type: 'player-skipped',
                  playerId,
                  skippedPlayerId: move.payload.targetPlayerId,
                }
              : { type: 'card-discarded', playerId, card },
          );
          break;
        }
      }

      if (next.state.winnerPlayerId) {
        assert.deepEqual(followUp, { type: 'winner-declared', playerId });
      } else if (next.state.round > state.state.round) {
        assert.deepEqual(followUp, {
          type: 'round-started',
          round: next.state.round,
        });
        assert.equal(next.state.lastEvent, `Round ${next.state.round} started`);
      } else {
        assert.equal(followUp, undefined);

        if (event.type === 'card-discarded') {
          assert.equal(
            next.state.lastEvent,
            `${playerId} discarded ${event.card.label}`,
          );
        }
      }

      if (followUp) {
        seen.add(followUp.type);
      }

      state = next;
    }

    assert.ok(state.state.winnerPlayerId, `${seed} did not finish`);
  }

  assert.deepEqual([...seen].sort(), [...PHASE_10_EVENT_TYPES].sort());
});
