import assert from 'node:assert/strict';
import test from 'node:test';

import { createGameEngine } from '@repo/game-engine';

import {
  choosePhase10Move,
  createPhase10Adapter,
  defaultPhase10Phases,
  defaultPhase10Rules,
  formatPhase10PhaseLabel,
  parsePhase10Move,
  parsePhase10Setup,
  type Phase10Card,
  type Phase10PhaseDefinition,
  type Phase10Move,
  type Phase10State,
} from '../src/index.ts';
import type { MatchState, PlayerProfile } from '@repo/game-contracts';

const adapter = createPhase10Adapter();

/** The state after a move; its events have tests of their own. */
function applyMove(state: MatchState<Phase10State>, move: Phase10Move) {
  return adapter.applyMove(state, move).state;
}

const players: readonly PlayerProfile[] = [
  { playerId: 'p1', displayName: 'Alice', seat: 1 },
  { playerId: 'p2', displayName: 'Bob', seat: 2 },
  { playerId: 'p3', displayName: 'Casey', seat: 3 },
];

function numberCard(
  color: Exclude<Phase10Card['color'], 'wild' | 'skip'>,
  value: number,
  id: string,
): Phase10Card {
  return {
    color,
    id,
    kind: 'number',
    label: `${color}-${value}`,
    value,
  };
}

function wild(id: string): Phase10Card {
  return {
    color: 'wild',
    id,
    kind: 'wild',
    label: 'Wild',
  };
}

function skip(id: string): Phase10Card {
  return {
    color: 'skip',
    id,
    kind: 'skip',
    label: 'Skip',
  };
}

function createState(
  state: Partial<Phase10State>,
  activePlayerId = 'p1',
): MatchState<Phase10State> {
  const phaseDefinitions: readonly Phase10PhaseDefinition[] =
    state.phaseDefinitions ?? defaultPhase10Phases;

  return {
    matchId: 'match-phase-10',
    gameId: 'phase-10',
    players,
    activePlayerId,
    turn: 1,
    executionMode: 'local',
    state: {
      discardPile: [numberCard('red', 9, 'discard-red-9')],
      drawPile: [
        numberCard('yellow', 3, 'draw-yellow-3'),
        numberCard('blue', 8, 'draw-blue-8'),
        numberCard('green', 4, 'draw-green-4'),
      ],
      drawnCardThisTurn: false,
      hands: {
        p1: [
          numberCard('red', 5, 'red-5'),
          numberCard('yellow', 5, 'yellow-5'),
          wild('wild-1'),
          numberCard('red', 7, 'red-7'),
          numberCard('blue', 7, 'blue-7'),
          numberCard('green', 7, 'green-7'),
          skip('skip-1'),
        ],
        p2: [
          numberCard('green', 2, 'p2-green-2'),
          numberCard('red', 4, 'p2-red-4'),
        ],
        p3: [
          numberCard('yellow', 6, 'p3-yellow-6'),
          numberCard('blue', 6, 'p3-blue-6'),
        ],
      },
      lastEvent: `${phaseDefinitions[0]?.label ?? 'Phase 1'} started`,
      phaseDefinitions,
      phases: {
        p1: {
          label: phaseDefinitions[0]!.label,
          laidGroups: null,
          phaseIndex: 0,
          phaseNumber: 1,
        },
        p2: {
          label: phaseDefinitions[0]!.label,
          laidGroups: null,
          phaseIndex: 0,
          phaseNumber: 1,
        },
        p3: {
          label: phaseDefinitions[0]!.label,
          laidGroups: null,
          phaseIndex: 0,
          phaseNumber: 1,
        },
      },
      round: 1,
      rules: defaultPhase10Rules,
      seed: 'test-seed',
      skippedPlayerIds: [],
      winnerPlayerId: null,
      ...state,
    },
  };
}

