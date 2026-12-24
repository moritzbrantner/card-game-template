import type { GameDefinition } from '@repo/game-contracts';

import type {
  PokerCatalogEntry,
  PokerExamplePreset,
  PokerExamplePresetId,
  PokerRules,
} from './types.ts';

export const defaultPokerRules: PokerRules = {
  betSizes: [10, 20, 50],
  startingStack: 100,
};

export const pokerDefinition: GameDefinition = {
  gameId: 'texas-holdem',
  name: "Texas Hold'em",
  minPlayers: 2,
  maxPlayers: 6,
  supportsLocal: true,
  supportsOnline: false,
  tags: ['card-game', 'poker', 'local'],
};

export const pokerExamplePresets: readonly PokerExamplePreset[] = [
  {
    id: 'heads-up',
    label: 'Heads-up',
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
    id: 'four-seat-bots',
    label: 'Four-seat bots',
    hotseat: true,
    seats: [
      {
        playerId: 'p1',
        displayName: 'Player One',
        seat: 1,
        controller: 'human',
      },
      { playerId: 'p2', displayName: 'Caller Bot', seat: 2, controller: 'bot' },
      {
        playerId: 'p3',
        displayName: 'Player Two',
        seat: 3,
        controller: 'human',
      },
      { playerId: 'p4', displayName: 'Check Bot', seat: 4, controller: 'bot' },
    ],
  },
] as const;

export function getPokerExamplePreset(
  presetId: PokerExamplePresetId,
): PokerExamplePreset {
  return (
    pokerExamplePresets.find((preset) => preset.id === presetId) ??
    pokerExamplePresets[0]!
  );
}

export const pokerCatalogEntry: PokerCatalogEntry = {
  definition: pokerDefinition,
  metadata: {
    presets: pokerExamplePresets,
    route: '/poker',
    supportsBots: true,
  },
};
