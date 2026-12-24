import type { PokerBetMove, PokerMove, PokerState } from '@repo/game-poker';

import { chooseTopScoredMove } from './choose-move';
import {
  clampInteger,
  normalizeName,
  resolveEnabledProfile,
  trimText,
  type BotParticipantLike,
} from './profiles';

export type PokerBotAiProfileId = 'caller-bot' | 'check-bot' | 'fallback-bot';

export type PokerBotAiProfile = {
  id: PokerBotAiProfileId;
  displayName: string;
  description: string;
  enabled: boolean;
  betBias: number;
  callBias: number;
  foldBias: number;
  bigBetBias: number;
  stackPreservationBias: number;
  notes: string;
};

const defaultPokerProfiles: readonly PokerBotAiProfile[] = [
  {
    id: 'caller-bot',
    displayName: 'Caller Bot',
    description:
      'Leans toward staying in hands, then takes modest betting lines.',
    enabled: true,
    betBias: 10,
    callBias: 80,
    foldBias: -25,
    bigBetBias: -10,
    stackPreservationBias: 20,
    notes: '',
  },
  {
    id: 'check-bot',
    displayName: 'Check Bot',
    description:
      'Pot-control profile that checks often and protects short stacks.',
    enabled: true,
    betBias: -40,
    callBias: 10,
    foldBias: 70,
    bigBetBias: -45,
    stackPreservationBias: 95,
    notes: '',
  },
  {
    id: 'fallback-bot',
    displayName: 'Fallback Bot',
    description: 'Shared poker ruleset for bot seats without a named profile.',
    enabled: true,
    betBias: 0,
    callBias: 35,
    foldBias: 10,
    bigBetBias: 0,
    stackPreservationBias: 50,
    notes: '',
  },
] as const;

type PokerBotAiProfileInput = Partial<Record<keyof PokerBotAiProfile, unknown>>;

function normalizePokerProfile(
  input: PokerBotAiProfileInput,
  fallback: PokerBotAiProfile,
): PokerBotAiProfile {
  return {
    id: fallback.id,
    displayName:
      trimText(input.displayName, fallback.displayName, 80) ||
      fallback.displayName,
    description: fallback.description,
    enabled:
      typeof input.enabled === 'boolean' ? input.enabled : fallback.enabled,
    betBias: clampInteger(input.betBias, fallback.betBias, -200, 200),
    callBias: clampInteger(input.callBias, fallback.callBias, -200, 200),
    foldBias: clampInteger(input.foldBias, fallback.foldBias, -200, 200),
    bigBetBias: clampInteger(input.bigBetBias, fallback.bigBetBias, -200, 200),
    stackPreservationBias: clampInteger(
      input.stackPreservationBias,
      fallback.stackPreservationBias,
      -200,
      200,
    ),
    notes: trimText(input.notes, fallback.notes, 280),
  };
}

export function getDefaultPokerBotAiProfiles(): readonly PokerBotAiProfile[] {
  return defaultPokerProfiles.map((profile) => ({ ...profile }));
}

export function normalizePokerBotAiProfiles(
  input: unknown,
): readonly PokerBotAiProfile[] {
  const rawProfiles = Array.isArray(input) ? input : [];

  return defaultPokerProfiles.map((fallback) => {
    const rawProfile = rawProfiles.find(
      (candidate): candidate is PokerBotAiProfileInput =>
        typeof candidate === 'object' &&
        candidate !== null &&
        'id' in candidate &&
        candidate.id === fallback.id,
    );

    return normalizePokerProfile(rawProfile ?? {}, fallback);
  });
}

export function resolvePokerBotAiProfileForParticipant(
  participant: BotParticipantLike,
  profiles: readonly PokerBotAiProfile[],
): PokerBotAiProfile {
  const normalizedName = normalizeName(participant.displayName);
  const fallbackProfile =
    profiles.find((profile) => profile.id === 'fallback-bot') ??
    defaultPokerProfiles[2]!;
  const matchedProfile = normalizedName.includes('caller')
    ? profiles.find((profile) => profile.id === 'caller-bot')
    : normalizedName.includes('check')
      ? profiles.find((profile) => profile.id === 'check-bot')
      : undefined;

  return resolveEnabledProfile(matchedProfile, fallbackProfile);
}

const POKER_RANK_VALUE: Record<string, number> = {
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  '10': 10,
  J: 11,
  Q: 12,
  K: 13,
  A: 14,
};

function estimatePokerPosture(state: PokerState, playerId: string) {
  const hand = state.hands[playerId] ?? [];
  const [first, second] = hand;

  if (!first || !second) {
    return 0;
  }

  let posture = 0;
  const firstValue = POKER_RANK_VALUE[first.rank] ?? 0;
  const secondValue = POKER_RANK_VALUE[second.rank] ?? 0;

  if (first.rank === second.rank) {
    posture += 35;
  }

  if (first.suit === second.suit) {
    posture += 10;
  }

  posture += Math.max(0, firstValue - 9) * 4;
  posture += Math.max(0, secondValue - 9) * 4;

  if (Math.abs(firstValue - secondValue) <= 1) {
    posture += 6;
  }

  posture += state.communityCards.reduce((total, card) => {
    if (card.rank === first.rank || card.rank === second.rank) {
      return total + 12;
    }

    if (card.suit === first.suit || card.suit === second.suit) {
      return total + 2;
    }

    return total;
  }, 0);

  return Math.min(100, posture);
}

function scorePokerMove(
  move: PokerMove,
  state: PokerState,
  playerId: string,
  profile: PokerBotAiProfile,
) {
  const stack = state.stacks[playerId] ?? 0;
  const committed = state.betsThisRound[playerId] ?? 0;
  const toCall = Math.max(0, state.currentBet - committed);
  const maxBet = Math.max(
    1,
    ...state.rules.betSizes,
    ...state.rules.betSizes.map((size) => size + state.currentBet),
  );
  const posture = estimatePokerPosture(state, playerId);

  if (move.kind === 'check') {
    return (
      30 +
      posture * 0.35 +
      Math.max(0, profile.callBias) * 0.15 +
      Math.max(0, profile.stackPreservationBias) * 0.25
    );
  }

  if (move.kind === 'call') {
    const callRisk = toCall / Math.max(1, stack + toCall);

    return (
      15 +
      profile.callBias +
      posture * 0.6 -
      callRisk * profile.stackPreservationBias
    );
  }

  if (move.kind === 'fold') {
    const foldRisk = toCall / Math.max(1, stack + toCall);

    return (
      (toCall > 0 ? 20 : -100) +
      profile.foldBias +
      foldRisk * (60 + profile.stackPreservationBias) -
      posture * 0.5
    );
  }

  const betMove = move as PokerBetMove;
  const normalizedBet = betMove.payload.amount / maxBet;
  const futureRisk = betMove.payload.amount / Math.max(1, stack);

  return (
    25 +
    profile.betBias +
    normalizedBet * profile.bigBetBias +
    posture * 0.8 -
    futureRisk * profile.stackPreservationBias
  );
}

export function choosePokerBotMove(input: {
  legalMoves: readonly PokerMove[];
  playerId: string;
  profile: PokerBotAiProfile;
  seed: number | string;
  state: PokerState;
}): PokerMove | null {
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
    seed: `${input.seed}:${input.playerId}:${input.state.phase}:${input.state.pot}`,
    score: (move) =>
      scorePokerMove(move, input.state, input.playerId, input.profile),
  });
}
