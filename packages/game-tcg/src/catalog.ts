import type { GameDefinition } from '@repo/game-contracts';

import type {
  TcgCatalogEntry,
  TcgExamplePreset,
  TcgExamplePresetId,
  TcgRules,
} from './types.ts';

export const defaultTcgRules: TcgRules = {
  maxBattlefieldSize: 6,
  maxMana: 10,
  startingHandSize: 4,
  startingLife: 20,
};

export const tcgDefinition: GameDefinition = {
  gameId: 'arcane-duel',
  name: 'Arcane Duel',
  minPlayers: 2,
  maxPlayers: 2,
  supportsLocal: true,
  supportsOnline: false,
  tags: ['card-game', 'trading-card-game', 'local'],
};

export const tcgExamplePresets: readonly TcgExamplePreset[] = [
  {
    id: 'duel',
    label: 'Hotseat duel',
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
    id: 'bot-rival',
    label: 'Bot rival',
    hotseat: false,
    seats: [
      {
        playerId: 'p1',
        displayName: 'Player One',
        seat: 1,
        controller: 'human',
      },
      { playerId: 'p2', displayName: 'Arcane Bot', seat: 2, controller: 'bot' },
    ],
  },
] as const;

export function getTcgExamplePreset(
  presetId: TcgExamplePresetId,
): TcgExamplePreset {
  return (
    tcgExamplePresets.find((preset) => preset.id === presetId) ??
    tcgExamplePresets[0]!
  );
}

export const tcgCatalogEntry: TcgCatalogEntry = {
  definition: tcgDefinition,
  metadata: {
    presets: tcgExamplePresets,
    route: '/tcg',
    supportsBots: true,
  },
};
