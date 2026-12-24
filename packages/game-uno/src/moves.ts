import type { PlayerId, PlayerProfile } from '@repo/game-contracts';

import { COLORS } from './cards.ts';
import { getTopDiscard } from './match-state.ts';
import { createUnoPlayPayload } from './parsing.ts';
import type { UnoCard, UnoPlayCardMove, UnoState } from './types.ts';

function matchesCurrentDiscard(card: UnoCard, state: UnoState): boolean {
  const topDiscard = getTopDiscard(state);

  if (card.color === state.currentColor) {
    return true;
  }

  if (
    card.kind === 'number' &&
    topDiscard.kind === 'number' &&
    card.value === topDiscard.value
  ) {
    return true;
  }

  return card.kind !== 'number' && card.kind === topDiscard.kind;
}

export function matchesExactFace(card: UnoCard, otherCard: UnoCard): boolean {
  return (
    card.color === otherCard.color &&
    card.kind === otherCard.kind &&
    card.value === otherCard.value
  );
}

function canPlayWildDrawFour(state: UnoState, playerId: PlayerId): boolean {
  if (state.pendingDrawAmount > 0 && state.rules.drawStacking) {
    return true;
  }

  const hand = state.hands[playerId] ?? [];
  return !hand.some((card) => card.color === state.currentColor);
}

export function getPlayableCards(
  state: UnoState,
  playerId: PlayerId,
): UnoCard[] {
  const hand = [...(state.hands[playerId] ?? [])];

  if (state.pendingDrawAmount > 0) {
    if (!state.rules.drawStacking) {
      return [];
    }

    return hand.filter((card) => {
      if (card.kind === 'draw-two') {
        return true;
      }

      if (card.kind === 'wild-draw-four') {
        return canPlayWildDrawFour(state, playerId);
      }

      return false;
    });
  }

  return hand.filter((card) => {
    if (state.drawnCardThisTurnId && card.id !== state.drawnCardThisTurnId) {
      return false;
    }

    if (card.kind === 'wild') {
      return true;
    }

    if (card.kind === 'wild-draw-four') {
      return canPlayWildDrawFour(state, playerId);
    }

    return matchesCurrentDiscard(card, state);
  });
}

export function createPlayCardMoves(
  state: UnoState,
  playerId: PlayerId,
  card: UnoCard,
  players: readonly PlayerProfile[],
): UnoPlayCardMove[] {
  const hand = state.hands[playerId] ?? [];
  const remainingCardsAfterPlay = hand.length - 1;
  const sayUnoValues =
    state.rules.requireUnoCall && remainingCardsAfterPlay === 1
      ? [false, true]
      : [true];
  const targetPlayerIds =
    state.rules.sevenZero && card.kind === 'number' && card.value === 7
      ? players
          .filter((player) => player.playerId !== playerId)
          .map((player) => player.playerId)
      : [undefined];
  const chosenColors =
    card.kind === 'wild' || card.kind === 'wild-draw-four'
      ? COLORS
      : [undefined];

  const moves: UnoPlayCardMove[] = [];

  for (const sayUno of sayUnoValues) {
    for (const targetPlayerId of targetPlayerIds) {
      for (const chosenColor of chosenColors) {
        moves.push({
          playerId,
          kind: 'play-card',
          createdAt: '2026-04-17T12:00:00.000Z',
          payload: createUnoPlayPayload({
            cardId: card.id,
            chosenColor,
            sayUno,
            targetPlayerId,
          }),
        });
      }
    }
  }

  return moves;
}
