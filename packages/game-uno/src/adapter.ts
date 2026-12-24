import { shuffleWithSeed } from '@repo/card-kit';
import type { MatchState, PlayerId } from '@repo/game-contracts';
import type { GameAdapter, TransitionResult } from '@repo/game-engine';
import { areMovesEquivalent } from '@repo/game-engine';

import { createDeck } from './cards.ts';
import {
  defaultUnoRules,
  UNO_GAME_VERSION,
  UNO_RULESET_VERSION,
  unoDefinition,
} from './catalog.ts';
import {
  cloneHands,
  createWinnerResult,
  drawCards,
  getTopDiscard,
  nextPlayerId,
  playerIdsAfter,
  rotateHands,
} from './match-state.ts';
import {
  createPlayCardMoves,
  getPlayableCards,
  matchesExactFace,
} from './moves.ts';
import { canonicalizeUnoMove, parseUnoMove, parseUnoSetup } from './parsing.ts';
import type {
  UnoCard,
  UnoEvent,
  UnoMove,
  UnoSetup,
  UnoState,
} from './types.ts';

export function createUnoAdapter(): GameAdapter<
  UnoSetup,
  UnoState,
  UnoMove,
  UnoEvent
> {
  return {
    definition: unoDefinition,
    metadata: {
      gameVersion: UNO_GAME_VERSION,
      rulesetVersion: UNO_RULESET_VERSION,
    },
    validateSetup: parseUnoSetup,
    validateMove: parseUnoMove,
    canonicalizeMove: canonicalizeUnoMove,
    createInitialState({
      executionMode,
      matchId,
      players,
      setup,
    }): MatchState<UnoState> {
      if (players.length < 2 || players.length > 4) {
        throw new Error('UNO-style sample supports between 2 and 4 seats.');
      }

      const seed = setup.seed ?? 'uno-style';
      const deck = shuffleWithSeed(createDeck(), seed);
      const hands: Record<PlayerId, readonly UnoCard[]> = {};
      let deckIndex = 0;

      for (const player of players) {
        hands[player.playerId] = deck.slice(deckIndex, deckIndex + 7);
        deckIndex += 7;
      }

      let openingDiscard = deck[deckIndex]!;

      // Wilds cannot open the discard pile, so they go under the draw pile.
      const skippedWilds: UnoCard[] = [];

      while (openingDiscard.color === 'wild') {
        skippedWilds.push(openingDiscard);
        deckIndex += 1;
        openingDiscard = deck[deckIndex]!;
      }

      return {
        matchId,
        gameId: unoDefinition.gameId,
        players,
        activePlayerId: players[0]!.playerId,
        turn: 1,
        executionMode,
        state: {
          currentColor: openingDiscard.color,
          direction: 1,
          discardPile: [openingDiscard],
          drawPile: [...deck.slice(deckIndex + 1), ...skippedWilds],
          drawnCardThisTurnId: null,
          hands,
          lastEvent: `Opening discard: ${openingDiscard.label}`,
          pendingDrawAmount: 0,
          pendingDrawSource: null,
          rules: {
            ...defaultUnoRules,
            ...setup.rules,
          },
          seed,
          winnerPlayerId: null,
        },
      };
    },
    listLegalMoves(state): readonly UnoMove[] {
      if (state.state.winnerPlayerId) {
        return [];
      }

      const legalMoves: UnoMove[] = [];
      const activePlayerId = state.activePlayerId;
      const activePlayableCards = getPlayableCards(state.state, activePlayerId);

      for (const card of activePlayableCards) {
        legalMoves.push(
          ...createPlayCardMoves(
            state.state,
            activePlayerId,
            card,
            state.players,
          ),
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
    },
    selectActor({ state, legalMoves }): PlayerId | null {
      if (state.state.rules.jumpIn) {
        for (const playerId of playerIdsAfter(
          state.players,
          state.activePlayerId,
        )) {
          if (
            legalMoves.some(
              (move) => move.playerId === playerId && move.kind === 'play-card',
            )
          ) {
            return playerId;
          }
        }
      }

      return state.activePlayerId;
    },
    isLegalMove(state, move): boolean {
      return this.listLegalMoves(state).some((candidate) =>
        areMovesEquivalent(candidate, move),
      );
    },
    applyMove(state, move): TransitionResult<UnoState, UnoEvent> {
      const nextHands = cloneHands(state.state.hands);

      if (move.kind === 'draw-card') {
        const events: UnoEvent[] = [];
        const amount =
          state.state.pendingDrawAmount > 0 ? state.state.pendingDrawAmount : 1;
        const drawn = drawCards(state.state, amount);
        nextHands[move.playerId] = [
          ...(nextHands[move.playerId] ?? []),
          ...drawn.drawnCards,
        ];
        events.push({
          type: 'cards-drawn',
          playerId: move.playerId,
          amount: drawn.drawnCards.length,
          source: state.state.pendingDrawSource ?? 'draw',
          cardIds: drawn.drawnCards.map((card) => card.id),
        });

        const endsTurn = amount > 1 || state.state.pendingDrawAmount > 0;
        const drawnCard = drawn.drawnCards[0] ?? null;
        const canPlayDrawnCard =
          !endsTurn &&
          Boolean(
            drawnCard &&
            getPlayableCards(
              {
                ...state.state,
                drawPile: drawn.drawPile,
                discardPile: drawn.discardPile,
                drawnCardThisTurnId: drawnCard.id,
                hands: nextHands,
              },
              move.playerId,
            ).some((card) => card.id === drawnCard.id),
          );

        return {
          events,
          state: {
            ...state,
            turn: state.turn + 1,
            activePlayerId:
              endsTurn || !canPlayDrawnCard
                ? nextPlayerId(
                    state.players,
                    move.playerId,
                    state.state.direction,
                  )
                : move.playerId,
            state: {
              ...state.state,
              discardPile: drawn.discardPile,
              drawPile: drawn.drawPile,
              drawnCardThisTurnId:
                endsTurn || !canPlayDrawnCard ? null : drawnCard!.id,
              hands: nextHands,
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

      if (move.kind === 'pass') {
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

      const card = (nextHands[move.playerId] ?? []).find(
        (candidate) => candidate.id === move.payload.cardId,
      );

      if (!card) {
        throw new Error(
          `Card ${move.payload.cardId} is not in hand for ${move.playerId}`,
        );
      }

      nextHands[move.playerId] = (nextHands[move.playerId] ?? []).filter(
        (candidate) => candidate.id !== card.id,
      );

      let direction = state.state.direction;
      let discardPile = [...state.state.discardPile, card];
      let drawPile = [...state.state.drawPile];
      const currentColor =
        card.color === 'wild'
          ? (move.payload.chosenColor ?? 'red')
          : card.color;
      let pendingDrawAmount = 0;
      let pendingDrawSource: UnoState['pendingDrawSource'] = null;
      let lastEvent = `${move.playerId} played ${card.label}`;
      let activePlayerId = nextPlayerId(
        state.players,
        move.playerId,
        direction,
      );
      const events: UnoEvent[] = [
        {
          type: 'card-played',
          playerId: move.playerId,
          cardId: card.id,
          cardKind: card.kind,
          cardColor: card.color,
          resultingColor:
            card.color === 'wild'
              ? (move.payload.chosenColor ?? 'red')
              : card.color,
          saidUno: Boolean(move.payload.sayUno),
          ...(move.payload.targetPlayerId
            ? { targetPlayerId: move.payload.targetPlayerId }
            : {}),
        },
      ];

      if (
        state.state.rules.sevenZero &&
        card.kind === 'number' &&
        card.value === 7 &&
        move.payload.targetPlayerId
      ) {
        const targetPlayerId = move.payload.targetPlayerId;
        const playerHand = nextHands[move.playerId] ?? [];
        nextHands[move.playerId] = [...(nextHands[targetPlayerId] ?? [])];
        nextHands[targetPlayerId] = [...playerHand];
        events.push({
          type: 'hands-swapped',
          playerId: move.playerId,
          targetPlayerId,
        });
        lastEvent = `${move.playerId} swapped hands with ${targetPlayerId}`;
      }

      if (
        state.state.rules.sevenZero &&
        card.kind === 'number' &&
        card.value === 0
      ) {
        const rotated = rotateHands(state.players, nextHands, direction);
        Object.assign(nextHands, rotated);
        events.push({
          type: 'hands-rotated',
          playerId: move.playerId,
          direction,
        });
        lastEvent = `${move.playerId} rotated every hand`;
      }

      if (card.kind === 'reverse') {
        if (state.players.length === 2) {
          events.push({
            type: 'player-skipped',
            playerId: move.playerId,
            skippedPlayerId: nextPlayerId(
              state.players,
              move.playerId,
              direction,
            ),
          });
          activePlayerId = move.playerId;
          lastEvent = `${move.playerId} reversed play and skipped the opponent`;
        } else {
          direction = state.state.direction === 1 ? -1 : 1;
          events.push({
            type: 'direction-reversed',
            playerId: move.playerId,
            direction,
          });
          activePlayerId = nextPlayerId(
            state.players,
            move.playerId,
            direction,
          );
          lastEvent = `${move.playerId} reversed the turn order`;
        }
      }

      if (card.kind === 'skip') {
        events.push({
          type: 'player-skipped',
          playerId: move.playerId,
          skippedPlayerId: nextPlayerId(
            state.players,
            move.playerId,
            direction,
          ),
        });
        activePlayerId = nextPlayerId(
          state.players,
          move.playerId,
          direction,
          2,
        );
        lastEvent = `${move.playerId} skipped the next player`;
      }

      if (card.kind === 'draw-two') {
        const targetPlayerId = nextPlayerId(
          state.players,
          move.playerId,
          direction,
        );
        if (state.state.rules.drawStacking) {
          pendingDrawAmount = state.state.pendingDrawAmount + 2;
          pendingDrawSource = 'draw-two';
          events.push({
            type: 'draw-penalty-stacked',
            playerId: move.playerId,
            targetPlayerId,
            source: 'draw-two',
            amount: pendingDrawAmount,
          });
          activePlayerId = nextPlayerId(
            state.players,
            move.playerId,
            direction,
          );
          lastEvent = `${move.playerId} stacked a draw two`;
        } else {
          const drawn = drawCards(
            {
              ...state.state,
              discardPile,
              drawPile,
              hands: nextHands,
            },
            2,
          );
          drawPile = [...drawn.drawPile];
          discardPile = [...drawn.discardPile];
          nextHands[targetPlayerId] = [
            ...(nextHands[targetPlayerId] ?? []),
            ...drawn.drawnCards,
          ];
          events.push({
            type: 'cards-drawn',
            playerId: targetPlayerId,
            amount: drawn.drawnCards.length,
            source: 'draw-two',
            cardIds: drawn.drawnCards.map((drawnCard) => drawnCard.id),
          });
          activePlayerId = nextPlayerId(
            state.players,
            targetPlayerId,
            direction,
          );
          lastEvent = `${move.playerId} forced ${targetPlayerId} to draw 2`;
        }
      }

      if (card.kind === 'wild') {
        lastEvent = `${move.playerId} changed the color to ${currentColor}`;
      }

      if (card.kind === 'wild-draw-four') {
        const targetPlayerId = nextPlayerId(
          state.players,
          move.playerId,
          direction,
        );
        if (state.state.rules.drawStacking) {
          pendingDrawAmount = state.state.pendingDrawAmount + 4;
          pendingDrawSource = 'wild-draw-four';
          events.push({
            type: 'draw-penalty-stacked',
            playerId: move.playerId,
            targetPlayerId,
            source: 'wild-draw-four',
            amount: pendingDrawAmount,
          });
          activePlayerId = nextPlayerId(
            state.players,
            move.playerId,
            direction,
          );
          lastEvent = `${move.playerId} stacked a wild draw four`;
        } else {
          const drawn = drawCards(
            {
              ...state.state,
              discardPile,
              drawPile,
              hands: nextHands,
            },
            4,
          );
          drawPile = [...drawn.drawPile];
          discardPile = [...drawn.discardPile];
          nextHands[targetPlayerId] = [
            ...(nextHands[targetPlayerId] ?? []),
            ...drawn.drawnCards,
          ];
          events.push({
            type: 'cards-drawn',
            playerId: targetPlayerId,
            amount: drawn.drawnCards.length,
            source: 'wild-draw-four',
            cardIds: drawn.drawnCards.map((drawnCard) => drawnCard.id),
          });
          activePlayerId = nextPlayerId(
            state.players,
            targetPlayerId,
            direction,
          );
          lastEvent = `${move.playerId} forced ${targetPlayerId} to draw 4`;
        }
      }

      if (
        state.state.rules.requireUnoCall &&
        (nextHands[move.playerId] ?? []).length === 1 &&
        !move.payload.sayUno
      ) {
        const penalty = drawCards(
          {
            ...state.state,
            discardPile,
            drawPile,
            hands: nextHands,
          },
          2,
        );
        drawPile = [...penalty.drawPile];
        discardPile = [...penalty.discardPile];
        nextHands[move.playerId] = [
          ...(nextHands[move.playerId] ?? []),
          ...penalty.drawnCards,
        ];
        events.push({
          type: 'cards-drawn',
          playerId: move.playerId,
          amount: penalty.drawnCards.length,
          source: 'uno-penalty',
          cardIds: penalty.drawnCards.map((drawnCard) => drawnCard.id),
        });
        lastEvent = `${move.playerId} forgot to call UNO and drew 2 cards`;
      }

      const winnerPlayerId =
        (nextHands[move.playerId] ?? []).length === 0 ? move.playerId : null;
      if (winnerPlayerId) {
        events.push({
          type: 'winner-declared',
          playerId: winnerPlayerId,
        });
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
            hands: nextHands,
            lastEvent,
            pendingDrawAmount,
            pendingDrawSource,
            winnerPlayerId,
          },
        },
      };
    },
    isMatchComplete(state): boolean {
      return Boolean(state.state.winnerPlayerId);
    },
    getResult(state) {
      return createWinnerResult(state);
    },
  };
}
