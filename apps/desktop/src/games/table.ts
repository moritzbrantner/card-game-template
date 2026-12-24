import { defaultGameCatalog } from '@repo/game-catalog';

import {
  createButton,
  createCard,
  createChip,
  createChipGroup,
  createElement,
} from '../dom';

export function createTopBar(input: {
  gameId: string;
  restartLabel: string;
  onRestart: () => void;
}) {
  const entry = defaultGameCatalog.get(input.gameId);
  const bar = createElement('div', { className: 'uno-toolbar' });
  bar.append(
    createButton(
      input.restartLabel,
      'upload-button upload-button--primary',
      input.onRestart,
    ),
    createElement('span', {
      className: 'shared-package-label',
      text: `${entry?.definition.name ?? input.gameId} ${entry?.metadata?.route ?? ''}`,
    }),
  );
  return bar;
}

export function createPresetCard<TPresetId extends string>(input: {
  title: string;
  description: string;
  presets: readonly { id: TPresetId; label: string }[];
  selectedId: TPresetId;
  onSelect: (presetId: TPresetId) => void;
}) {
  const card = createCard(input.title, input.description);
  card.append(
    createChipGroup(
      input.presets.map((preset) =>
        createChip(preset.label, preset.id === input.selectedId, () =>
          input.onSelect(preset.id),
        ),
      ),
    ),
  );
  return card;
}

export function createStatusGrid(
  entries: readonly (readonly [title: string, value: string])[],
  resultBanner: string | null,
) {
  const grid = createElement('div', { className: 'uno-status-grid' });
  grid.append(...entries.map(([title, value]) => createCard(title, value)));

  if (resultBanner) {
    grid.append(createCard('Result', resultBanner));
  }

  return grid;
}

/** The cards of a seat, or a sentence when there are none to show. */
export function createTokenRow(labels: readonly string[], emptyText: string) {
  const row = createElement('div', { className: 'uno-hand' });

  if (labels.length === 0) {
    row.append(createElement('p', { text: emptyText }));
    return row;
  }

  row.append(
    ...labels.map((text) =>
      createElement('span', { className: 'uno-card-token', text }),
    ),
  );
  return row;
}

export function createSeatsGrid<
  TPlayer extends {
    controller: string;
    displayName: string;
    isActive: boolean;
  },
>(
  players: readonly TPlayer[],
  describe: (player: TPlayer) => {
    summary: string;
    details: readonly HTMLElement[];
  },
) {
  const grid = createElement('div', { className: 'uno-seats-grid' });

  for (const player of players) {
    const { summary, details } = describe(player);
    const card = createCard(
      `${player.displayName} (${player.controller})`,
      summary,
    );
    card.classList.add('uno-seat-card');
    card.classList.toggle('is-active', player.isActive);
    card.append(...details);
    grid.append(card);
  }

  return grid;
}

export function createSessionActionsCard<TMove>(
  snapshot: {
    pendingHotseatPlayerId: string | null;
    view: {
      legalActions: ReadonlyArray<{
        id: string;
        label: string;
        move: TMove;
      }>;
    };
  },
  session: {
    confirmHotseat(): void;
    submitMove(move: TMove): void;
  },
) {
  if (snapshot.pendingHotseatPlayerId) {
    const card = createCard(
      'Hotseat handoff',
      `Waiting for ${snapshot.pendingHotseatPlayerId} to take over this device.`,
    );
    card.append(
      createButton(
        'Reveal next hand',
        'upload-button upload-button--primary',
        () => session.confirmHotseat(),
      ),
    );
    return card;
  }

  if (snapshot.view.legalActions.length === 0) {
    return createCard('Legal actions', 'No visible actions right now.');
  }

  const actions = createElement('div', { className: 'document-toolbar' });
  actions.append(
    ...snapshot.view.legalActions.map((action) =>
      createButton(action.label, 'upload-button', () =>
        session.submitMove(action.move),
      ),
    ),
  );

  const card = createCard('Legal actions');
  card.append(actions);
  return card;
}
