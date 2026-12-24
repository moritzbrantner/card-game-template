import type { UnoCard, UnoMove, UnoState } from '@repo/game-uno';

import { chooseTopScoredMove } from './choose-move';
import {
  clampInteger,
  normalizeName,
  resolveEnabledProfile,
  trimText,
  type BotParticipantLike,
} from './profiles';

export type UnoBotAiProfileId =
  | 'house-bot'
  | 'table-bot'
  | 'player-two-bot'
  | 'fallback-bot';

export type UnoBotAiProfile = {
  id: UnoBotAiProfileId;
  displayName: string;
  description: string;
  enabled: boolean;
  aggression: number;
  actionCardBias: number;
  wildCardBias: number;
  drawBias: number;
  unoCallBias: number;
  notes: string;
};

const defaultUnoProfiles: readonly UnoBotAiProfile[] = [
  {
    id: 'house-bot',
    displayName: 'House Bot',
    description:
      'Default duel opponent that keeps the hand moving and usually saves wilds.',
    enabled: true,
    aggression: 50,
    actionCardBias: 55,
    wildCardBias: -110,
    drawBias: -20,
    unoCallBias: 95,
    notes: '',
  },
  {
    id: 'table-bot',
    displayName: 'Table Bot',
    description:
      'Pressure-oriented table opponent that spends action cards early.',
    enabled: true,
    aggression: 85,
    actionCardBias: 110,
    wildCardBias: -20,
    drawBias: -75,
    unoCallBias: 95,
    notes: '',
  },
  {
    id: 'player-two-bot',
    displayName: 'Player Two Bot',
    description:
      'Conservative solo-fill bot that waits longer before spending wild cards.',
    enabled: true,
    aggression: 30,
    actionCardBias: 5,
    wildCardBias: -160,
    drawBias: 25,
    unoCallBias: 85,
    notes: '',
  },
  {
    id: 'fallback-bot',
    displayName: 'Fallback Bot',
    description: 'Shared UNO ruleset for bot seats without a named profile.',
    enabled: true,
    aggression: 50,
    actionCardBias: 45,
    wildCardBias: -100,
    drawBias: 0,
    unoCallBias: 90,
    notes: '',
  },
] as const;

type UnoBotAiProfileInput = Partial<Record<keyof UnoBotAiProfile, unknown>>;

function normalizeUnoProfile(
  input: UnoBotAiProfileInput,
  fallback: UnoBotAiProfile,
): UnoBotAiProfile {
  return {
    id: fallback.id,
    displayName:
      trimText(input.displayName, fallback.displayName, 80) ||
      fallback.displayName,
    description: fallback.description,
    enabled:
      typeof input.enabled === 'boolean' ? input.enabled : fallback.enabled,
    aggression: clampInteger(input.aggression, fallback.aggression, 0, 100),
    actionCardBias: clampInteger(
      input.actionCardBias,
      fallback.actionCardBias,
      -200,
      200,
    ),
    wildCardBias: clampInteger(
      input.wildCardBias,
      fallback.wildCardBias,
      -200,
      200,
    ),
    drawBias: clampInteger(input.drawBias, fallback.drawBias, -200, 200),
    unoCallBias: clampInteger(input.unoCallBias, fallback.unoCallBias, 0, 100),
    notes: trimText(input.notes, fallback.notes, 280),
  };
}

export function getDefaultUnoBotAiProfiles(): readonly UnoBotAiProfile[] {
  return defaultUnoProfiles.map((profile) => ({ ...profile }));
}

export function normalizeUnoBotAiProfiles(
  input: unknown,
): readonly UnoBotAiProfile[] {
  const rawProfiles = Array.isArray(input) ? input : [];

  return defaultUnoProfiles.map((fallback) => {
    const rawProfile = rawProfiles.find(
      (candidate): candidate is UnoBotAiProfileInput =>
        typeof candidate === 'object' &&
        candidate !== null &&
        'id' in candidate &&
        candidate.id === fallback.id,
    );

    return normalizeUnoProfile(rawProfile ?? {}, fallback);
  });
}

export function resolveUnoBotAiProfileForParticipant(
  participant: BotParticipantLike,
  profiles: readonly UnoBotAiProfile[],
): UnoBotAiProfile {
  const normalizedName = normalizeName(participant.displayName);
  const fallbackProfile =
    profiles.find((profile) => profile.id === 'fallback-bot') ??
    defaultUnoProfiles[3]!;
  const matchedProfile = profiles.find((profile) =>
    normalizedName.includes(profile.id.replace('-bot', '')),
  );

  return resolveEnabledProfile(matchedProfile, fallbackProfile);
}

function findUnoCard(
  hand: readonly UnoCard[] | undefined,
  cardId: string,
): UnoCard | null {
  return hand?.find((card) => card.id === cardId) ?? null;
}

function scoreUnoMove(
  move: UnoMove,
  state: UnoState,
  playerId: string,
  profile: UnoBotAiProfile,
) {
  if (move.kind === 'draw-card') {
    return -40 + profile.drawBias;
  }

  if (move.kind === 'pass') {
    return -20 + profile.drawBias;
  }

  const hand = state.hands[playerId] ?? [];
  const card = findUnoCard(hand, move.payload.cardId);
  const remainingHandSize = Math.max(0, hand.length - 1);
  const isWild = card?.kind === 'wild' || card?.kind === 'wild-draw-four';
  const isActionCard =
    card?.kind === 'skip' ||
    card?.kind === 'reverse' ||
    card?.kind === 'draw-two' ||
    isWild;
  let score = 40 + profile.aggression;

  if (remainingHandSize === 0) {
    score += 900 + profile.aggression * 2;
  }

  if (remainingHandSize === 1) {
    score += move.payload.sayUno ? profile.unoCallBias * 4 : -400;
  }

  if (isActionCard) {
    score += profile.actionCardBias;
  }

  if (isWild) {
    score += profile.wildCardBias;
  }

  if (card?.kind === 'number' && typeof card.value === 'number') {
    score += Math.min(card.value, 9);
  }

  if (state.pendingDrawAmount > 0 && card?.kind === state.pendingDrawSource) {
    score += profile.actionCardBias / 2;
  }

  return score;
}

export function chooseUnoBotMove(input: {
  legalMoves: readonly UnoMove[];
  playerId: string;
  profile: UnoBotAiProfile;
  seed: number | string;
  state: UnoState;
}): UnoMove | null {
  const ownMoves = input.legalMoves.filter(
    (move) => move.playerId === input.playerId,
  );

  if (ownMoves.length === 0) {
    return null;
  }

  if (!input.profile.enabled) {
    return null;
  }

  return chooseTopScoredMove({
    moves: ownMoves,
    seed: `${input.seed}:${input.playerId}:${input.state.lastEvent}`,
    score: (move) =>
      scoreUnoMove(move, input.state, input.playerId, input.profile),
  });
}
