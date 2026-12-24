import type { GameDefinition } from '@repo/game-contracts';
import type { SessionParticipant } from '@repo/game-session';

import type {
  UnoCatalogEntry,
  UnoExamplePreset,
  UnoExamplePresetId,
  UnoRules,
} from './types.ts';

export const defaultUnoRules: UnoRules = {
  drawStacking: false,
  jumpIn: false,
  requireUnoCall: false,
  sevenZero: false,
};

export const UNO_GAME_VERSION = '1.0.0';
export const UNO_RULESET_VERSION = 'uno-style-v1';

export const unoDefinition: GameDefinition = {
  gameId: 'uno-style',
  name: 'UNO-style',
  minPlayers: 2,
  maxPlayers: 4,
  supportsLocal: true,
  supportsOnline: false,
  tags: ['card-game', 'family', 'local'],
};

export const unoExamplePresets: readonly UnoExamplePreset[] = [
  {
    id: 'hotseat-duo',
    label: 'Hotseat duo',
    hotseat: true,
    seats: [
      {
        playerId: 'p1',
        displayName: 'Player One',
        seat: 1,
        controller: 'human',
      },
      {
        playerId: 'p2',
        displayName: 'Player Two',
        seat: 2,
        controller: 'human',
      },
    ],
  },
  {
    id: 'mixed-table',
    label: 'Mixed table',
    hotseat: true,
    seats: [
      {
        playerId: 'p1',
        displayName: 'Player One',
        seat: 1,
        controller: 'human',
      },
      { playerId: 'p2', displayName: 'House Bot', seat: 2, controller: 'bot' },
      {
        playerId: 'p3',
        displayName: 'Player Two',
        seat: 3,
        controller: 'human',
      },
      { playerId: 'p4', displayName: 'Table Bot', seat: 4, controller: 'bot' },
    ],
  },
  {
    id: 'bot-duel',
    label: 'Bot duel',
    hotseat: false,
    seats: [
      {
        playerId: 'p1',
        displayName: 'Player One',
        seat: 1,
        controller: 'human',
      },
      { playerId: 'p2', displayName: 'House Bot', seat: 2, controller: 'bot' },
    ],
  },
] as const;

export function createUnoExampleParticipants(
  presetId: UnoExamplePresetId,
): readonly SessionParticipant[] {
  return (
    unoExamplePresets.find((preset) => preset.id === presetId)?.seats ??
    unoExamplePresets[0]!.seats
  );
}

export function getUnoExamplePreset(
  presetId: UnoExamplePresetId,
): UnoExamplePreset {
  return (
    unoExamplePresets.find((preset) => preset.id === presetId) ??
    unoExamplePresets[0]!
  );
}

export const unoCatalogEntry: UnoCatalogEntry = {
  definition: unoDefinition,
  metadata: {
    presets: unoExamplePresets,
    route: '/uno',
    supportsBots: true,
  },
};
