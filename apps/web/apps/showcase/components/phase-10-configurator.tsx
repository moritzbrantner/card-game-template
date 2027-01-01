'use client';

import type { ComponentProps } from 'react';

import { Button, cn } from '@moritzbrantner/ui';
import {
  addPhase10Phase,
  addPhase10Requirement,
  canResizePhase10Requirement,
  movePhase10Phase,
  phase10ExamplePresets,
  removePhase10Phase,
  removePhase10Requirement,
  resizePhase10Requirement,
  type Phase10PhaseDefinition,
  type Phase10TableConfig,
} from '@repo/game-phase-10';

import {
  phase10PhaseName,
  phase10RequirementName,
  phase10RequirementsSummary,
  type Phase10GameText,
} from './phase-10-game-text';

export type Phase10ConfiguratorLabels = {
  addPhaseAction: string;
  addRequirementActions: Record<'color' | 'run' | 'set', string>;
  decreaseSetSizeAction: string;
  increaseSetSizeAction: string;
  movePhaseEarlierAction: string;
  movePhaseLaterAction: string;
  phaseConfiguratorDescription: string;
  phaseConfiguratorTitle: string;
  presetNames: Record<Phase10TableConfig['presetId'], string>;
  presetsTitle: string;
  removePhaseAction: string;
  removeRequirementAction: string;
  startConfiguredRoundAction: string;
};

const PANEL_CLASS_NAME =
  'rounded-[1.5rem] border border-white/14 bg-black/18 p-4';
const PANEL_TITLE_CLASS_NAME = 'text-base font-semibold text-white';

function TableButton({
  className,
  highlighted = false,
  ...props
}: ComponentProps<typeof Button> & { highlighted?: boolean }) {
  return (
    <Button
      {...props}
      className={cn(
        'min-h-11 border-white/16',
        highlighted
          ? 'bg-white text-slate-950 hover:bg-white/90'
          : 'bg-transparent text-white hover:border-white/26 hover:bg-white/10',
        className,
      )}
      size="sm"
      variant="outline"
    />
  );
}

/** Lets players choose who sits at the table and which phases they play. */
export function Phase10Configurator({
  config,
  gameText,
  labels,
  onChange,
  onStart,
}: {
  config: Phase10TableConfig;
  gameText: Phase10GameText;
  labels: Phase10ConfiguratorLabels;
  onChange: (config: Phase10TableConfig) => void;
  onStart: () => void;
}) {
  function updatePhases(
    update: (
      phases: readonly Phase10PhaseDefinition[],
    ) => Phase10PhaseDefinition[],
  ) {
    onChange({ ...config, phases: update(config.phases) });
  }

  return (
    <div className="space-y-4 rounded-[2rem] border border-slate-800 bg-slate-950 p-4 sm:p-6">
      <div className={PANEL_CLASS_NAME}>
        <h3 className={PANEL_TITLE_CLASS_NAME}>{labels.presetsTitle}</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {phase10ExamplePresets.map((preset) => (
            <TableButton
              key={preset.id}
              aria-pressed={preset.id === config.presetId}
              highlighted={preset.id === config.presetId}
              onClick={() => onChange({ ...config, presetId: preset.id })}
            >
              {labels.presetNames[preset.id]}
            </TableButton>
          ))}
        </div>
      </div>

      <div className={PANEL_CLASS_NAME}>
        <h3 className={PANEL_TITLE_CLASS_NAME}>
          {labels.phaseConfiguratorTitle}
        </h3>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-white/70">
          {labels.phaseConfiguratorDescription}
        </p>

        <div className="mt-4 space-y-3">
          {config.phases.map((phase, index) => {
            const requirements = phase.requirements ?? [];

            return (
              <div
                key={phase.id}
                className="rounded-[1.25rem] border border-white/12 bg-black/18 p-3 sm:p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {phase10PhaseName(index + 1, requirements, gameText)}
                    </p>
                    <p className="text-sm text-white/60">
                      {phase10RequirementsSummary(requirements, gameText)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <TableButton
                      disabled={index === 0}
                      onClick={() =>
                        updatePhases((phases) =>
                          movePhase10Phase(phases, index, index - 1),
                        )
                      }
                    >
                      {labels.movePhaseEarlierAction}
                    </TableButton>
                    <TableButton
                      disabled={index === config.phases.length - 1}
                      onClick={() =>
                        updatePhases((phases) =>
                          movePhase10Phase(phases, index, index + 1),
                        )
                      }
                    >
                      {labels.movePhaseLaterAction}
                    </TableButton>
                    <TableButton
                      disabled={config.phases.length === 1}
                      onClick={() =>
                        updatePhases((phases) =>
                          removePhase10Phase(phases, index),
                        )
                      }
                    >
                      {labels.removePhaseAction}
                    </TableButton>
                  </div>
                </div>

                <div className="mt-4 space-y-3">
                  {requirements.map((requirement, requirementIndex) => (
                    <div
                      key={`${phase.id}-${requirementIndex}-${requirement.type}`}
                      className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/12 px-3 py-2"
                    >
                      <span className="mr-1 text-sm font-medium text-white">
                        {phase10RequirementName(requirement, gameText)}
                      </span>
                      <TableButton
                        disabled={!canResizePhase10Requirement(requirement, -1)}
                        onClick={() =>
                          updatePhases((phases) =>
                            resizePhase10Requirement(
                              phases,
                              index,
                              requirementIndex,
                              -1,
                            ),
                          )
                        }
                      >
                        {labels.decreaseSetSizeAction}
                      </TableButton>
                      <span className="min-w-6 text-center text-sm font-semibold text-white">
                        {requirement.size}
                      </span>
                      <TableButton
                        disabled={!canResizePhase10Requirement(requirement, 1)}
                        onClick={() =>
                          updatePhases((phases) =>
                            resizePhase10Requirement(
                              phases,
                              index,
                              requirementIndex,
                              1,
                            ),
                          )
                        }
                      >
                        {labels.increaseSetSizeAction}
                      </TableButton>
                      <TableButton
                        disabled={requirements.length === 1}
                        onClick={() =>
                          updatePhases((phases) =>
                            removePhase10Requirement(
                              phases,
                              index,
                              requirementIndex,
                            ),
                          )
                        }
                      >
                        {labels.removeRequirementAction}
                      </TableButton>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {(['set', 'color', 'run'] as const).map((type) => (
                    <TableButton
                      key={type}
                      onClick={() =>
                        updatePhases((phases) =>
                          addPhase10Requirement(phases, index, type),
                        )
                      }
                    >
                      {labels.addRequirementActions[type]}
                    </TableButton>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <TableButton
          className="mt-3"
          onClick={() => updatePhases(addPhase10Phase)}
        >
          {labels.addPhaseAction}
        </TableButton>
      </div>

      <TableButton highlighted onClick={onStart}>
        {labels.startConfiguredRoundAction}
      </TableButton>
    </div>
  );
}