test('Phase 10 initial state is deterministic for the same seed', () => {
  const first = adapter.createInitialState({
    matchId: 'phase-10-1',
    players: players.slice(0, 2),
    setup: { seed: 'phase-seed' },
    executionMode: 'local',
  });
  const second = adapter.createInitialState({
    matchId: 'phase-10-2',
    players: players.slice(0, 2),
    setup: { seed: 'phase-seed' },
    executionMode: 'local',
  });

  assert.deepEqual(first.state.hands.p1, second.state.hands.p1);
  assert.deepEqual(first.state.discardPile, second.state.discardPile);
});

test('Phase 10 parsers reject invalid setup and move payloads', () => {
  assert.throws(
    () => parsePhase10Setup({ rules: { allowSkipping: 'yes' } }),
    /allowSkipping must be a boolean/,
  );
  assert.throws(
    () =>
      parsePhase10Move({
        playerId: 'p1',
        kind: 'draw-card',
        createdAt: '2026-04-26T12:00:00.000Z',
        payload: {
          source: 'middle',
        },
      }),
    /draw source/,
  );
  assert.throws(
    () =>
      parsePhase10Move({
        playerId: 'p1',
        kind: 'lay-phase',
        createdAt: '2026-04-26T12:00:00.000Z',
        payload: {
          groups: ['red-5'],
        },
      }),
    /groups must contain card ids/,
  );
  assert.throws(
    () => parsePhase10Setup({ phases: [{ setCount: 0, setSize: 3 }] }),
    /positive integer/,
  );
});

test('Phase 10 setup accepts a custom ordered phase list', () => {
  const parsed = parsePhase10Setup({
    phases: [
      { setCount: 1, setSize: 4 },
      { label: 'Final sprint', setCount: 3, setSize: 2 },
    ],
    seed: 'custom-seed',
  });

  assert.deepEqual(parsed.phases, [
    {
      id: 'phase-1',
      label: formatPhase10PhaseLabel(1, 4, 1),
      requirements: [{ size: 4, type: 'set' }],
      setCount: 1,
      setSize: 4,
    },
    {
      id: 'phase-2',
      label: 'Final sprint',
      requirements: [
        { size: 2, type: 'set' },
        { size: 2, type: 'set' },
        { size: 2, type: 'set' },
      ],
      setCount: 3,
      setSize: 2,
    },
  ]);
});

test('Phase 10 setup accepts mixed requirement phases', () => {
  const parsed = parsePhase10Setup({
    phases: [
      {
        requirements: [
          { size: 4, type: 'color' },
          { size: 4, type: 'run' },
        ],
      },
    ],
  });

  assert.deepEqual(parsed.phases, [
    {
      id: 'phase-1',
      label: 'Phase 1: 4 cards of one color + street of 4',
      requirements: [
        { size: 4, type: 'color' },
        { size: 4, type: 'run' },
      ],
    },
  ]);
});

test('players must draw before they can lay or discard', () => {
  const legalMoves = adapter.listLegalMoves(createState({}));

  assert.deepEqual(
    legalMoves.map((move) => move.kind),
    ['draw-card', 'draw-card'],
  );
});

test('drawing from discard picks up the top card and enables the completed phase', () => {
  const drawState = createState({
    discardPile: [wild('discard-wild')],
    hands: {
      p1: [
        numberCard('red', 5, 'red-5'),
        numberCard('yellow', 5, 'yellow-5'),
        numberCard('red', 7, 'red-7'),
        numberCard('blue', 7, 'blue-7'),
        numberCard('green', 7, 'green-7'),
        numberCard('blue', 1, 'blue-1'),
        skip('skip-1'),
      ],
      p2: [numberCard('green', 2, 'p2-green-2')],
      p3: [numberCard('yellow', 6, 'p3-yellow-6')],
    },
  });

  const nextState = applyMove(drawState, {
    playerId: 'p1',
    kind: 'draw-card',
    createdAt: '2026-04-26T12:00:00.000Z',
    payload: {
      source: 'discard',
    },
  });
  const layMove = adapter
    .listLegalMoves(nextState)
    .find(
      (move): move is Extract<Phase10Move, { kind: 'lay-phase' }> =>
        move.kind === 'lay-phase',
    );

  assert.deepEqual(nextState.state.discardPile, []);
  assert.equal(nextState.state.hands.p1.at(-1)?.id, 'discard-wild');
  assert.equal(nextState.state.drawnCardThisTurn, true);
  assert.ok(layMove);
  assert.deepEqual(layMove.payload.groups, [
    ['red-5', 'yellow-5', 'discard-wild'],
    ['red-7', 'blue-7', 'green-7'],
  ]);
});

