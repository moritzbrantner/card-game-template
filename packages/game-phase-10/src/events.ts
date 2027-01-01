import type { MatchState } from '@repo/game-contracts';

import type { Phase10Event, Phase10Move, Phase10State } from './types.ts';

/** What a move did, as data a page can put into words in its own language. */
export function describePhase10Transition(
  previous: MatchState<Phase10State>,
  move: Phase10Move,
  next: MatchState<Phase10State>,
): Phase10Event[] {
  const { playerId } = move;
  const events: Phase10Event[] = [];

  function cardFromHand(cardId: string) {
    const card = previous.state.hands[playerId]?.find(
      (candidate) => candidate.id === cardId,
    );

    if (!card) {
      throw new Error(`Card ${cardId} is not in hand.`);
    }

    return card;
  }

  switch (move.kind) {
    case 'draw-card': {
      const hand = next.state.hands[playerId] ?? [];
      const taken = hand[hand.length - 1];

      events.push(
        move.payload.source === 'discard' && taken
          ? { type: 'discard-taken', playerId, card: taken }
          : { type: 'card-drawn', playerId },
      );
      break;
    }
    case 'lay-phase':
      events.push({
        type: 'phase-laid',
        playerId,
        phaseNumber: previous.state.phases[playerId]?.phaseNumber ?? 1,
      });
      break;
    case 'hit-phase':
      events.push({
        type: 'phase-hit',
        playerId,
        targetPlayerId: move.payload.targetPlayerId,
        groupIndex: move.payload.groupIndex,
        card: cardFromHand(move.payload.cardId),
      });
      break;
    case 'discard-card': {
      const card = cardFromHand(move.payload.cardId);

      events.push(
        card.kind === 'skip' && move.payload.targetPlayerId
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
    events.push({
      type: 'winner-declared',
      playerId: next.state.winnerPlayerId,
    });
  } else if (next.state.round > previous.state.round) {
    events.push({ type: 'round-started', round: next.state.round });
  }

  return events;
}
