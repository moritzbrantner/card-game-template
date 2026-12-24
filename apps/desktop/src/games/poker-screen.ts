import {
  createPokerAdapter,
  createPokerBots,
  defaultPokerRules,
  getPokerExamplePreset,
  pokerExamplePresets,
  projectPokerPlayerView,
  type PokerExamplePresetId,
} from '@repo/game-poker';
import { createLocalGameSession } from '@repo/game-session';

import { createScreenFrame } from '../dom';
import { createLocalGame } from './local-game';
import {
  createPresetCard,
  createSeatsGrid,
  createSessionActionsCard,
  createStatusGrid,
  createTokenRow,
  createTopBar,
} from './table';

const game = createLocalGame('heads-up' as PokerExamplePresetId, (presetId) => {
  const preset = getPokerExamplePreset(presetId);
  const seed = `desktop-poker:${presetId}`;

  return createLocalGameSession({
    adapter: createPokerAdapter(),
    bots: createPokerBots(preset.seats, seed),
    hotseat: preset.hotseat,
    matchId: `desktop-poker:${presetId}`,
    participants: preset.seats,
    projectView: projectPokerPlayerView,
    setup: { rules: defaultPokerRules, seed },
  });
});

export function createPokerScreen(rerender: () => void) {
  const { change, options, session, snapshot } = game.open(rerender);
  const { view } = snapshot;
  const screen = createScreenFrame(
    'Shared gameplay example',
    "Texas Hold'em",
    'Local poker MVP with deterministic deals, fixed bet sizes, fold wins, and seven-card showdown scoring.',
  );

  screen.append(
    createTopBar({
      gameId: 'texas-holdem',
      restartLabel: 'Restart hand',
      onRestart: () => session.restart(),
    }),
    createPresetCard({
      title: 'Table presets',
      description:
        'Switch between heads-up human play and a four-seat table with bots.',
      presets: pokerExamplePresets,
      selectedId: options,
      onSelect: change,
    }),
    createStatusGrid(
      [
        ['Phase', view.phase],
        ['Pot', `${view.pot}`],
        [
          'Board',
          view.communityCards.map((card) => card.label).join(', ') ||
            'No board cards',
        ],
        ['Event', view.status],
      ],
      view.matchResultBanner,
    ),
    createSeatsGrid(view.players, (player) => ({
      summary: `Stack ${player.stack}${player.hasFolded ? ' · folded' : player.isViewer ? ' · viewer' : ''}`,
      details: [
        createTokenRow(
          player.visibleCards.map((card) => card.label),
          'Hole cards hidden.',
        ),
      ],
    })),
    createSessionActionsCard(snapshot, session),
  );

  return screen;
}
