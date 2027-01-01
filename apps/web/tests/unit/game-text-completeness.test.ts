import { describe, expect, it } from 'vitest';

import {
  PHASE_10_CARD_KINDS,
  PHASE_10_COLORS,
  PHASE_10_EVENT_TYPES,
  PHASE_10_REQUIREMENT_TYPES,
  type Phase10Card,
  type Phase10Event,
  type Phase10LaidGroup,
  type Phase10Move,
  type Phase10PlayerView,
} from '@repo/game-phase-10';
import {
  UNO_CARD_KINDS,
  UNO_COLORS,
  UNO_EVENT_TYPES,
  type UnoEvent,
  type UnoMove,
} from '@repo/game-uno';

import {
  describePhase10Action,
  describePhase10Event,
  phase10CardName,
  phase10GroupName,
  phase10PhaseName,
  phase10RequirementName,
} from '@/apps/showcase/components/phase-10-game-text';
import {
  describeUnoAction,
  describeUnoEvent,
} from '@/apps/showcase/components/uno-game-text';
import {
  createGameTableLabels,
  createPhase10GameText,
  createUnoGameText,
} from '@/apps/showcase/pages/game-text';
import { unoCardName } from '@/components/uno-card-text';

import { ENGLISH_GAME_WORDS } from './english-game-words';

type MessageTree = { [key: string]: string | MessageTree };

function messages(tree: MessageTree, path = ''): [string, string][] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[`${path}${key}`, value] as [string, string]]
      : messages(value, `${path}${key}.`),
  );
}

/** Templates that are the same in both languages on purpose. */
const SAME_IN_BOTH_LANGUAGES = new Set([
  'uno.cardNames.colored',
  'phase10.cardName',
  'phase10.phaseName',
]);

function gameText(locale: 'de' | 'en') {
  return {
    phase10: createPhase10GameText(locale),
    table: createGameTableLabels(locale),
    uno: createUnoGameText(locale),
  };
}

const german = gameText('de');
const uno = german.uno;
const phase10 = german.phase10;

function playerName(playerId: string) {
  return { p1: 'Anna', p2: 'Ben' }[playerId] ?? playerId;
}

function expectGerman(texts: readonly string[]) {
  expect(texts.filter((text) => text.trim() === '')).toEqual([]);
  expect(texts.filter((text) => /[{}]/.test(text))).toEqual([]);
  expect(texts.filter((text) => ENGLISH_GAME_WORDS.test(text))).toEqual([]);
}

const unoEvents: {
  [TType in UnoEvent['type']]: Extract<UnoEvent, { type: TType }>[];
} = {
  'card-played': [
    {
      type: 'card-played',
      playerId: 'p1',
      cardId: 'red-5',
      cardKind: 'number',
      cardColor: 'red',
      cardValue: 5,
      resultingColor: 'red',
      saidUno: true,
    },
    ...UNO_COLORS.map((color) => ({
      type: 'card-played' as const,
      playerId: 'p1',
      cardId: 'wild',
      cardKind: 'wild-draw-four' as const,
      cardColor: 'wild' as const,
      resultingColor: color,
      saidUno: true,
    })),
  ],
  'cards-drawn': (
    ['draw', 'draw-two', 'wild-draw-four', 'uno-penalty'] as const
  ).flatMap((source) =>
    [1, 4].map((amount) => ({
      type: 'cards-drawn' as const,
      playerId: 'p2',
      amount,
      source,
      cardIds: [],
    })),
  ),
  'turn-passed': [{ type: 'turn-passed', playerId: 'p1' }],
  'direction-reversed': [
    { type: 'direction-reversed', playerId: 'p1', direction: -1 },
  ],
  'player-skipped': [
    { type: 'player-skipped', playerId: 'p1', skippedPlayerId: 'p2' },
  ],
  'draw-penalty-stacked': [
    {
      type: 'draw-penalty-stacked',
      playerId: 'p1',
      targetPlayerId: 'p2',
      source: 'draw-two',
      amount: 4,
    },
  ],
  'hands-swapped': [
    { type: 'hands-swapped', playerId: 'p1', targetPlayerId: 'p2' },
  ],
  'hands-rotated': [{ type: 'hands-rotated', playerId: 'p1', direction: 1 }],
  'winner-declared': [{ type: 'winner-declared', playerId: 'p1' }],
};