test('laying phase 1 removes two sets from hand and records them on the table', () => {
  const state = createState({
    drawnCardThisTurn: true,
  });
  const layMove = adapter
    .listLegalMoves(state)
    .find(
      (move): move is Extract<Phase10Move, { kind: 'lay-phase' }> =>
        move.kind === 'lay-phase',
    );

  assert.ok(layMove);

  const nextState = applyMove(state, layMove);
  const laidGroups = nextState.state.phases.p1?.laidGroups ?? [];

  assert.equal(laidGroups.length, 2);
  assert.equal(nextState.state.hands.p1?.length, 1);
  assert.equal(
    laidGroups.every((group) => group.type === 'set'),
    true,
  );
});

test('configured phases can require a different number of sets and card counts', () => {
  const customPhases: readonly Phase10PhaseDefinition[] = [
    {
      id: 'phase-1',
      label: formatPhase10PhaseLabel(1, 4, 1),
      setCount: 1,
      setSize: 4,
    },
  ];
  const state = createState({
    drawnCardThisTurn: true,
    hands: {
      p1: [
        numberCard('red', 9, 'red-9'),
        numberCard('blue', 9, 'blue-9'),
        numberCard('green', 9, 'green-9'),
        wild('wild-9'),
        skip('skip-1'),
      ],
      p2: [numberCard('yellow', 8, 'p2-yellow-8')],
      p3: [numberCard('green', 8, 'p3-green-8')],
    },
    phaseDefinitions: customPhases,
    phases: {
      p1: {
        label: customPhases[0]!.label,
        laidGroups: null,
        phaseIndex: 0,
        phaseNumber: 1,
      },
      p2: {
        label: customPhases[0]!.label,
        laidGroups: null,
        phaseIndex: 0,
        phaseNumber: 1,
      },
      p3: {
        label: customPhases[0]!.label,
        laidGroups: null,
        phaseIndex: 0,
        phaseNumber: 1,
      },
    },
  });

  const layMove = adapter
    .listLegalMoves(state)
    .find(
      (move): move is Extract<Phase10Move, { kind: 'lay-phase' }> =>
        move.kind === 'lay-phase',
    );

  assert.ok(layMove);
  assert.deepEqual(layMove.payload.groups, [
    ['red-9', 'blue-9', 'green-9', 'wild-9'],
  ]);
});

