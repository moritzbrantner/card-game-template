import type { MatchState, PlayerId } from '@repo/game-contracts';
import type { TransitionResult } from '@repo/game-engine';

import {
  cloneHands,
  drawCards,
  nextPlayerId,
  rotateHands,
} from './match-state.ts';
import { getPlayableCards, isUnoPlayCardMove } from './moves.ts';
import type {
  UnoCard,
  UnoDrawCardMove,
  UnoEvent,
  UnoMove,
  UnoPassMove,
  UnoPlayCardMove,
  UnoState,
} from './types.ts';

type UnoTransition = TransitionResult<UnoState, UnoEvent>;
type DrawPenaltySource = NonNullable<UnoState['pendingDrawSource']>;

const DRAW_PENALTIES: Record<
  DrawPenaltySource,
  { amount: number; label: string }
> = {
  'draw-two': { amount: 2, label: 'draw two' },
  'wild-draw-four': { amount: 4, label: 'wild draw four' },
};
const MISSED_UNO_CALL_PENALTY = 2;

function applyDrawCard(
  state: MatchState<UnoState>,
  move: UnoDrawCardMove,
): UnoTransition {
  const { pendingDrawAmount, pendingDrawSource, direction } = state.state;
  const answersPenalty = pendingDrawAmount > 0;
  const amount = answersPenalty ? pendingDrawAmount : 1;
  const drawn = drawCards(state.state, amount);
  const hands = cloneHands(state.state.hands);
  hands[move.playerId] = [...(hands[move.playerId] ?? []), ...drawn.drawnCards];

  const drawnCard = drawn.drawnCards[0];
  const canPlayDrawnCard =
    !answersPenalty &&
    drawnCard !== undefined &&
    getPlayableCards(
      {
        ...state.state,
        drawPile: drawn.drawPile,
        discardPile: drawn.discardPile,
        drawnCardThisTurnId: drawnCard.id,
        hands,
      },
      move.playerId,
    ).some((card) => card.id === drawnCard.id);

  return {
    events: [
      {
        type: 'cards-drawn',
        playerId: move.playerId,
        amount: drawn.drawnCards.length,
        source: pendingDrawSource ?? 'draw',
        cardIds: drawn.drawnCards.map((card) => card.id),
      },
    ],
    state: {
      ...state,
      turn: state.turn + 1,
      activePlayerId: canPlayDrawnCard
        ? move.playerId
        : nextPlayerId(state.players, move.playerId, direction),
      state: {
        ...state.state,
        discardPile: drawn.discardPile,
        drawPile: drawn.drawPile,
        drawnCardThisTurnId: canPlayDrawnCard ? drawnCard.id : null,
        hands,
        lastEvent:
          amount > 1
            ? `${move.playerId} drew ${amount} cards`
            : `${move.playerId} drew a card`,
        pendingDrawAmount: 0,
        pendingDrawSource: null,
      },
    },
  };
}

function applyPass(
  state: MatchState<UnoState>,
  move: UnoPassMove,
): UnoTransition {
  return {
    events: [
      {
        type: 'turn-passed',
        playerId: move.playerId,
      },
    ],
    state: {
      ...state,
      turn: state.turn + 1,
      activePlayerId: nextPlayerId(
        state.players,
        move.playerId,
        state.state.direction,
      ),
      state: {
        ...state.state,
        drawnCardThisTurnId: null,
        lastEvent: `${move.playerId} passed`,
      },
    },
  };
}

