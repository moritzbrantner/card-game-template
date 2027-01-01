import type { MatchState, PlayerId, PlayerProfile } from '@repo/game-contracts';

import { getTopDiscard } from './match-state.ts';
import { createUnoPlayPayload } from './parsing.ts';
import {
  UNO_COLORS,
  type UnoCard,
  type UnoMove,
  type UnoPlayCardMove,
  type UnoState,
} from './types.ts';

export function isUnoPlayCardMove(move: UnoMove): move is UnoPlayCardMove {
  return move.kind === 'play-card';
}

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

function matchesExactFace(card: UnoCard, otherCard: UnoCard): boolean {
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

function createPlayCardMoves(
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
      ? UNO_COLORS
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

export function listUnoLegalMoves(
  state: MatchState<UnoState>,
): readonly UnoMove[] {
  if (state.state.winnerPlayerId) {
    return [];
  }

  const legalMoves: UnoMove[] = [];
  const activePlayerId = state.activePlayerId;
  const activePlayableCards = getPlayableCards(state.state, activePlayerId);

  for (const card of activePlayableCards) {
    legalMoves.push(
      ...createPlayCardMoves(state.state, activePlayerId, card, state.players),
    );
  }

  if (state.state.pendingDrawAmount > 0) {
    legalMoves.push({
      playerId: activePlayerId,
      kind: 'draw-card',
      createdAt: '2026-04-17T12:00:00.000Z',
      payload: {},
    });
  } else if (state.state.drawnCardThisTurnId) {
    legalMoves.push({
      playerId: activePlayerId,
      kind: 'pass',
      createdAt: '2026-04-17T12:00:00.000Z',
      payload: {},
    });
  } else if (activePlayableCards.length === 0) {
    legalMoves.push({
      playerId: activePlayerId,
      kind: 'draw-card',
      createdAt: '2026-04-17T12:00:00.000Z',
      payload: {},
    });
  }

  if (
    state.state.rules.jumpIn &&
    state.state.pendingDrawAmount === 0 &&
    !state.state.drawnCardThisTurnId
  ) {
    const topDiscard = getTopDiscard(state.state);

    for (const player of state.players) {
      if (player.playerId === activePlayerId) {
        continue;
      }

      for (const card of state.state.hands[player.playerId] ?? []) {
        if (!matchesExactFace(card, topDiscard)) {
          continue;
        }

        legalMoves.push(
          ...createPlayCardMoves(
            state.state,
            player.playerId,
            card,
            state.players,
          ),
        );
      }
    }
  }

  return legalMoves;
}
