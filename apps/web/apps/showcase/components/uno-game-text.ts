import type { UnoEvent, UnoMove } from '@repo/game-uno';

import { unoCardName, type UnoCardText } from '@/components/uno-card-text';
import { fillLabel } from './game-session/table-guidance';

export const UNO_ACTION_TEXT_KEYS = [
  'draw',
  'drawMany',
  'pass',
  'playAs',
] as const;

export const UNO_EVENT_TEXT_KEYS = [
  'played',
  'playedWild',
  'drewOne',
  'drewMany',
  'penaltyOne',
  'penaltyMany',
  'unoPenaltyOne',
  'unoPenaltyMany',
  'passed',
  'reversed',
  'skipped',
  'stacked',
  'swapped',
  'rotated',
] as const;

/**
 * Everything the UNO page says about cards, moves and what happened, as
 * message templates in the language of the page. The rules package reports
 * kinds, colours and values; its own English labels stay in the stored match.
 */
export type UnoGameText = UnoCardText & {
  actions: Record<(typeof UNO_ACTION_TEXT_KEYS)[number], string>;
  events: Record<(typeof UNO_EVENT_TEXT_KEYS)[number], string>;
};

type PlayerNames = (playerId: string) => string;

/** The button text for a move that is not played by choosing a hand card. */
export function describeUnoAction(
  move: UnoMove,
  input: { pendingDrawAmount: number; text: UnoGameText },
) {
  if (move.kind === 'pass') {
    return input.text.actions.pass;
  }

  return input.pendingDrawAmount > 1
    ? fillLabel(input.text.actions.drawMany, {
        count: input.pendingDrawAmount,
      })
    : input.text.actions.draw;
}

function drawnCardsTemplate(
  event: Extract<UnoEvent, { type: 'cards-drawn' }>,
  text: UnoGameText,
) {
  const one = event.amount === 1;

  switch (event.source) {
    case 'draw':
      return one ? text.events.drewOne : text.events.drewMany;
    case 'draw-two':
    case 'wild-draw-four':
      return one ? text.events.penaltyOne : text.events.penaltyMany;
    case 'uno-penalty':
      return one ? text.events.unoPenaltyOne : text.events.unoPenaltyMany;
  }
}

/**
 * One sentence for an event, or `null` for an event the table already shows
 * in another place.
 */
export function describeUnoEvent(
  event: UnoEvent,
  text: UnoGameText,
  playerName: PlayerNames,
): string | null {
  switch (event.type) {
    case 'card-played':
      return fillLabel(
        event.cardColor === 'wild'
          ? text.events.playedWild
          : text.events.played,
        {
          card: unoCardName(
            {
              color: event.cardColor,
              kind: event.cardKind,
              value: event.cardValue,
            },
            text,
          ),
          color: text.colors[event.resultingColor],
          player: playerName(event.playerId),
        },
      );
    case 'cards-drawn':
      return fillLabel(drawnCardsTemplate(event, text), {
        count: event.amount,
        player: playerName(event.playerId),
      });
    case 'turn-passed':
      return fillLabel(text.events.passed, {
        player: playerName(event.playerId),
      });
    case 'direction-reversed':
      return text.events.reversed;
    case 'player-skipped':
      return fillLabel(text.events.skipped, {
        player: playerName(event.skippedPlayerId),
      });
    case 'draw-penalty-stacked':
      return fillLabel(text.events.stacked, {
        count: event.amount,
        player: playerName(event.targetPlayerId),
      });
    case 'hands-swapped':
      return fillLabel(text.events.swapped, {
        player: playerName(event.playerId),
        target: playerName(event.targetPlayerId),
      });
    case 'hands-rotated':
      return text.events.rotated;
    case 'winner-declared':
      // The result box says who won.
      return null;
  }
}