function phase10Card(
  kind: Phase10Card['kind'],
  color: Phase10Card['color'],
): Phase10Card {
  return {
    color,
    id: `${color}-${kind}`,
    kind,
    label: 'Rules package label',
    ...(kind === 'number' ? { value: 7 } : {}),
  };
}

const red7 = phase10Card('number', 'red');
const wild = phase10Card('wild', 'wild');

const phase10Events: {
  [TType in Phase10Event['type']]: Extract<Phase10Event, { type: TType }>[];
} = {
  'card-drawn': [{ type: 'card-drawn', playerId: 'p1' }],
  'discard-taken': [{ type: 'discard-taken', playerId: 'p1', card: red7 }],
  'phase-laid': [{ type: 'phase-laid', playerId: 'p1', phaseNumber: 2 }],
  'phase-hit': ['p1', 'p2'].map((targetPlayerId) => ({
    type: 'phase-hit' as const,
    playerId: 'p1',
    targetPlayerId,
    groupIndex: 0,
    card: wild,
  })),
  'card-discarded': [{ type: 'card-discarded', playerId: 'p1', card: red7 }],
  'player-skipped': [
    { type: 'player-skipped', playerId: 'p1', skippedPlayerId: 'p2' },
  ],
  'round-started': [{ type: 'round-started', round: 2 }],
  'winner-declared': [{ type: 'winner-declared', playerId: 'p1' }],
};

const phaseRequirements: Phase10PlayerView['phaseRequirements'] = [
  [{ size: 3, type: 'set' }],
  PHASE_10_REQUIREMENT_TYPES.map((type) => ({ size: 4, type })),
  [
    { size: 3, type: 'set' },
    { size: 3, type: 'set' },
  ],
];

const laidGroups: Phase10LaidGroup[] = PHASE_10_REQUIREMENT_TYPES.flatMap(
  (type) =>
    [
      [red7, red7],
      [red7, wild],
      [wild, wild],
    ].map((cards) => ({
      cards,
      cardIds: cards.map((card) => card.id),
      color: cards.includes(red7) ? ('red' as const) : null,
      label: 'Rules package label',
      runEnd: cards.includes(red7) ? 8 : null,
      runStart: cards.includes(red7) ? 7 : null,
      type,
      value: cards.includes(red7) ? 7 : null,
    })),
);

