import type { GameId, GameMove } from '@repo/game-contracts';
import { getPokerExamplePreset, parsePokerMove } from '@repo/game-poker';
import { getTcgExamplePreset, parseTcgMove } from '@repo/game-tcg';
import { getUnoExamplePreset, parseUnoMove } from '@repo/game-uno';

import {
  listPokerBotAiProfiles,
  listUnoBotAiProfiles,
} from '@/src/domain/game-bot-ai/service';

import {
  chooseTcgBotMove,
  createPokerBotMoveChooser,
  createUnoBotMoveChooser,
  type BotMoveChooser,
} from './bots';
import type {
  CreatePokerMatchInput,
  CreateTcgMatchInput,
  CreateUnoMatchInput,
  GameMatchParticipantRecord,
  MatchOwnerIdentity,
} from './contracts';
import { buildPresetMatchParticipants } from './participants';
import type { RegisteredGameId } from './registry';

type BuildParticipantsInput = {
  identity: MatchOwnerIdentity;
  fallbackDisplayName: string | null;
  input: unknown;
};

/** What a game adds so that people can play server-authoritative matches. */
export type RegisteredGameRuntime = {
  parseMove(value: unknown): GameMove;
  buildParticipants(
    input: BuildParticipantsInput,
  ): readonly GameMatchParticipantRecord[];
  /** Reads the configured bot profiles. Call it outside a transaction. */
  loadBotMoveChooser(): Promise<BotMoveChooser>;
};

export const registeredGameRuntimes = {
  'uno-style': {
    parseMove: parseUnoMove,
    buildParticipants: ({ input, ...owner }) => {
      const { presetId, displayName } = input as CreateUnoMatchInput;
      return buildPresetMatchParticipants({
        ...owner,
        requestedDisplayName: displayName,
        seats: getUnoExamplePreset(presetId).seats,
      });
    },
    loadBotMoveChooser: async () =>
      createUnoBotMoveChooser(await listUnoBotAiProfiles()),
  },
  'texas-holdem': {
    parseMove: parsePokerMove,
    buildParticipants: ({ input, ...owner }) => {
      const { presetId, displayName } = input as CreatePokerMatchInput;
      return buildPresetMatchParticipants({
        ...owner,
        requestedDisplayName: displayName,
        seats: getPokerExamplePreset(presetId).seats,
      });
    },
    loadBotMoveChooser: async () =>
      createPokerBotMoveChooser(await listPokerBotAiProfiles()),
  },
  'arcane-duel': {
    parseMove: parseTcgMove,
    buildParticipants: ({ input, ...owner }) => {
      const { presetId, displayName } = input as CreateTcgMatchInput;
      return buildPresetMatchParticipants({
        ...owner,
        requestedDisplayName: displayName,
        seats: getTcgExamplePreset(presetId).seats,
      });
    },
    loadBotMoveChooser: async () => chooseTcgBotMove,
  },
} satisfies Record<RegisteredGameId, RegisteredGameRuntime>;

export function getRegisteredGameRuntime(
  gameId: GameId,
): RegisteredGameRuntime | null {
  return registeredGameRuntimes[gameId as RegisteredGameId] ?? null;
}
