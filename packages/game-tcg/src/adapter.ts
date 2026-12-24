import { shuffleWithSeed } from '@repo/card-kit';
import type { MatchResult, MatchState, PlayerId } from '@repo/game-contracts';
import type { GameAdapter } from '@repo/game-engine';
import { areMovesEquivalent } from '@repo/game-engine';

import { defaultTcgRules, tcgDefinition } from './catalog.ts';
import {
  createDefaultTcgCollection,
  createStarterTcgDeckList,
  createTcgDeckFromList,
  validateTcgDeck,
} from './decks.ts';
import {
  cloneBattlefield,
  cloneZones,
  createUnit,
  drawOne,
  opponentOf,
  removeCardFromHand,
  removeDeadUnits,
  resolveTargetUnit,
  winnerPlayerId,
} from './match-state.ts';
import { legalMovesForPlayer } from './moves.ts';
import { parseTcgMove, parseTcgSetup } from './parsing.ts';
import type { TcgCard, TcgMove, TcgSetup, TcgState } from './types.ts';

export function createTcgAdapter(): GameAdapter<TcgSetup, TcgState, TcgMove> {
  return {
    definition: tcgDefinition,
    validateSetup: parseTcgSetup,
    validateMove: parseTcgMove,
    createInitialState({
      executionMode,
      matchId,
      players,
      setup,
    }): MatchState<TcgState> {
      if (players.length !== 2) {
        throw new Error('Arcane Duel MVP supports exactly 2 seats.');
      }

      const rules = {
        ...defaultTcgRules,
        ...setup.rules,
      };
      const seed = setup.seed ?? 'arcane-duel';
      const decks: Record<PlayerId, readonly TcgCard[]> = {};
      const hands: Record<PlayerId, readonly TcgCard[]> = {};

      for (const player of players) {
        const deckList =
          setup.deckLists?.[player.playerId] ?? createStarterTcgDeckList();
        const collection =
          setup.collections?.[player.playerId] ?? createDefaultTcgCollection();
        const validation = validateTcgDeck(deckList, collection);

        if (!validation.valid) {
          throw new Error(
            `Invalid TCG deck for ${player.playerId}: ${validation.errors.join(' ')}`,
          );
        }

        const deck = shuffleWithSeed(
          createTcgDeckFromList(deckList),
          `${seed}:${player.playerId}`,
        );
        hands[player.playerId] = deck.slice(0, rules.startingHandSize);
        decks[player.playerId] = deck.slice(rules.startingHandSize);
      }

      const firstPlayerId = players[0]!.playerId;
      const secondPlayerId = players[1]!.playerId;

      return {
        matchId,
        gameId: tcgDefinition.gameId,
        players,
        activePlayerId: firstPlayerId,
        turn: 1,
        executionMode,
        state: {
          battlefield: {
            [firstPlayerId]: [],
            [secondPlayerId]: [],
          },
          decks,
          exhaustedUnitIds: [],
          graveyards: {
            [firstPlayerId]: [],
            [secondPlayerId]: [],
          },
          hands,
          lastEvent: 'Arcane Duel started',
          life: {
            [firstPlayerId]: rules.startingLife,
            [secondPlayerId]: rules.startingLife,
          },
          mana: {
            [firstPlayerId]: 1,
            [secondPlayerId]: 0,
          },
          maxMana: {
            [firstPlayerId]: 1,
            [secondPlayerId]: 0,
          },
          rules,
          seed,
          winnerPlayerId: null,
        },
      };
    },
    listLegalMoves(state): readonly TcgMove[] {
      return legalMovesForPlayer(state, state.activePlayerId);
    },
    isLegalMove(state, move): boolean {
      return this.listLegalMoves(state).some((candidate) =>
        areMovesEquivalent(candidate, move),
      );
    },
    applyMove(state, move): MatchState<TcgState> {
      let nextState: TcgState = {
        ...state.state,
        battlefield: cloneBattlefield(state.state.battlefield),
        decks: cloneZones(state.state.decks),
        graveyards: cloneZones(state.state.graveyards),
        hands: cloneZones(state.state.hands),
        life: { ...state.state.life },
        mana: { ...state.state.mana },
        maxMana: { ...state.state.maxMana },
      };

      if (move.kind === 'end-turn') {
        const nextPlayerId = opponentOf(state.players, move.playerId);
        const nextMaxMana = Math.min(
          (nextState.maxMana[nextPlayerId] ?? 0) + 1,
          nextState.rules.maxMana,
        );
        nextState = drawOne(
          {
            ...nextState,
            exhaustedUnitIds: nextState.exhaustedUnitIds.filter(
              (unitId) =>
                !(nextState.battlefield[nextPlayerId] ?? []).some(
                  (unit) => unit.id === unitId,
                ),
            ),
            lastEvent: `${move.playerId} ended the turn`,
            mana: {
              ...nextState.mana,
              [nextPlayerId]: nextMaxMana,
            },
            maxMana: {
              ...nextState.maxMana,
              [nextPlayerId]: nextMaxMana,
            },
          },
          nextPlayerId,
        );

        nextState.winnerPlayerId = winnerPlayerId(state.players, nextState);

        return {
          ...state,
          activePlayerId: nextPlayerId,
          turn: state.turn + 1,
          state: nextState,
        };
      }

      if (move.kind === 'play-card') {
        const removed = removeCardFromHand(
          nextState,
          move.playerId,
          move.payload.cardId,
        );

        if (!removed.card) {
          throw new Error(
            `Card ${move.payload.cardId} is not in hand for ${move.playerId}`,
          );
        }

        nextState.hands = removed.hands;
        nextState.mana[move.playerId] =
          (nextState.mana[move.playerId] ?? 0) - removed.card.cost;

        if (removed.card.kind === 'creature') {
          const unit = createUnit(removed.card, move.playerId, state.turn);
          nextState.battlefield[move.playerId] = [
            ...(nextState.battlefield[move.playerId] ?? []),
            unit,
          ];
          nextState.exhaustedUnitIds = [...nextState.exhaustedUnitIds, unit.id];
          nextState.lastEvent = `${move.playerId} played ${removed.card.label}`;
        } else {
          nextState.graveyards[move.playerId] = [
            ...(nextState.graveyards[move.playerId] ?? []),
            removed.card,
          ];

          if (removed.card.effect === 'deal-2' && move.payload.targetPlayerId) {
            nextState.life[move.payload.targetPlayerId] =
              (nextState.life[move.payload.targetPlayerId] ?? 0) - 2;
            nextState.lastEvent = `${move.playerId} cast ${removed.card.label}`;
          }

          if (removed.card.effect === 'deal-2' && move.payload.targetUnitId) {
            const targetUnit = resolveTargetUnit(
              nextState,
              move.payload.targetUnitId,
            );

            if (targetUnit) {
              targetUnit.damage += 2;
              nextState.lastEvent = `${move.playerId} damaged ${targetUnit.card.label}`;
            }
          }

          if (removed.card.effect === 'heal-2' && move.payload.targetPlayerId) {
            nextState.life[move.payload.targetPlayerId] = Math.min(
              nextState.rules.startingLife,
              (nextState.life[move.payload.targetPlayerId] ?? 0) + 2,
            );
            nextState.lastEvent = `${move.playerId} cast ${removed.card.label}`;
          }
        }
      }

      if (move.kind === 'attack') {
        const attacker = (nextState.battlefield[move.playerId] ?? []).find(
          (unit) => unit.id === move.payload.attackerUnitId,
        );

        if (!attacker) {
          throw new Error(
            `Unit ${move.payload.attackerUnitId} is not on the battlefield for ${move.playerId}`,
          );
        }

        nextState.exhaustedUnitIds = [
          ...nextState.exhaustedUnitIds,
          attacker.id,
        ];

        if (move.payload.targetPlayerId) {
          nextState.life[move.payload.targetPlayerId] =
            (nextState.life[move.payload.targetPlayerId] ?? 0) -
            (attacker.card.attack ?? 0);
          nextState.lastEvent = `${move.playerId} attacked ${move.payload.targetPlayerId}`;
        }

        if (move.payload.targetUnitId) {
          const targetUnit = resolveTargetUnit(
            nextState,
            move.payload.targetUnitId,
          );

          if (targetUnit) {
            targetUnit.damage += attacker.card.attack ?? 0;
            attacker.damage += targetUnit.card.attack ?? 0;
            nextState.lastEvent = `${attacker.card.label} battled ${targetUnit.card.label}`;
          }
        }
      }

      nextState = removeDeadUnits(nextState);
      nextState.winnerPlayerId = winnerPlayerId(state.players, nextState);

      return {
        ...state,
        turn: state.turn + 1,
        state: nextState,
      };
    },
    isMatchComplete(state): boolean {
      return Boolean(state.state.winnerPlayerId);
    },
    getResult(state): MatchResult | null {
      if (!state.state.winnerPlayerId) {
        return null;
      }

      return {
        matchId: state.matchId,
        gameId: state.gameId,
        winnerIds: [state.state.winnerPlayerId],
        rankings: state.players
          .map((player) => ({
            playerId: player.playerId,
            position: player.playerId === state.state.winnerPlayerId ? 1 : 2,
            score: state.state.life[player.playerId] ?? 0,
          }))
          .sort((left, right) => left.position - right.position),
        finishedAt: '2026-04-21T12:00:01.000Z',
        executionMode: state.executionMode,
      };
    },
  };
}