test('configured phases can combine one-color groups and streets', () => {
  const customPhases: readonly Phase10PhaseDefinition[] = [
    {
      id: 'phase-1',
      label: 'Phase 1: 4 cards of one color + street of 4',
      requirements: [
        { size: 4, type: 'color' },
        { size: 4, type: 'run' },
      ],
    },
  ];
  const state = createState({
    drawnCardThisTurn: true,
    hands: {
      p1: [
        numberCard('red', 1, 'red-1'),
        numberCard('red', 6, 'red-6'),
        numberCard('red', 9, 'red-9'),
        wild('wild-color'),
        numberCard('blue', 2, 'blue-2'),
        numberCard('yellow', 3, 'yellow-3'),
        numberCard('green', 4, 'green-4'),
        numberCard('red', 5, 'red-5'),
      ],
      p2: [numberCard('yellow', 8, 'p2-yellow-8')],
      p3: [numberCard('green', 8, 'p3-green-8')],
    },
    phaseDefinitions: customPhases,
    phases: {
      p1: {
        label: customPhases[0]!.label,
        laidGroups: null,
        phaseIndex: 0,
        phaseNumber: 1,
      },
      p2: {
        label: customPhases[0]!.label,
        laidGroups: null,
        phaseIndex: 0,
        phaseNumber: 1,
      },
      p3: {
        label: customPhases[0]!.label,
        laidGroups: null,
        phaseIndex: 0,
        phaseNumber: 1,
      },
    },
  });

  const layMove = adapter
    .listLegalMoves(state)
    .find(
      (move): move is Extract<Phase10Move, { kind: 'lay-phase' }> =>
        move.kind === 'lay-phase',
    );

  assert.ok(layMove);
  assert.deepEqual(layMove.payload.groups, [
    ['red-1', 'red-6', 'red-9', 'wild-color'],
    ['blue-2', 'yellow-3', 'green-4', 'red-5'],
  ]);
});

test('hitting adds a matching card onto an existing laid set', () => {
  const state = createState({
    drawnCardThisTurn: true,
    hands: {
      p1: [numberCard('green', 4, 'green-4')],
      p2: [numberCard('yellow', 8, 'yellow-8')],
      p3: [numberCard('blue', 10, 'blue-10')],
    },
    phases: {
      p1: {
        label: defaultPhase10Phases[0]!.label,
        laidGroups: [
          {
            cards: [
              numberCard('red', 4, 'laid-red-4'),
              numberCard('blue', 4, 'laid-blue-4'),
              wild('laid-wild-4'),
            ],
            cardIds: ['laid-red-4', 'laid-blue-4', 'laid-wild-4'],
            label: 'Set of 4s + wild',
            type: 'set',
            value: 4,
          },
          {
            cards: [
              numberCard('red', 9, 'laid-red-9'),
              numberCard('yellow', 9, 'laid-yellow-9'),
              numberCard('blue', 9, 'laid-blue-9'),
            ],
            cardIds: ['laid-red-9', 'laid-yellow-9', 'laid-blue-9'],
            label: 'Set of 9s',
            type: 'set',
            value: 9,
          },
        ],
        phaseIndex: 0,
        phaseNumber: 1,
      },
      p2: {
        label: defaultPhase10Phases[0]!.label,
        laidGroups: null,
        phaseIndex: 0,
        phaseNumber: 1,
      },
      p3: {
        label: defaultPhase10Phases[0]!.label,
        laidGroups: null,
        phaseIndex: 0,
        phaseNumber: 1,
      },
    },
  });
  const hitMove = adapter
    .listLegalMoves(state)
    .find(
      (move): move is Extract<Phase10Move, { kind: 'hit-phase' }> =>
        move.kind === 'hit-phase',
    );

  assert.ok(hitMove);

  const nextState = applyMove(state, hitMove);
  const firstGroup = nextState.state.phases.p1?.laidGroups?.[0];

  assert.equal(firstGroup?.cards.length, 4);
  assert.equal(nextState.state.hands.p1?.length, 0);
});

