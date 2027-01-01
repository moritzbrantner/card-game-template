import {
  PHASE_10_REQUIREMENT_TYPES,
  type Phase10Card,
  type Phase10Event,
  type Phase10LaidGroup,
  type Phase10Move,
  type Phase10PhaseRequirement,
  type Phase10PlayerView,
} from '@repo/game-phase-10';

import { fillLabel } from './game-session/table-guidance';

export const PHASE_10_ACTION_TEXT_KEYS = [
  'drawPile',
  'drawDiscard',
  'layPhase',
  'hit',
  'discard',
  'discardSkip',
] as const;

export const PHASE_10_EVENT_TEXT_KEYS = [
  'drew',
  'tookDiscard',
  'laidPhase',
  'hit',
  'hitOwn',
  'discarded',
  'skipped',
  'roundStarted',
] as const;

export const PHASE_10_GROUP_TEXT_KEYS = [
  'set',
  'setWithWild',
  'setOfWilds',
  'color',
  'colorWithWild',
  'colorOfWilds',
  'run',
  'runWithWild',
  'runOfWilds',
] as const;

export const PHASE_10_REQUIREMENT_TEXT_KEYS = [
  'sets',
  'oneSet',
  ...PHASE_10_REQUIREMENT_TYPES,
] as const;

/**
 * Everything the Phase 10 page says about cards, phases, moves and what
 * happened, as message templates in the language of the page. The rules
 * package reports kinds, colours, values and requirements; its own English
 * labels stay in the stored match.
 */
export type Phase10GameText = {
  actions: Record<(typeof PHASE_10_ACTION_TEXT_KEYS)[number], string>;
  /** Colour names, and the names of the wild and the skip card. */
  cardColors: Record<Phase10Card['color'], string>;
  /** The name of a number card, from `{color}` and `{value}`. */
  cardName: string;
  events: Record<(typeof PHASE_10_EVENT_TEXT_KEYS)[number], string>;
  groups: Record<(typeof PHASE_10_GROUP_TEXT_KEYS)[number], string>;
  /** The name of a phase, from `{number}` and `{requirements}`. */
  phaseName: string;
  requirements: Record<(typeof PHASE_10_REQUIREMENT_TEXT_KEYS)[number], string>;
};

export function phase10CardName(
  card: Pick<Phase10Card, 'color' | 'kind' | 'value'>,
  text: Phase10GameText,
) {
  return card.kind === 'number'
    ? fillLabel(text.cardName, {
        color: text.cardColors[card.color],
        value: card.value ?? '?',
      })
    : text.cardColors[card.color];
}

export function phase10RequirementName(
  requirement: Phase10PhaseRequirement,
  text: Phase10GameText,
) {
  return fillLabel(text.requirements[requirement.type], {
    size: requirement.size,
  });
}

/** What a phase asks for, such as "2 sets of 3" or "set of 3 + street of 4". */
export function phase10RequirementsSummary(
  requirements: readonly Phase10PhaseRequirement[],
  text: Phase10GameText,
) {
  const [first] = requirements;

  if (
    first &&
    requirements.every(
      (requirement) =>
        requirement.type === 'set' && requirement.size === first.size,
    )
  ) {
    return fillLabel(
      requirements.length === 1
        ? text.requirements.oneSet
        : text.requirements.sets,
      { count: requirements.length, size: first.size },
    );
  }

  return requirements
    .map((requirement) => phase10RequirementName(requirement, text))
    .join(' + ');
}

export function phase10PhaseName(
  phaseNumber: number,
  requirements: readonly Phase10PhaseRequirement[],
  text: Phase10GameText,
) {
  return fillLabel(text.phaseName, {
    number: phaseNumber,
    requirements: phase10RequirementsSummary(requirements, text),
  });
}