function applyPlayCard(
  state: MatchState<UnoState>,
  move: UnoPlayCardMove,
): UnoTransition {
  const { players } = state;
  const { rules } = state.state;
  const { playerId } = move;
  const hands = cloneHands(state.state.hands);
  const card = (hands[playerId] ?? []).find(
    (candidate) => candidate.id === move.payload.cardId,
  );

  if (!card) {
    throw new Error(
      `Card ${move.payload.cardId} is not in hand for ${playerId}`,
    );
  }

  hands[playerId] = (hands[playerId] ?? []).filter(
    (candidate) => candidate.id !== card.id,
  );

  let direction = state.state.direction;
  let discardPile: readonly UnoCard[] = [...state.state.discardPile, card];
  let drawPile = state.state.drawPile;
  const currentColor =
    card.color === 'wild' ? (move.payload.chosenColor ?? 'red') : card.color;
  let pendingDrawAmount = 0;
  let pendingDrawSource: UnoState['pendingDrawSource'] = null;
  let lastEvent = `${playerId} played ${card.label}`;
  let activePlayerId = nextPlayerId(players, playerId, direction);
  const events: UnoEvent[] = [
    {
      type: 'card-played',
      playerId,
      cardId: card.id,
      cardKind: card.kind,
      cardColor: card.color,
      ...(card.value === undefined ? {} : { cardValue: card.value }),
      resultingColor: currentColor,
      saidUno: Boolean(move.payload.sayUno),
      ...(move.payload.targetPlayerId
        ? { targetPlayerId: move.payload.targetPlayerId }
        : {}),
    },
  ];

  function dealPenalty(
    targetPlayerId: PlayerId,
    amount: number,
    source: DrawPenaltySource | 'uno-penalty',
  ) {
    const drawn = drawCards(
      { ...state.state, discardPile, drawPile, hands },
      amount,
    );
    drawPile = drawn.drawPile;
    discardPile = drawn.discardPile;
    hands[targetPlayerId] = [
      ...(hands[targetPlayerId] ?? []),
      ...drawn.drawnCards,
    ];
    events.push({
      type: 'cards-drawn',
      playerId: targetPlayerId,
      amount: drawn.drawnCards.length,
      source,
      cardIds: drawn.drawnCards.map((drawnCard) => drawnCard.id),
    });
  }

  if (rules.sevenZero && card.kind === 'number') {
    const { targetPlayerId } = move.payload;

    if (card.value === 7 && targetPlayerId) {
      const playerHand = hands[playerId] ?? [];
      hands[playerId] = [...(hands[targetPlayerId] ?? [])];
      hands[targetPlayerId] = [...playerHand];
      events.push({ type: 'hands-swapped', playerId, targetPlayerId });
      lastEvent = `${playerId} swapped hands with ${targetPlayerId}`;
    }

    if (card.value === 0) {
      Object.assign(hands, rotateHands(players, hands, direction));
      events.push({ type: 'hands-rotated', playerId, direction });
      lastEvent = `${playerId} rotated every hand`;
    }
  }

  if (card.kind === 'reverse') {
    if (players.length === 2) {
      events.push({
        type: 'player-skipped',
        playerId,
        skippedPlayerId: activePlayerId,
      });
      activePlayerId = playerId;
      lastEvent = `${playerId} reversed play and skipped the opponent`;
    } else {
      direction = direction === 1 ? -1 : 1;
      events.push({ type: 'direction-reversed', playerId, direction });
      activePlayerId = nextPlayerId(players, playerId, direction);
      lastEvent = `${playerId} reversed the turn order`;
    }
  }

  if (card.kind === 'skip') {
    events.push({
      type: 'player-skipped',
      playerId,
      skippedPlayerId: activePlayerId,
    });
    activePlayerId = nextPlayerId(players, playerId, direction, 2);
    lastEvent = `${playerId} skipped the next player`;
  }

  if (card.kind === 'wild') {
    lastEvent = `${playerId} changed the color to ${currentColor}`;
  }

  if (card.kind === 'draw-two' || card.kind === 'wild-draw-four') {
    const penalty = DRAW_PENALTIES[card.kind];
    const targetPlayerId = activePlayerId;

    if (rules.drawStacking) {
      pendingDrawAmount = state.state.pendingDrawAmount + penalty.amount;
      pendingDrawSource = card.kind;
      events.push({
        type: 'draw-penalty-stacked',
        playerId,
        targetPlayerId,
        source: card.kind,
        amount: pendingDrawAmount,
      });
      lastEvent = `${playerId} stacked a ${penalty.label}`;
    } else {
      dealPenalty(targetPlayerId, penalty.amount, card.kind);
      activePlayerId = nextPlayerId(players, targetPlayerId, direction);
      lastEvent = `${playerId} forced ${targetPlayerId} to draw ${penalty.amount}`;
    }
  }

  if (
    rules.requireUnoCall &&
    (hands[playerId] ?? []).length === 1 &&
    !move.payload.sayUno
  ) {
    dealPenalty(playerId, MISSED_UNO_CALL_PENALTY, 'uno-penalty');
    lastEvent = `${playerId} forgot to call UNO and drew ${MISSED_UNO_CALL_PENALTY} cards`;
  }

  const winnerPlayerId = (hands[playerId] ?? []).length === 0 ? playerId : null;

  if (winnerPlayerId) {
    events.push({ type: 'winner-declared', playerId: winnerPlayerId });
  }

  return {
    events,
    state: {
      ...state,
      activePlayerId,
      turn: state.turn + 1,
      state: {
        ...state.state,
        currentColor,
        direction,
        discardPile,
        drawPile,
        drawnCardThisTurnId: null,
        hands,
        lastEvent,
        pendingDrawAmount,
        pendingDrawSource,
        winnerPlayerId,
      },
    },
  };
}

export function applyUnoMove(
  state: MatchState<UnoState>,
  move: UnoMove,
): UnoTransition {
  if (isUnoPlayCardMove(move)) {
    return applyPlayCard(state, move);
  }

  return move.kind === 'pass'
    ? applyPass(state, move)
    : applyDrawCard(state, move);
}