test('hitting can extend laid one-color groups and streets', () => {
  const state = createState({
    drawnCardThisTurn: true,
    hands: {
      p1: [numberCard('red', 11, 'red-11'), numberCard('blue', 6, 'blue-6')],
      p2: [numberCard('yellow', 8, 'yellow-8')],
      p3: [numberCard('green', 10, 'green-10')],
    },
    phases: {
      p1: {
        label: 'Phase 1: 4 red cards + street of 4',
        laidGroups: [
          {
            cards: [
              numberCard('red', 1, 'laid-red-1'),
              numberCard('red', 3, 'laid-red-3'),
              numberCard('red', 7, 'laid-red-7'),
              wild('laid-wild-red'),
            ],
            cardIds: [
              'laid-red-1',
              'laid-red-3',
              'laid-red-7',
              'laid-wild-red',
            ],
            color: 'red',
            label: '4 red cards + wild',
            type: 'color',
          },
          {
            cards: [
              numberCard('yellow', 2, 'laid-yellow-2'),
              numberCard('green', 3, 'laid-green-3'),
              numberCard('red', 4, 'laid-red-4'),
              numberCard('blue', 5, 'laid-blue-5'),
            ],
            cardIds: [
              'laid-yellow-2',
              'laid-green-3',
              'laid-red-4',
              'laid-blue-5',
            ],
            label: 'Street 2-5',
            runEnd: 5,
            runStart: 2,
            type: 'run',
          },
        ],
        phaseIndex: 0,
        phaseNumber: 1,
      },
      p2: {
        label: defaultPhase10Phases[0]!.label,
        laidGroups: null,
        phaseIndex: 0,
        phaseNumber: 1,
      },
      p3: {
        label: defaultPhase10Phases[0]!.label,
        laidGroups: null,
        phaseIndex: 0,
        phaseNumber: 1,
      },
    },
  });

  const hitMoves = adapter
    .listLegalMoves(state)
    .filter(
      (move): move is Extract<Phase10Move, { kind: 'hit-phase' }> =>
        move.kind === 'hit-phase',
    );

  assert.equal(hitMoves.length, 2);

  const colorHitState = applyMove(state, hitMoves[0]!);
  const runHitState = applyMove(state, hitMoves[1]!);

  assert.equal(colorHitState.state.phases.p1?.laidGroups?.[0]?.cards.length, 5);
  assert.equal(runHitState.state.phases.p1?.laidGroups?.[1]?.cards.length, 5);
});

test('drawing from an empty pile recycles older discards with the match seed', () => {
  const recycleState = createState({
    drawPile: [],
    discardPile: [
      numberCard('red', 1, 'discard-red-1'),
      numberCard('yellow', 2, 'discard-yellow-2'),
      numberCard('green', 3, 'discard-green-3'),
    ],
    hands: {
      p1: [numberCard('red', 5, 'red-5'), numberCard('yellow', 5, 'yellow-5')],
      p2: [numberCard('green', 2, 'p2-green-2')],
      p3: [numberCard('blue', 10, 'p3-blue-10')],
    },
    seed: 'phase-recycle-seed',
  });

  const firstDraw = applyMove(recycleState, {
    playerId: 'p1',
    kind: 'draw-card',
    createdAt: '2026-04-26T12:00:00.000Z',
    payload: {
      source: 'draw',
    },
  });
  const secondDraw = applyMove(recycleState, {
    playerId: 'p1',
    kind: 'draw-card',
    createdAt: '2026-04-26T12:00:00.000Z',
    payload: {
      source: 'draw',
    },
  });

  assert.equal(firstDraw.state.discardPile.at(-1)?.id, 'discard-green-3');
  assert.equal(firstDraw.state.drawPile.length, 1);
  assert.equal(firstDraw.state.hands.p1.length, 3);
  assert.equal(
    firstDraw.state.hands.p1.at(-1)?.id,
    secondDraw.state.hands.p1.at(-1)?.id,
  );
  assert.notEqual(firstDraw.state.hands.p1.at(-1)?.id, 'discard-green-3');
});