/** The name of a group of cards on the table, such as "Set of 5s + wild". */
export function phase10GroupName(
  group: Phase10LaidGroup,
  text: Phase10GameText,
) {
  const count = group.cards.length;
  const wilds = group.cards.filter((card) => card.kind === 'wild').length;
  const withWild = wilds > 0;

  switch (group.type) {
    case 'set':
      return wilds === count || group.value == null
        ? text.groups.setOfWilds
        : fillLabel(withWild ? text.groups.setWithWild : text.groups.set, {
            value: group.value,
          });
    case 'color':
      return wilds === count || !group.color
        ? fillLabel(text.groups.colorOfWilds, { count })
        : fillLabel(withWild ? text.groups.colorWithWild : text.groups.color, {
            color: text.cardColors[group.color],
            count,
          });
    case 'run':
      return wilds === count || group.runStart == null || group.runEnd == null
        ? fillLabel(text.groups.runOfWilds, { count })
        : fillLabel(withWild ? text.groups.runWithWild : text.groups.run, {
            end: group.runEnd,
            start: group.runStart,
          });
  }
}

/** The button text for a move the viewer of `view` may make. */
export function describePhase10Action(
  move: Phase10Move,
  view: Phase10PlayerView,
  text: Phase10GameText,
) {
  const hand =
    view.players.find((player) => player.playerId === move.playerId)
      ?.visibleCards ?? [];

  function cardName(cardId: string) {
    const card = hand.find((candidate) => candidate.id === cardId);
    return card ? phase10CardName(card, text) : cardId;
  }

  function player(playerId: string) {
    return view.players.find((candidate) => candidate.playerId === playerId);
  }

  switch (move.kind) {
    case 'draw-card':
      return move.payload.source === 'discard' && view.discardTop
        ? fillLabel(text.actions.drawDiscard, {
            card: phase10CardName(view.discardTop, text),
          })
        : text.actions.drawPile;
    case 'lay-phase':
      return fillLabel(text.actions.layPhase, {
        number: view.phaseNumber,
        phase: phase10PhaseName(
          view.phaseNumber,
          view.phaseRequirements[view.phaseNumber - 1] ?? [],
          text,
        ),
      });
    case 'hit-phase': {
      const target = player(move.payload.targetPlayerId);
      const group = target?.laidGroups[move.payload.groupIndex];

      return fillLabel(text.actions.hit, {
        card: cardName(move.payload.cardId),
        group: group ? phase10GroupName(group, text) : '',
        target: target?.displayName ?? move.payload.targetPlayerId,
      });
    }
    case 'discard-card': {
      const target = move.payload.targetPlayerId
        ? player(move.payload.targetPlayerId)
        : undefined;

      return target
        ? fillLabel(text.actions.discardSkip, {
            card: cardName(move.payload.cardId),
            target: target.displayName,
          })
        : fillLabel(text.actions.discard, {
            card: cardName(move.payload.cardId),
          });
    }
  }
}

/**
 * One sentence for an event, or `null` for an event the table already shows
 * in another place.
 */
export function describePhase10Event(
  event: Phase10Event,
  text: Phase10GameText,
  table: {
    phaseRequirements: Phase10PlayerView['phaseRequirements'];
    playerName(playerId: string): string;
  },
): string | null {
  switch (event.type) {
    case 'card-drawn':
      return fillLabel(text.events.drew, {
        player: table.playerName(event.playerId),
      });
    case 'discard-taken':
      return fillLabel(text.events.tookDiscard, {
        card: phase10CardName(event.card, text),
        player: table.playerName(event.playerId),
      });
    case 'phase-laid':
      return fillLabel(text.events.laidPhase, {
        number: event.phaseNumber,
        phase: phase10PhaseName(
          event.phaseNumber,
          table.phaseRequirements[event.phaseNumber - 1] ?? [],
          text,
        ),
        player: table.playerName(event.playerId),
      });
    case 'phase-hit':
      return fillLabel(
        event.playerId === event.targetPlayerId
          ? text.events.hitOwn
          : text.events.hit,
        {
          card: phase10CardName(event.card, text),
          player: table.playerName(event.playerId),
          target: table.playerName(event.targetPlayerId),
        },
      );
    case 'card-discarded':
      return fillLabel(text.events.discarded, {
        card: phase10CardName(event.card, text),
        player: table.playerName(event.playerId),
      });
    case 'player-skipped':
      return fillLabel(text.events.skipped, {
        player: table.playerName(event.playerId),
        target: table.playerName(event.skippedPlayerId),
      });
    case 'round-started':
      return fillLabel(text.events.roundStarted, { round: event.round });
    case 'winner-declared':
      // The result box says who won.
      return null;
  }
}
