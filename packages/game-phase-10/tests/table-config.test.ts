import assert from 'node:assert/strict';
import test from 'node:test';

import {
  addPhase10Phase,
  addPhase10Requirement,
  canResizePhase10Requirement,
  createDefaultPhase10TableConfig,
  defaultPhase10Phases,
  isPhase10ExamplePresetId,
  movePhase10Phase,
  parsePhase10PhaseTokens,
  removePhase10Phase,
  removePhase10Requirement,
  resizePhase10Requirement,
  toPhase10PhaseTokens,
} from '../src/index.ts';

function phases(value: string) {
  const parsed = parsePhase10PhaseTokens(value);
  assert.ok(parsed);
  return parsed;
}

test('default table config copies the default phases', () => {
  const config = createDefaultPhase10TableConfig();

  assert.equal(config.presetId, 'mixed-table');
  assert.deepEqual(toPhase10PhaseTokens(config.phases), ['s3+s3']);
  assert.notEqual(config.phases[0], defaultPhase10Phases[0]);
});

test('phase tokens survive a round trip and number the phases', () => {
  const parsed = phases(' s3+r4 , c7 ');

  assert.deepEqual(toPhase10PhaseTokens(parsed), ['s3+r4', 'c7']);
  assert.deepEqual(
    parsed.map(({ id, label }) => ({ id, label })),
    [
      { id: 'phase-1', label: 'Phase 1: set of 3 + street of 4' },
      { id: 'phase-2', label: 'Phase 2: 7 cards of one color' },
    ],
  );
});

test('phase tokens are rejected as a whole when one is invalid', () => {
  for (const value of [
    null,
    '',
    ' , ',
    '+',
    'x3',
    's1',
    's7',
    'r13',
    's2.5',
    's3,x3',
  ]) {
    assert.equal(parsePhase10PhaseTokens(value), null, String(value));
  }
});

test('phases can be added, moved and removed and stay numbered', () => {
  const added = addPhase10Phase(phases('s3,r4'));
  assert.deepEqual(toPhase10PhaseTokens(added), ['s3', 'r4', 's2']);

  const moved = movePhase10Phase(added, 2, 0);
  assert.deepEqual(toPhase10PhaseTokens(moved), ['s2', 's3', 'r4']);
  assert.deepEqual(
    moved.map((phase) => phase.id),
    ['phase-1', 'phase-2', 'phase-3'],
  );
  assert.equal(moved[2]?.label, 'Phase 3: street of 4');
  assert.deepEqual(movePhase10Phase(added, 0, -1), added);
  assert.deepEqual(movePhase10Phase(added, 2, 3), added);

  assert.deepEqual(toPhase10PhaseTokens(removePhase10Phase(moved, 1)), [
    's2',
    'r4',
  ]);
});

test('requirements can be added, resized within limits and removed', () => {
  const added = addPhase10Requirement(phases('s3,r4'), 1, 'color');
  assert.deepEqual(toPhase10PhaseTokens(added), ['s3', 'r4+c4']);

  const resized = resizePhase10Requirement(added, 1, 0, 1);
  assert.deepEqual(toPhase10PhaseTokens(resized), ['s3', 'r5+c4']);
  assert.equal(
    resized[1]?.label,
    'Phase 2: street of 5 + 4 cards of one color',
  );

  assert.deepEqual(
    toPhase10PhaseTokens(removePhase10Requirement(resized, 1, 0)),
    ['s3', 'c4'],
  );

  assert.equal(canResizePhase10Requirement({ type: 'set', size: 6 }, 1), false);
  assert.equal(canResizePhase10Requirement({ type: 'run', size: 6 }, 1), true);
  assert.equal(
    canResizePhase10Requirement({ type: 'run', size: 2 }, -1),
    false,
  );
  assert.deepEqual(
    toPhase10PhaseTokens(resizePhase10Requirement(phases('s6'), 0, 0, 1)),
    ['s6'],
  );
});

test('preset ids are recognised', () => {
  assert.equal(isPhase10ExamplePresetId('bot-duel'), true);
  assert.equal(isPhase10ExamplePresetId('unknown'), false);
  assert.equal(isPhase10ExamplePresetId(null), false);
});