test('discarding skip skips the targeted player on the next turn', () => {
  const afterLay = applyMove(
    createState({
      drawnCardThisTurn: true,
      hands: {
        p1: [
          numberCard('red', 5, 'red-5'),
          numberCard('yellow', 5, 'yellow-5'),
          wild('wild-1'),
          numberCard('red', 7, 'red-7'),
          numberCard('blue', 7, 'blue-7'),
          numberCard('green', 7, 'green-7'),
          skip('skip-1'),
          numberCard('red', 1, 'red-1'),
        ],
        p2: [numberCard('green', 2, 'p2-green-2')],
        p3: [numberCard('blue', 11, 'p3-blue-11')],
      },
    }),
    {
      playerId: 'p1',
      kind: 'lay-phase',
      createdAt: '2026-04-26T12:00:00.000Z',
      payload: {
        groups: [
          ['red-5', 'yellow-5', 'wild-1'],
          ['red-7', 'blue-7', 'green-7'],
        ],
      },
    },
  );

  const afterDiscard = applyMove(afterLay, {
    playerId: 'p1',
    kind: 'discard-card',
    createdAt: '2026-04-26T12:00:01.000Z',
    payload: {
      cardId: 'skip-1',
      targetPlayerId: 'p2',
    },
  });

  assert.equal(afterDiscard.activePlayerId, 'p3');
  assert.equal(afterDiscard.state.skippedPlayerIds.includes('p2'), false);
});

test('with skipping disabled a skip card is a plain discard', () => {
  const state = createState({
    drawnCardThisTurn: true,
    hands: {
      p1: [skip('skip-1'), numberCard('red', 1, 'red-1')],
      p2: [numberCard('green', 2, 'p2-green-2')],
      p3: [numberCard('blue', 11, 'p3-blue-11')],
    },
    rules: { ...defaultPhase10Rules, allowSkipping: false },
  });
  const skipMoves = adapter
    .listLegalMoves(state, 'p1')
    .filter(
      (move) =>
        move.kind === 'discard-card' && move.payload.cardId === 'skip-1',
    );

  assert.equal(skipMoves.length, 1);

  const afterDiscard = applyMove(state, skipMoves[0]!);

  assert.equal(afterDiscard.activePlayerId, 'p2');
  assert.deepEqual(afterDiscard.state.skippedPlayerIds, []);
  assert.equal(afterDiscard.state.discardPile.at(-1)?.id, 'skip-1');
});

test('with skipping disabled a skip card cannot target a player', () => {
  assert.throws(
    () =>
      applyMove(
        createState({
          drawnCardThisTurn: true,
          rules: { ...defaultPhase10Rules, allowSkipping: false },
        }),
        {
          playerId: 'p1',
          kind: 'discard-card',
          createdAt: '2026-04-26T12:00:00.000Z',
          payload: {
            cardId: 'skip-1',
            targetPlayerId: 'p2',
          },
        },
      ),
    /Skipping is disabled for this table/,
  );
});

test('bot games finish with skipping disabled', () => {
  for (const seed of ['skip-off-1', 'skip-off-2', 'skip-off-3']) {
    let state = adapter.createInitialState({
      matchId: `match-${seed}`,
      players,
      setup: { seed, rules: { allowSkipping: false } },
      executionMode: 'local',
    });

    for (let step = 0; step < 20_000; step += 1) {
      if (state.state.winnerPlayerId) {
        break;
      }

      const playerId = state.activePlayerId;
      const move = choosePhase10Move({
        legalMoves: adapter.listLegalMoves(state, playerId),
        playerId,
        seed: `${seed}-${step}`,
        state,
      });

      assert.ok(move, `no move for ${playerId}`);
      state = applyMove(state, move);
    }

    assert.ok(state.state.winnerPlayerId, `${seed} did not finish`);
  }
});

