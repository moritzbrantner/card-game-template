// @vitest-environment jsdom

import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Phase10PageClient } from '@/apps/showcase/components/phase-10-page-client';
import {
  createGameTableLabels,
  createPhase10GameText,
} from '@/apps/showcase/pages/game-text';

const sessionSpies = vi.hoisted(() => ({
  confirmHotseat: vi.fn(),
  restart: vi.fn(),
  submitMove: vi.fn(),
  subscribe: vi.fn(() => () => undefined),
}));

const snapshotState = vi.hoisted(() => ({
  current: {
    eventLog: [
      [
        {
          type: 'phase-laid',
          playerId: 'p1',
          phaseNumber: 1,
        },
      ],
      [
        {
          type: 'card-discarded',
          playerId: 'p2',
          card: {
            color: 'red',
            id: 'discard-red-9',
            kind: 'number',
            label: 'Rules package label',
            value: 9,
          },
        },
      ],
    ],
    history: [],
    legalMoves: [],
    match: {
      activePlayerId: 'p1',
      executionMode: 'local',
      gameId: 'phase-10',
      matchId: 'phase10-demo',
      players: [],
      state: {},
      turn: 1,
    },
    matchResult: null,
    participants: [],
    pendingHotseatPlayerId: null as string | null,
    selectedActorPlayerId: 'p1',
    view: {
      activePlayerId: 'p1',
      discardTop: {
        color: 'red',
        id: 'discard-red-9',
        kind: 'number',
        label: 'Red 9',
        value: 9,
      },
      drawPileCount: 47,
      legalActions: [
        {
          id: 'draw-card:{"source":"draw"}',
          label: 'Draw from draw pile',
          move: {
            createdAt: '2026-04-26T12:00:00.000Z',
            kind: 'draw-card',
            payload: { source: 'draw' },
            playerId: 'p1',
          },
        },
        {
          id: 'draw-card:{"source":"discard"}',
          label: 'Draw Red 9',
          move: {
            createdAt: '2026-04-26T12:00:00.000Z',
            kind: 'draw-card',
            payload: { source: 'discard' },
            playerId: 'p1',
          },
        },
        {
          id: 'discard-card:{"cardId":"red-5"}',
          label: 'Discard Red 5',
          move: {
            createdAt: '2026-04-26T12:00:00.000Z',
            kind: 'discard-card',
            payload: { cardId: 'red-5' },
            playerId: 'p1',
          },
        },
      ],
      matchResultBanner: null,
      phaseNumber: 1,
      phaseOrder: ['Rules package label'],
      phaseLabel: 'Rules package label',
      phaseRequirements: [
        [
          { size: 3, type: 'set' },
          { size: 3, type: 'set' },
        ],
      ],
      players: [
        {
          controller: 'human',
          displayName: 'Player One',
          handCount: 7,
          isActive: true,
          isViewer: true,
          laidGroups: [
            {
              cards: [
                {
                  color: 'red',
                  id: 'laid-red-5',
                  kind: 'number',
                  label: 'Red 5',
                  value: 5,
                },
                {
                  color: 'blue',
                  id: 'laid-blue-5',
                  kind: 'number',
                  label: 'Blue 5',
                  value: 5,
                },
              ],
              cardIds: ['laid-red-5', 'laid-blue-5'],
              label: 'Rules package label',
              type: 'set',
              value: 5,
            },
          ],
          phaseComplete: true,
          phaseLabel: 'Phase 1: 2 sets of 3',
          phaseNumber: 1,
          playerId: 'p1',
          skipped: false,
          visibleCards: [
            {
              color: 'red',
              id: 'red-5',
              kind: 'number',
              label: 'Red 5',
              value: 5,
            },
          ],
        },
        {
          controller: 'bot',
          displayName: 'Phase Bot',
          handCount: 8,
          isActive: false,
          isViewer: false,
          laidGroups: [],
          phaseComplete: false,
          phaseLabel: 'Phase 1: 2 sets of 3',
          phaseNumber: 1,
          playerId: 'p2',
          skipped: false,
          visibleCards: [],
        },
      ],
      round: 1,
      status: 'Player One to act',
      viewerPlayerId: 'p1',
    },
    viewerPlayerId: 'p1',
  },
}));

