import { shuffleWithSeed } from '@repo/card-kit';
import type { MatchState, PlayerId } from '@repo/game-contracts';
import { areMovesEquivalent, type GameAdapter } from '@repo/game-engine';

import { applyUnoMove } from './apply-move.ts';
import { createDeck } from './cards.ts';
import {
  defaultUnoRules,
  UNO_GAME_VERSION,
  UNO_RULESET_VERSION,
  unoDefinition,
} from './catalog.ts';
import { createWinnerResult, playerIdsAfter } from './match-state.ts';
import { listUnoLegalMoves } from './moves.ts';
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
    listLegalMoves: listUnoLegalMoves,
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
    applyMove: applyUnoMove,
    isMatchComplete(state): boolean {
      return Boolean(state.state.winnerPlayerId);
    },
    getResult: createWinnerResult,
  };
}