test('finishing after laying phase declares the winner', () => {
  const engine = createGameEngine(adapter);
  const afterLay = applyMove(
    createState({
      drawnCardThisTurn: true,
      hands: {
        p1: [
          numberCard('red', 5, 'red-5'),
          numberCard('yellow', 5, 'yellow-5'),
          wild('wild-1'),
          numberCard('red', 7, 'red-7'),
          numberCard('blue', 7, 'blue-7'),
          numberCard('green', 7, 'green-7'),
          skip('skip-1'),
        ],
        p2: [numberCard('green', 2, 'p2-green-2')],
        p3: [numberCard('blue', 11, 'p3-blue-11')],
      },
    }),
    {
      playerId: 'p1',
      kind: 'lay-phase',
      createdAt: '2026-04-26T12:00:00.000Z',
      payload: {
        groups: [
          ['red-5', 'yellow-5', 'wild-1'],
          ['red-7', 'blue-7', 'green-7'],
        ],
      },
    },
  );

  const transition = engine.submitMove(afterLay, {
    playerId: 'p1',
    kind: 'discard-card',
    createdAt: '2026-04-26T12:00:01.000Z',
    payload: {
      cardId: 'skip-1',
      targetPlayerId: 'p2',
    },
  });

  assert.equal(transition.nextState.state.winnerPlayerId, 'p1');
  assert.deepEqual(engine.finalize(transition.nextState)?.winnerIds, ['p1']);
});

test('finishing a non-final configured phase advances the round and next target', () => {
  const customPhases: readonly Phase10PhaseDefinition[] = [
    {
      id: 'phase-1',
      label: formatPhase10PhaseLabel(2, 3, 1),
      setCount: 2,
      setSize: 3,
    },
    {
      id: 'phase-2',
      label: formatPhase10PhaseLabel(1, 4, 2),
      setCount: 1,
      setSize: 4,
    },
  ];
  const state = createState({
    drawnCardThisTurn: true,
    hands: {
      p1: [skip('skip-1')],
      p2: [numberCard('green', 2, 'p2-green-2')],
      p3: [numberCard('blue', 11, 'p3-blue-11')],
    },
    phaseDefinitions: customPhases,
    phases: {
      p1: {
        label: customPhases[0]!.label,
        laidGroups: [
          {
            cards: [
              numberCard('red', 5, 'red-5'),
              numberCard('yellow', 5, 'yellow-5'),
              wild('wild-1'),
            ],
            cardIds: ['red-5', 'yellow-5', 'wild-1'],
            label: 'Set of 5s + wild',
            type: 'set',
            value: 5,
          },
          {
            cards: [
              numberCard('red', 7, 'red-7'),
              numberCard('blue', 7, 'blue-7'),
              numberCard('green', 7, 'green-7'),
            ],
            cardIds: ['red-7', 'blue-7', 'green-7'],
            label: 'Set of 7s',
            type: 'set',
            value: 7,
          },
        ],
        phaseIndex: 0,
        phaseNumber: 1,
      },
      p2: {
        label: customPhases[0]!.label,
        laidGroups: null,
        phaseIndex: 0,
        phaseNumber: 1,
      },
      p3: {
        label: customPhases[0]!.label,
        laidGroups: null,
        phaseIndex: 0,
        phaseNumber: 1,
      },
    },
  });

  const nextState = applyMove(state, {
    playerId: 'p1',
    kind: 'discard-card',
    createdAt: '2026-04-26T12:00:01.000Z',
    payload: {
      cardId: 'skip-1',
      targetPlayerId: 'p2',
    },
  });

  assert.equal(nextState.state.winnerPlayerId, null);
  assert.equal(nextState.state.round, 2);
  assert.equal(nextState.activePlayerId, 'p1');
  assert.equal(nextState.state.phases.p1?.phaseIndex, 1);
  assert.equal(nextState.state.phases.p1?.label, customPhases[1]!.label);
  assert.equal(nextState.state.phases.p2?.phaseIndex, 0);
  assert.equal(nextState.state.phases.p1?.laidGroups, null);
  assert.equal(nextState.state.hands.p1?.length, defaultPhase10Rules.handSize);
});

test('Phase 10 bots prefer laying a completed phase when it is available', () => {
  const state = createState({
    drawnCardThisTurn: true,
  });
  const legalMoves = adapter.listLegalMoves(state);
  const selectedMove = choosePhase10Move({
    legalMoves,
    playerId: 'p1',
    seed: 'bot-seed',
    state,
  });

  assert.equal(selectedMove?.kind, 'lay-phase');
});

