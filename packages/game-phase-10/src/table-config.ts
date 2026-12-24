import { phase10ExamplePresets } from './catalog.ts';
import {
  defaultPhase10Phases,
  formatPhase10PhaseLabel,
  formatPhase10RequirementLabel,
} from './phase-definitions.ts';
import type {
  Phase10ExamplePresetId,
  Phase10PhaseDefinition,
  Phase10PhaseRequirement,
} from './types.ts';

/** The phase list and seating a player puts together before starting a round. */
export type Phase10TableConfig = {
  phases: Phase10PhaseDefinition[];
  presetId: Phase10ExamplePresetId;
};

type RequirementType = Phase10PhaseRequirement['type'];

const DEFAULT_PRESET_ID: Phase10ExamplePresetId = 'mixed-table';
const MIN_REQUIREMENT_SIZE = 2;
const MAX_REQUIREMENT_SIZE: Record<RequirementType, number> = {
  color: 12,
  run: 12,
  set: 6,
};
const REQUIREMENT_TYPE_BY_KEY: Record<string, RequirementType> = {
  c: 'color',
  r: 'run',
  s: 'set',
};

export function clonePhase10Phases(
  phases: readonly Phase10PhaseDefinition[],
): Phase10PhaseDefinition[] {
  return phases.map((phase) => ({
    ...phase,
    requirements: (phase.requirements ?? []).map((requirement) => ({
      ...requirement,
    })),
  }));
}

export function createDefaultPhase10TableConfig(): Phase10TableConfig {
  return {
    phases: clonePhase10Phases(defaultPhase10Phases),
    presetId: DEFAULT_PRESET_ID,
  };
}

function createPhase(
  requirements: readonly Phase10PhaseRequirement[],
  index: number,
): Phase10PhaseDefinition {
  return {
    id: `phase-${index + 1}`,
    label: formatPhase10PhaseLabel(requirements, index + 1),
    requirements,
  };
}

function createDefaultRequirement(
  type: RequirementType,
): Phase10PhaseRequirement {
  return { size: type === 'set' ? 2 : 4, type };
}

function renumberPhases(
  phases: readonly Phase10PhaseDefinition[],
): Phase10PhaseDefinition[] {
  return clonePhase10Phases(phases).map((phase, index) => ({
    ...phase,
    ...createPhase(phase.requirements ?? [], index),
  }));
}

export function addPhase10Phase(
  phases: readonly Phase10PhaseDefinition[],
): Phase10PhaseDefinition[] {
  return renumberPhases([
    ...phases,
    createPhase([createDefaultRequirement('set')], phases.length),
  ]);
}

export function removePhase10Phase(
  phases: readonly Phase10PhaseDefinition[],
  phaseIndex: number,
): Phase10PhaseDefinition[] {
  return renumberPhases(phases.filter((_, index) => index !== phaseIndex));
}

export function movePhase10Phase(
  phases: readonly Phase10PhaseDefinition[],
  fromIndex: number,
  toIndex: number,
): Phase10PhaseDefinition[] {
  const next = [...phases];

  if (toIndex < 0 || toIndex >= phases.length) {
    return next;
  }

  const [phase] = next.splice(fromIndex, 1);

  if (!phase) {
    return next;
  }

  next.splice(toIndex, 0, phase);
  return renumberPhases(next);
}

function updateRequirements(
  phases: readonly Phase10PhaseDefinition[],
  phaseIndex: number,
  update: (
    requirements: readonly Phase10PhaseRequirement[],
  ) => readonly Phase10PhaseRequirement[],
): Phase10PhaseDefinition[] {
  return renumberPhases(
    phases.map((phase, index) =>
      index === phaseIndex
        ? { ...phase, requirements: update(phase.requirements ?? []) }
        : phase,
    ),
  );
}

export function addPhase10Requirement(
  phases: readonly Phase10PhaseDefinition[],
  phaseIndex: number,
  type: RequirementType,
): Phase10PhaseDefinition[] {
  return updateRequirements(phases, phaseIndex, (requirements) => [
    ...requirements,
    createDefaultRequirement(type),
  ]);
}

export function removePhase10Requirement(
  phases: readonly Phase10PhaseDefinition[],
  phaseIndex: number,
  requirementIndex: number,
): Phase10PhaseDefinition[] {
  return updateRequirements(phases, phaseIndex, (requirements) =>
    requirements.filter((_, index) => index !== requirementIndex),
  );
}

export function canResizePhase10Requirement(
  requirement: Phase10PhaseRequirement,
  change: 1 | -1,
): boolean {
  return change === 1
    ? requirement.size < MAX_REQUIREMENT_SIZE[requirement.type]
    : requirement.size > MIN_REQUIREMENT_SIZE;
}

/** Changes the group size by one and stops at the smallest and largest size. */
export function resizePhase10Requirement(
  phases: readonly Phase10PhaseDefinition[],
  phaseIndex: number,
  requirementIndex: number,
  change: 1 | -1,
): Phase10PhaseDefinition[] {
  return updateRequirements(phases, phaseIndex, (requirements) =>
    requirements.map((requirement, index) =>
      index === requirementIndex &&
      canResizePhase10Requirement(requirement, change)
        ? { ...requirement, size: requirement.size + change }
        : requirement,
    ),
  );
}

export function formatPhase10RequirementSummary(
  requirements: readonly Phase10PhaseRequirement[],
): string {
  return requirements.map(formatPhase10RequirementLabel).join(' + ');
}

/** One token per phase, such as `s3+r4` for a set of three and a run of four. */
export function toPhase10PhaseTokens(
  phases: readonly Phase10PhaseDefinition[],
): string[] {
  return phases.map((phase) =>
    (phase.requirements ?? [])
      .map((requirement) => `${requirement.type[0]}${requirement.size}`)
      .join('+'),
  );
}

function parseRequirementToken(token: string): Phase10PhaseRequirement | null {
  const type = REQUIREMENT_TYPE_BY_KEY[token[0] ?? ''];
  const size = Number(token.slice(1));

  return type !== undefined &&
    Number.isInteger(size) &&
    size >= MIN_REQUIREMENT_SIZE &&
    size <= MAX_REQUIREMENT_SIZE[type]
    ? { size, type }
    : null;
}

function splitTokens(value: string, separator: string): string[] {
  return value
    .split(separator)
    .map((token) => token.trim())
    .filter(Boolean);
}

/**
 * Reads the comma-separated form of the phase tokens. A single invalid token
 * makes the whole list invalid.
 */
export function parsePhase10PhaseTokens(
  value: string | null,
): Phase10PhaseDefinition[] | null {
  const phases: Phase10PhaseDefinition[] = [];

  for (const [index, phaseToken] of splitTokens(value ?? '', ',').entries()) {
    const requirements: Phase10PhaseRequirement[] = [];

    for (const token of splitTokens(phaseToken, '+')) {
      const requirement = parseRequirementToken(token);

      if (!requirement) {
        return null;
      }

      requirements.push(requirement);
    }

    if (requirements.length === 0) {
      return null;
    }

    phases.push(createPhase(requirements, index));
  }

  return phases.length > 0 ? phases : null;
}

export function isPhase10ExamplePresetId(
  value: string | null,
): value is Phase10ExamplePresetId {
  return phase10ExamplePresets.some((preset) => preset.id === value);
}