vi.mock('@repo/game-phase-10', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/game-phase-10')>()),
  createPhase10Adapter: () => ({ kind: 'phase10-adapter' }),
  projectPhase10PlayerView: () => snapshotState.current.view,
}));

vi.mock('@repo/game-session', () => ({
  createLocalGameSession: vi.fn(() => ({
    confirmHotseat: sessionSpies.confirmHotseat,
    getSnapshot: () => snapshotState.current,
    restart: sessionSpies.restart,
    submitMove: sessionSpies.submitMove,
    subscribe: sessionSpies.subscribe,
  })),
}));

const labels = {
  addPhaseAction: 'Add phase',
  addRequirementActions: { color: 'Add color', run: 'Add run', set: 'Add set' },
  botLabel: 'Bot',
  cardsLabel: 'cards',
  configureTitle: 'Change table',
  decreaseSetSizeAction: 'Size -',
  description: 'Local Phase 10 showcase.',
  emptyPileLabel: 'Empty',
  gameText: createPhase10GameText('en'),
  handTitle: 'Your hand',
  hintDiscard: 'Discard a card. You collect {phase}',
  hintDraw: 'Take a card',
  hintLayPhase: 'Lay your phase',
  hintPhaseLaid: 'Add cards or discard',
  hotseatDescription:
    'The next turn belongs to {player}. Confirm the handoff before revealing that hand on this device.',
  hotseatTitle: 'Hotseat handoff',
  humanLabel: 'Human',
  increaseSetSizeAction: 'Size +',
  laidCardsTitle: 'Cards on the table',
  legalActionsTitle: 'Legal actions',
  localModeBadge: 'Local session',
  movePhaseEarlierAction: 'Earlier',
  movePhaseLaterAction: 'Later',
  newDealAction: 'Deal new cards',
  phaseLabel: 'Round target',
  phaseLaidLabel: 'phase laid',
  phaseConfiguratorDescription: 'Adjust the configured phase order.',
  phaseConfiguratorTitle: 'Phase configurator',
  phaseOrderTitle: 'Phase order',
  presetNames: {
    'bot-duel': 'Bot duel',
    'hotseat-duo': 'Hotseat duo',
    'mixed-table': 'Mixed table',
  },
  presetsTitle: 'Table presets',
  recentMovesTitle: 'Last moves',
  refusedBeforeDraw: 'Take a card before discarding {card}',
  removePhaseAction: 'Remove',
  removeRequirementAction: 'Remove group',
  restartAction: 'Restart round',
  resultLost: '{winner} won',
  resultWon: 'You won',
  roundLabel: 'Round',
  revealHandAction: 'Reveal next hand',
  rules: 'First rule\nSecond rule',
  rulesTitle: 'How to play',
  skippedLabel: 'skipped',
  startConfiguredRoundAction: 'Start configured round',
  tableDiscardLabel: 'Discard stack',
  tableDrawLabel: 'Draw stack',
  tableLabels: createGameTableLabels('en'),
  title: 'Phase 10 local showcase',
  waitingForPlayers: 'No legal action is available for the current view.',
};

function resetLegalActions() {
  snapshotState.current.view.legalActions = [
    {
      id: 'draw-card:{"source":"draw"}',
      label: 'Draw from draw pile',
      move: {
        createdAt: '2026-04-26T12:00:00.000Z',
        kind: 'draw-card',
        payload: { source: 'draw' },
        playerId: 'p1',
      },
    },
    {
      id: 'draw-card:{"source":"discard"}',
      label: 'Draw Red 9',
      move: {
        createdAt: '2026-04-26T12:00:00.000Z',
        kind: 'draw-card',
        payload: { source: 'discard' },
        playerId: 'p1',
      },
    },
    {
      id: 'discard-card:{"cardId":"red-5"}',
      label: 'Discard Red 5',
      move: {
        createdAt: '2026-04-26T12:00:00.000Z',
        kind: 'discard-card',
        payload: { cardId: 'red-5' },
        playerId: 'p1',
      },
    },
  ];
}

