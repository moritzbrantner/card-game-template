import { shuffleWithSeed } from '@repo/card-kit';
import type { MatchResult, MatchState, PlayerId } from '@repo/game-contracts';
import type { GameAdapter } from '@repo/game-engine';
import { areMovesEquivalent } from '@repo/game-engine';

import { advanceRound } from './betting.ts';
import { createDeck } from './cards.ts';
import { defaultPokerRules, pokerDefinition } from './catalog.ts';
import { legalMovesForPlayer } from './moves.ts';
import { parsePokerMove, parsePokerSetup } from './parsing.ts';
import type { PokerCard, PokerMove, PokerSetup, PokerState } from './types.ts';

export function createPokerAdapter(): GameAdapter<
  PokerSetup,
  PokerState,
  PokerMove
> {
  return {
    definition: pokerDefinition,
    validateSetup: parsePokerSetup,
    validateMove: parsePokerMove,
    createInitialState({
      executionMode,
      matchId,
      players,
      setup,
    }): MatchState<PokerState> {
      if (players.length < 2 || players.length > 6) {
        throw new Error("Texas Hold'em MVP supports between 2 and 6 seats.");
      }

      const rules = {
        ...defaultPokerRules,
        ...setup.rules,
      };
      const seed = setup.seed ?? 'texas-holdem';
      const deck = shuffleWithSeed(createDeck(), seed);
      const hands: Record<PlayerId, readonly PokerCard[]> = {};
      let deckIndex = 0;

      for (const player of players) {
        hands[player.playerId] = deck.slice(deckIndex, deckIndex + 2);
        deckIndex += 2;
      }

      return {
        matchId,
        gameId: pokerDefinition.gameId,
        players,
        activePlayerId: players[0]!.playerId,
        turn: 1,
        executionMode,
        state: {
          actedPlayerIds: [],
          betsThisRound: {},
          communityCards: [],
          currentBet: 0,
          deck: deck.slice(deckIndex),
          foldedPlayerIds: [],
          hands,
          lastEvent: "Texas Hold'em hand started",
          phase: 'preflop',
          pot: 0,
          rules,
          seed,
          stacks: Object.fromEntries(
            players.map((player) => [player.playerId, rules.startingStack]),
          ),
          showdown: null,
          winnerIds: [],
        },
      };
    },
    listLegalMoves(state): readonly PokerMove[] {
      return legalMovesForPlayer(state, state.activePlayerId);
    },
    isLegalMove(state, move): boolean {
      return this.listLegalMoves(state).some((candidate) =>
        areMovesEquivalent(candidate, move),
      );
    },
    applyMove(state, move): MatchState<PokerState> {
      const nextState: PokerState = {
        ...state.state,
        actedPlayerIds: [
          ...new Set([...state.state.actedPlayerIds, move.playerId]),
        ],
        betsThisRound: { ...state.state.betsThisRound },
        foldedPlayerIds: [...state.state.foldedPlayerIds],
        stacks: { ...state.state.stacks },
      };

      if (move.kind === 'fold') {
        nextState.foldedPlayerIds = [
          ...nextState.foldedPlayerIds,
          move.playerId,
        ];
        nextState.lastEvent = `${move.playerId} folded`;
      }

      if (move.kind === 'check') {
        nextState.lastEvent = `${move.playerId} checked`;
      }

      if (move.kind === 'call') {
        const toCall = Math.min(
          nextState.currentBet - (nextState.betsThisRound[move.playerId] ?? 0),
          nextState.stacks[move.playerId] ?? 0,
        );
        nextState.betsThisRound[move.playerId] =
          (nextState.betsThisRound[move.playerId] ?? 0) + toCall;
        nextState.stacks[move.playerId] =
          (nextState.stacks[move.playerId] ?? 0) - toCall;
        nextState.pot += toCall;
        nextState.lastEvent = `${move.playerId} called ${toCall}`;
      }

      if (move.kind === 'bet') {
        nextState.currentBet = move.payload.amount;
        nextState.actedPlayerIds = [move.playerId];
        nextState.betsThisRound[move.playerId] = move.payload.amount;
        nextState.stacks[move.playerId] =
          (nextState.stacks[move.playerId] ?? 0) - move.payload.amount;
        nextState.pot += move.payload.amount;
        nextState.lastEvent = `${move.playerId} bet ${move.payload.amount}`;
      }

      return advanceRound(
        {
          ...state,
          turn: state.turn + 1,
          state: nextState,
        },
        move.playerId,
      );
    },
    isMatchComplete(state): boolean {
      return state.state.phase === 'complete';
    },
    getResult(state): MatchResult | null {
      if (state.state.phase !== 'complete') {
        return null;
      }

      return {
        matchId: state.matchId,
        gameId: state.gameId,
        winnerIds: state.state.winnerIds,
        rankings: state.players
          .map((player) => ({
            playerId: player.playerId,
            position: state.state.winnerIds.includes(player.playerId) ? 1 : 2,
            score: state.state.stacks[player.playerId] ?? 0,
          }))
          .sort(
            (left, right) =>
              left.position - right.position ||
              (right.score ?? 0) - (left.score ?? 0),
          ),
        finishedAt: '2026-04-21T12:00:01.000Z',
        executionMode: state.executionMode,
      };
    },
  };
}