describe('game text', () => {
  it('has a German message for every English one, and a different one', () => {
    const english = messages(gameText('en'));
    const germanMessages = new Map(messages(german));

    expect(english.map(([key]) => key).sort()).toEqual(
      [...germanMessages.keys()].sort(),
    );
    expect(
      english
        .filter(
          ([key, message]) =>
            !SAME_IN_BOTH_LANGUAGES.has(key) &&
            germanMessages.get(key) === message,
        )
        .map(([key]) => key),
    ).toEqual([]);
    expectGerman(
      [...germanMessages.values()].map((message) =>
        message.replace(/\{\w+\}/g, '…'),
      ),
    );
  });

  it('names every UNO card in German', () => {
    expectGerman(
      UNO_CARD_KINDS.flatMap((kind) =>
        kind === 'wild' || kind === 'wild-draw-four'
          ? [unoCardName({ color: 'wild', kind }, uno)]
          : UNO_COLORS.map((color) =>
              unoCardName({ color, kind, value: 7 }, uno),
            ),
      ),
    );
    expectGerman(
      UNO_CARD_KINDS.filter((kind) => kind !== 'number').map(
        (kind) => uno.cardFace[kind],
      ),
    );
  });

  it('puts every UNO event and button into German', () => {
    expect(Object.keys(unoEvents).sort()).toEqual([...UNO_EVENT_TYPES].sort());

    const sentences = Object.values(unoEvents)
      .flat()
      .map((event) => describeUnoEvent(event, uno, playerName));

    expect(sentences.filter((sentence) => sentence === null)).toHaveLength(1);
    expectGerman(sentences.filter((sentence) => sentence !== null));

    const moves: UnoMove[] = ['draw-card', 'pass'].map((kind) => ({
      createdAt: '2026-04-17T12:00:00.000Z',
      kind,
      payload: {},
      playerId: 'p1',
    }));

    expectGerman(
      [0, 4].flatMap((pendingDrawAmount) =>
        moves.map((move) =>
          describeUnoAction(move, { pendingDrawAmount, text: uno }),
        ),
      ),
    );
  });

  it('names every Phase 10 card, phase and group in German', () => {
    expectGerman(
      PHASE_10_CARD_KINDS.flatMap((kind) =>
        kind === 'number'
          ? PHASE_10_COLORS.map((color) =>
              phase10CardName(phase10Card(kind, color), phase10),
            )
          : [phase10CardName(phase10Card(kind, kind), phase10)],
      ),
    );
    expectGerman(
      phaseRequirements.flatMap((requirements, index) => [
        phase10PhaseName(index + 1, requirements, phase10),
        ...requirements.map((requirement) =>
          phase10RequirementName(requirement, phase10),
        ),
      ]),
    );
    expectGerman(laidGroups.map((group) => phase10GroupName(group, phase10)));
  });

  it('puts every Phase 10 event and button into German', () => {
    expect(Object.keys(phase10Events).sort()).toEqual(
      [...PHASE_10_EVENT_TYPES].sort(),
    );

    const sentences = Object.values(phase10Events)
      .flat()
      .map((event) =>
        describePhase10Event(event, phase10, { phaseRequirements, playerName }),
      );

    expect(sentences.filter((sentence) => sentence === null)).toHaveLength(1);
    expectGerman(sentences.filter((sentence) => sentence !== null));

    const view: Phase10PlayerView = {
      activePlayerId: 'p1',
      discardTop: red7,
      drawPileCount: 40,
      legalActions: [],
      matchResultBanner: null,
      phaseLabel: 'Rules package label',
      phaseNumber: 2,
      phaseOrder: [],
      phaseRequirements,
      players: (['p1', 'p2'] as const).map((playerId) => ({
        controller: 'human',
        displayName: playerName(playerId),
        handCount: 2,
        isActive: playerId === 'p1',
        isViewer: playerId === 'p1',
        laidGroups,
        phaseComplete: true,
        phaseLabel: 'Rules package label',
        phaseNumber: 2,
        playerId,
        skipped: false,
        visibleCards: playerId === 'p1' ? [red7, wild] : [],
      })),
      round: 1,
      status: 'Rules package label',
      viewerPlayerId: 'p1',
    };
    const move = { createdAt: '2026-04-26T12:00:00.000Z', playerId: 'p1' };
    const moves: Phase10Move[] = [
      { ...move, kind: 'draw-card', payload: { source: 'draw' } },
      { ...move, kind: 'draw-card', payload: { source: 'discard' } },
      { ...move, kind: 'lay-phase', payload: { groups: [[red7.id]] } },
      ...laidGroups.map((_group, groupIndex) => ({
        ...move,
        kind: 'hit-phase' as const,
        payload: { cardId: red7.id, groupIndex, targetPlayerId: 'p2' },
      })),
      { ...move, kind: 'discard-card', payload: { cardId: wild.id } },
      {
        ...move,
        kind: 'discard-card',
        payload: { cardId: red7.id, targetPlayerId: 'p2' },
      },
    ];

    expectGerman(
      moves.map((candidate) => describePhase10Action(candidate, view, phase10)),
    );
  });
});