describe('Phase10PageClient', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/en/phase-10');
    sessionSpies.confirmHotseat.mockReset();
    sessionSpies.restart.mockReset();
    sessionSpies.submitMove.mockReset();
    sessionSpies.subscribe.mockClear();
    snapshotState.current.pendingHotseatPlayerId = null;
    resetLegalActions();
  });

  it('renders the local showcase and routes legal actions into the session', () => {
    render(<Phase10PageClient labels={labels} />);

    expect(
      screen.getByRole('heading', { name: 'Phase 10 local showcase' }),
    ).toBeTruthy();

    fireEvent.click(screen.getByText('Change table'));
    fireEvent.click(screen.getByRole('button', { name: 'Mixed table' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Start configured round' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Draw Red 9' }));
    fireEvent.click(screen.getByRole('button', { name: 'Restart round' }));

    expect(sessionSpies.submitMove).toHaveBeenCalledWith({
      createdAt: '2026-04-26T12:00:00.000Z',
      kind: 'draw-card',
      payload: { source: 'discard' },
      playerId: 'p1',
    });
    expect(sessionSpies.restart).toHaveBeenCalledTimes(1);
    expect(sessionSpies.subscribe).toHaveBeenCalled();
    expect(window.location.search).toContain('preset=mixed-table');
    expect(window.location.search).toContain('phases=s3%2Bs3');
  });

  it('names phases, groups and the last moves from the page text, not from the labels of the rules package', () => {
    render(<Phase10PageClient labels={labels} />);

    expect(screen.getAllByText('Phase 1: 2 sets of 3')).not.toHaveLength(0);
    expect(screen.getByText('Player One: Set of 5s')).toBeTruthy();
    expect(
      screen.getByText('Player One laid Phase 1: 2 sets of 3.'),
    ).toBeTruthy();
    expect(screen.getByText('Phase Bot discarded Red 9.')).toBeTruthy();
    expect(screen.queryByText(/Rules package label/)).toBeNull();
  });

  it('opens on a table against a bot', () => {
    render(<Phase10PageClient labels={labels} />);

    expect(window.location.search).toContain('preset=bot-duel');
  });

  it('explains that a card must be drawn before one can be discarded', () => {
    snapshotState.current.view.legalActions =
      snapshotState.current.view.legalActions.slice(0, 2);

    render(<Phase10PageClient labels={labels} />);
    expect(screen.getByRole('status').textContent).toBe('Take a card');

    fireEvent.click(screen.getByRole('button', { name: 'Red 5' }));

    expect(screen.getByRole('status').textContent).toBe(
      'Take a card before discarding Red 5',
    );
    expect(sessionSpies.submitMove).not.toHaveBeenCalled();
  });

  it('selects an actionable hand card and routes its move directly', () => {
    render(<Phase10PageClient labels={labels} />);

    fireEvent.click(screen.getByRole('button', { name: 'Red 5' }));

    expect(screen.getByText('Red 5 selected')).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Discard Red 5' }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Discard Red 5' }));

    expect(sessionSpies.submitMove).toHaveBeenCalledWith({
      createdAt: '2026-04-26T12:00:00.000Z',
      kind: 'discard-card',
      payload: { cardId: 'red-5' },
      playerId: 'p1',
    });
  });

  it('routes visible draw and discard piles through their legal actions', () => {
    render(<Phase10PageClient labels={labels} />);

    fireEvent.click(screen.getByRole('button', { name: 'Draw stack' }));
    fireEvent.click(screen.getByRole('button', { name: 'Discard stack' }));

    expect(sessionSpies.submitMove).toHaveBeenNthCalledWith(1, {
      createdAt: '2026-04-26T12:00:00.000Z',
      kind: 'draw-card',
      payload: { source: 'draw' },
      playerId: 'p1',
    });
    expect(sessionSpies.submitMove).toHaveBeenNthCalledWith(2, {
      createdAt: '2026-04-26T12:00:00.000Z',
      kind: 'draw-card',
      payload: { source: 'discard' },
      playerId: 'p1',
    });
  });

  it('shows the hotseat takeover flow when the next human player must confirm', () => {
    snapshotState.current.pendingHotseatPlayerId = 'p2';
    snapshotState.current.view.legalActions = [];

    render(<Phase10PageClient labels={labels} />);

    expect(
      screen.getByText(/The next turn belongs to Phase Bot\./),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Reveal next hand' }));

    expect(sessionSpies.confirmHotseat).toHaveBeenCalledTimes(1);
  });
});