function hitLastCardState(phaseDefinitions: readonly Phase10PhaseDefinition[]) {
  const phase = {
    label: phaseDefinitions[0]!.label,
    laidGroups: null,
    phaseIndex: 0,
    phaseNumber: 1,
  };

  return createState({
    drawnCardThisTurn: true,
    hands: {
      p1: [numberCard('green', 5, 'green-5')],
      p2: [numberCard('green', 2, 'p2-green-2')],
      p3: [numberCard('blue', 11, 'p3-blue-11')],
    },
    phaseDefinitions,
    phases: {
      p1: {
        ...phase,
        laidGroups: [
          {
            cards: [
              numberCard('red', 5, 'red-5'),
              numberCard('yellow', 5, 'yellow-5'),
              wild('wild-1'),
            ],
            cardIds: ['red-5', 'yellow-5', 'wild-1'],
            label: 'Set of 5s + wild',
            type: 'set',
            value: 5,
          },
        ],
      },
      p2: phase,
      p3: phase,
    },
  });
}

test('hitting the last card in the final phase wins the match', () => {
  const engine = createGameEngine(adapter);
  const state = hitLastCardState(defaultPhase10Phases);
  const hit = engine
    .inspect(state)
    .legalMoves.find((move) => move.kind === 'hit-phase');

  assert.ok(hit);
  const { nextState, result } = engine.submitMove(state, hit);

  assert.equal(nextState.state.winnerPlayerId, 'p1');
  assert.deepEqual(result?.winnerIds, ['p1']);
});

test('hitting the last card in an earlier phase starts the next round', () => {
  const engine = createGameEngine(adapter);
  const state = hitLastCardState([
    { id: 'phase-1', label: 'One set', setCount: 1, setSize: 3 },
    { id: 'phase-2', label: 'Bigger set', setCount: 1, setSize: 4 },
  ]);
  const hit = engine
    .inspect(state)
    .legalMoves.find((move) => move.kind === 'hit-phase');

  assert.ok(hit);
  const { nextState } = engine.submitMove(state, hit);

  assert.equal(nextState.state.winnerPlayerId, null);
  assert.equal(nextState.state.round, 2);
  assert.equal(nextState.state.phases.p1?.phaseIndex, 1);
  assert.equal(nextState.state.drawnCardThisTurn, false);
});

test('laying a phase with the whole hand wins the final phase', () => {
  const engine = createGameEngine(adapter);
  const state = createState({
    drawnCardThisTurn: true,
    hands: {
      p1: [
        numberCard('red', 5, 'red-5'),
        numberCard('yellow', 5, 'yellow-5'),
        wild('wild-1'),
        numberCard('red', 7, 'red-7'),
        numberCard('blue', 7, 'blue-7'),
        numberCard('green', 7, 'green-7'),
      ],
      p2: [numberCard('green', 2, 'p2-green-2')],
      p3: [numberCard('blue', 11, 'p3-blue-11')],
    },
  });
  const lay = engine
    .inspect(state)
    .legalMoves.find((move) => move.kind === 'lay-phase');

  assert.ok(lay);
  assert.deepEqual(engine.submitMove(state, lay).result?.winnerIds, ['p1']);
});

test('skip cards are only dealt at tables that allow skipping', () => {
  function deckFor(allowSkipping: boolean) {
    const { state } = adapter.createInitialState({
      matchId: 'deck',
      players,
      setup: { seed: 'deck', rules: { allowSkipping } },
      executionMode: 'local',
    });
    return [
      ...state.drawPile,
      ...state.discardPile,
      ...Object.values(state.hands).flat(),
    ];
  }

  const withSkips = deckFor(true);
  const withoutSkips = deckFor(false);

  assert.equal(withSkips.length, 108);
  assert.equal(withSkips.filter((card) => card.kind === 'skip').length, 4);
  assert.equal(withoutSkips.length, 104);
  assert.ok(withoutSkips.every((card) => card.kind !== 'skip'));
});
