import {
  summarizeMatchReplay,
  type GameId,
  type GameMove,
  type MatchReplay,
} from '@repo/game-contracts';
import type { GameAdapter } from '@repo/game-engine';
import { createPokerAdapter, projectPokerPlayerView } from '@repo/game-poker';
import type { LocalGameSessionProjectViewInput } from '@repo/game-session';
import { createTcgAdapter, projectTcgPlayerView } from '@repo/game-tcg';
import {
  createUnoAdapter,
  projectUnoPlayerView,
  summarizeUnoReplay,
  type UnoMove,
  type UnoState,
} from '@repo/game-uno';

import type {
  GameMatchAnalysisRecord,
  GenericGameMatchAnalysisRecord,
} from './contracts';

/** What a persisted match needs to be replayed and shown to one player. */
export type RegisteredGame = {
  adapter: GameAdapter<unknown, unknown, GameMove, unknown>;
  analyzeReplay(
    replay: MatchReplay<unknown, GameMove>,
  ): GenericGameMatchAnalysisRecord;
  /** Leaves out everything the viewing player must not learn. */
  projectView(
    input: LocalGameSessionProjectViewInput<unknown, GameMove>,
  ): unknown;
};

function analyzeReplay(replay: MatchReplay<unknown, GameMove>) {
  return { generic: summarizeMatchReplay(replay) };
}

const registeredGames = {
  'arcane-duel': {
    adapter: createTcgAdapter(),
    analyzeReplay,
    projectView: projectTcgPlayerView,
  },
  'texas-holdem': {
    adapter: createPokerAdapter(),
    analyzeReplay,
    projectView: projectPokerPlayerView,
  },
  'uno-style': {
    adapter: createUnoAdapter(),
    analyzeReplay: (
      replay: MatchReplay<UnoState, UnoMove>,
    ): GameMatchAnalysisRecord => ({
      generic: summarizeMatchReplay(replay),
      uno: summarizeUnoReplay(replay),
    }),
    projectView: projectUnoPlayerView,
  },
};

export type RegisteredGameId = keyof typeof registeredGames;

function isRegisteredGameId(gameId: GameId): gameId is RegisteredGameId {
  return Object.hasOwn(registeredGames, gameId);
}

/**
 * Persisted state and moves are untyped, so the types of the single games end
 * here. Returns null for a game without server-authoritative matches.
 */
export function findRegisteredGame(gameId: GameId): RegisteredGame | null {
  return isRegisteredGameId(gameId)
    ? (registeredGames[gameId] as unknown as RegisteredGame)
    : null;
}

export function getRegisteredGame(gameId: GameId): RegisteredGame {
  const game = findRegisteredGame(gameId);

  if (!game) {
    throw new Error(`Game ${gameId} has no server-authoritative matches.`);
  }

  return game;
}
