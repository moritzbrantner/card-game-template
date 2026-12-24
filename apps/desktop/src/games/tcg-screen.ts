import { createLocalGameSession } from '@repo/game-session';
import {
  createTcgAdapter,
  createTcgBots,
  getTcgExamplePreset,
  projectTcgPlayerView,
  tcgExamplePresets,
  type TcgExamplePresetId,
} from '@repo/game-tcg';

import { createCard, createElement, createScreenFrame } from '../dom';
import { createLocalGame } from './local-game';
import {
  createPresetCard,
  createSeatsGrid,
  createSessionActionsCard,
  createTokenRow,
  createTopBar,
} from './table';

const game = createLocalGame('duel' as TcgExamplePresetId, (presetId) => {
  const preset = getTcgExamplePreset(presetId);

  return createLocalGameSession({
    adapter: createTcgAdapter(),
    bots: createTcgBots(preset.seats),
    hotseat: preset.hotseat,
    matchId: `desktop-tcg:${presetId}`,
    participants: preset.seats,
    projectView: projectTcgPlayerView,
    setup: { seed: `desktop-tcg:${presetId}` },
  });
});

export function createTcgScreen(rerender: () => void) {
  const { change, options, session, snapshot } = game.open(rerender);
  const { view } = snapshot;
  const screen = createScreenFrame(
    'Shared gameplay example',
    'Arcane Duel',
    'Trading card game MVP with mana growth, creatures, spells, combat, graveyards, and simple bots.',
  );

  screen.append(
    createTopBar({
      gameId: 'arcane-duel',
      restartLabel: 'Restart duel',
      onRestart: () => session.restart(),
    }),
    createPresetCard({
      title: 'Duel presets',
      description:
        'Run a hotseat duel or practice against the deterministic bot player.',
      presets: tcgExamplePresets,
      selectedId: options,
      onSelect: change,
    }),
    createCard('Duel status', view.status),
    createSeatsGrid(view.players, (player) => ({
      summary: `Life ${player.life} · mana ${player.mana}/${player.maxMana} · deck ${player.deckCount} · hand ${player.handCount}`,
      details: [
        createTokenRow(
          player.battlefield.map(
            (unit) =>
              `${unit.card.label} ${unit.card.attack}/${(unit.card.health ?? 0) - unit.damage}`,
          ),
          'No creatures in play.',
        ),
        createElement('p', {
          text:
            player.visibleHand.length > 0
              ? `Hand: ${player.visibleHand.map((card) => card.label).join(', ')}`
              : 'Hand hidden.',
        }),
      ],
    })),
    createSessionActionsCard(snapshot, session),
  );

  return screen;
}
