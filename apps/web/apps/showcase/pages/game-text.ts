import type { AppLocale } from '@moritzbrantner/app-pack';
import { PHASE_10_COLORS } from '@repo/game-phase-10';
import { UNO_CARD_KINDS, UNO_COLORS } from '@repo/game-uno';

import type { GameTableLabels } from '@/apps/showcase/components/game-session';
import {
  PHASE_10_ACTION_TEXT_KEYS,
  PHASE_10_EVENT_TEXT_KEYS,
  PHASE_10_GROUP_TEXT_KEYS,
  PHASE_10_REQUIREMENT_TEXT_KEYS,
  type Phase10GameText,
} from '@/apps/showcase/components/phase-10-game-text';
import {
  UNO_ACTION_TEXT_KEYS,
  UNO_EVENT_TEXT_KEYS,
  type UnoGameText,
} from '@/apps/showcase/components/uno-game-text';
import { createTranslator } from '@/src/i18n/messages';

type Translate = ReturnType<typeof createTranslator>;

/** Message keys are camelCase; the rules packages name kinds in kebab-case. */
function messageKey(name: string) {
  return name.replace(/-(\w)/g, (_match, letter: string) =>
    letter.toUpperCase(),
  );
}

/**
 * The message `<group>.<name>` for every name, or `<name>` without a group. A
 * name without a message throws, so a kind the rules packages add cannot
 * stay untranslated unnoticed.
 */
function messagesFor<const TName extends string>(
  t: Translate,
  group: string | null,
  names: readonly TName[],
) {
  return Object.fromEntries(
    names.map((name) => [
      name,
      t(group ? `${group}.${messageKey(name)}` : messageKey(name)),
    ]),
  ) as Record<TName, string>;
}

const UNO_ACTION_CARD_KINDS = UNO_CARD_KINDS.filter(
  (kind) => kind !== 'number',
);
const UNO_COLORED_ACTION_KINDS = UNO_ACTION_CARD_KINDS.filter(
  (kind) => kind !== 'wild' && kind !== 'wild-draw-four',
);

export function createGameTableLabels(locale: AppLocale): GameTableLabels {
  return messagesFor(createTranslator(locale, 'GameTable'), null, [
    'actorBadge',
    'cardActionsLabel',
    'cardSelected',
    'discardDropHint',
    'discardDropLabel',
    'discardDropTitle',
    'turnBadge',
    'viewerBadge',
  ]);
}

export function createUnoGameText(locale: AppLocale): UnoGameText {
  const t = createTranslator(locale, 'UnoPage');

  return {
    actions: messagesFor(t, 'actions', UNO_ACTION_TEXT_KEYS),
    cardFace: messagesFor(t, 'cardFace', UNO_ACTION_CARD_KINDS),
    cardNames: messagesFor(t, 'cardNames', ['colored', 'wild', 'wildDrawFour']),
    colors: messagesFor(t, 'colors', UNO_COLORS),
    events: messagesFor(t, 'events', UNO_EVENT_TEXT_KEYS),
    symbols: messagesFor(t, 'symbols', UNO_COLORED_ACTION_KINDS),
  };
}

export function createPhase10GameText(locale: AppLocale): Phase10GameText {
  const t = createTranslator(locale, 'Phase10Page');

  return {
    actions: messagesFor(t, 'actions', PHASE_10_ACTION_TEXT_KEYS),
    cardColors: messagesFor(t, 'cardColors', [
      ...PHASE_10_COLORS,
      'wild',
      'skip',
    ]),
    cardName: t('cardName'),
    events: messagesFor(t, 'events', PHASE_10_EVENT_TEXT_KEYS),
    groups: messagesFor(t, 'groups', PHASE_10_GROUP_TEXT_KEYS),
    phaseName: t('phaseName'),
    requirements: messagesFor(
      t,
      'requirements',
      PHASE_10_REQUIREMENT_TEXT_KEYS,
    ),
  };
}
