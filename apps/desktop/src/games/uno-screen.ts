import { createLocalGameSession } from '@repo/game-session';
import {
  createUnoAdapter,
  createUnoBots,
  defaultUnoRules,
  getUnoExamplePreset,
  projectUnoPlayerView,
  unoExamplePresets,
  type UnoExamplePresetId,
  type UnoRules,
} from '@repo/game-uno';

import {
  createCard,
  createChip,
  createChipGroup,
  createElement,
  createScreenFrame,
} from '../dom';
import { createLocalGame } from './local-game';
import {
  createPresetCard,
  createSeatsGrid,
  createSessionActionsCard,
  createStatusGrid,
  createTokenRow,
  createTopBar,
} from './table';

type UnoTableOptions = { presetId: UnoExamplePresetId; rules: UnoRules };

const houseRules = [
  ['drawStacking', 'Draw stacking'],
  ['jumpIn', 'Jump-in'],
  ['sevenZero', '7-0 swap'],
  ['requireUnoCall', 'Require UNO call'],
] as const;

const game = createLocalGame(
  { presetId: 'mixed-table', rules: defaultUnoRules } as UnoTableOptions,
  ({ presetId, rules }) => {
    const preset = getUnoExamplePreset(presetId);
    const seed = `desktop:${presetId}:${JSON.stringify(rules)}`;

    return createLocalGameSession({
      adapter: createUnoAdapter(),
      bots: createUnoBots(preset.seats, seed),
      hotseat: preset.hotseat,
      matchId: `desktop-uno:${presetId}`,
      participants: preset.seats,
      projectView: projectUnoPlayerView,
      setup: { rules, seed },
    });
  },
);

export function createUnoScreen(rerender: () => void) {
  const { change, options, session, snapshot } = game.open(rerender);
  const { view } = snapshot;
  const screen = createScreenFrame(
    'Shared gameplay example',
    'UNO-style',
    'The desktop shell renders the same local session and player-view model as web and mobile while keeping the renderer imperative.',
  );

  const rulesCard = createCard(
    'House rule toggles',
    'Enable draw stacking, jump-in, 7-0, or an explicit UNO call without changing app-specific code.',
  );
  rulesCard.append(
    createChipGroup(
      houseRules.map(([ruleKey, label]) =>
        createChip(label, options.rules[ruleKey], () =>
          change({
            ...options,
            rules: { ...options.rules, [ruleKey]: !options.rules[ruleKey] },
          }),
        ),
      ),
    ),
  );

  const controls = createElement('div', { className: 'uno-controls' });
  controls.append(
    createPresetCard({
      title: 'Match presets',
      description:
        'Swap between hotseat and bot-heavy local sessions without changing the shared rules package.',
      presets: unoExamplePresets,
      selectedId: options.presetId,
      onSelect: (presetId) => change({ ...options, presetId }),
    }),
    rulesCard,
  );

  screen.append(
    createTopBar({
      gameId: 'uno-style',
      restartLabel: 'Restart match',
      onRestart: () => session.restart(),
    }),
    controls,
    createStatusGrid(
      [
        ['Active color', view.activeColor],
        ['Pending draw', `${view.pendingDrawAmount}`],
        ['Draw pile', `${view.drawPileCount}`],
        ['Event', view.status],
      ],
      view.matchResultBanner,
    ),
    createSeatsGrid(view.players, (player) => ({
      summary: `${player.handCount} cards${player.isViewer ? ' · viewer' : ''}`,
      details: [
        createTokenRow(
          player.visibleCards.map((card) => card.label),
          'Hidden until this seat is active on the device.',
        ),
      ],
    })),
    createSessionActionsCard(snapshot, session),
  );

  return screen;
}
