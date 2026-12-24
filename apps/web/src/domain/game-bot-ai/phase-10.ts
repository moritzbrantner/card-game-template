import type { MatchState, PlayerId } from '@repo/game-contracts';
import {
  choosePhase10Move,
  isHelpfulPhase10Card,
  type Phase10Card,
  type Phase10Move,
  type Phase10State,
} from '@repo/game-phase-10';
import type {
  LocalGameSessionBot,
  SessionParticipant,
} from '@repo/game-session';

import { chooseTopScoredMove } from './choose-move';
import {
  clampInteger,
  normalizeName,
  resolveEnabledProfile,
  trimText,
  type BotParticipantLike,
} from './profiles';

export type Phase10BotAiProfileId =
  | 'run-bot'
  | 'set-bot'
  | 'phase-bot'
  | 'fallback-bot';

export type Phase10BotAiProfile = {
  id: Phase10BotAiProfileId;
  displayName: string;
  description: string;
  enabled: boolean;
  phaseLayBias: number;
  hitBias: number;
  discardPickupBias: number;
  wildRetentionBias: number;
  highCardDiscardBias: number;
  notes: string;
};

const defaultPhase10Profiles: readonly Phase10BotAiProfile[] = [
  {
    id: 'run-bot',
    displayName: 'Run Bot',
    description:
      'Prioritizes drawing into a clean phase and keeping wilds for later.',
    enabled: true,
    phaseLayBias: 120,
    hitBias: 20,
    discardPickupBias: 85,
    wildRetentionBias: 125,
    highCardDiscardBias: 35,
    notes: '',
  },
  {
    id: 'set-bot',
    displayName: 'Set Bot',
    description:
      'Commits hard to matching sets and rarely throws away useful numbers.',
    enabled: true,
    phaseLayBias: 140,
    hitBias: 10,
    discardPickupBias: 110,
    wildRetentionBias: 150,
    highCardDiscardBias: 15,
    notes: '',
  },
  {
    id: 'phase-bot',
    displayName: 'Phase Bot',
    description:
      'Balanced finisher for bot-duel mode that values laying and hitting.',
    enabled: true,
    phaseLayBias: 135,
    hitBias: 80,
    discardPickupBias: 70,
    wildRetentionBias: 110,
    highCardDiscardBias: 55,
    notes: '',
  },
  {
    id: 'fallback-bot',
    displayName: 'Fallback Bot',
    description:
      'Shared Phase 10 ruleset for bot seats without a named profile.',
    enabled: true,
    phaseLayBias: 125,
    hitBias: 45,
    discardPickupBias: 75,
    wildRetentionBias: 110,
    highCardDiscardBias: 45,
    notes: '',
  },
] as const;

type Phase10BotAiProfileInput = Partial<
  Record<keyof Phase10BotAiProfile, unknown>
>;

function normalizePhase10Profile(
  input: Phase10BotAiProfileInput,
  fallback: Phase10BotAiProfile,
): Phase10BotAiProfile {
  return {
    id: fallback.id,
    displayName:
      trimText(input.displayName, fallback.displayName, 80) ||
      fallback.displayName,
    description: fallback.description,
    enabled:
      typeof input.enabled === 'boolean' ? input.enabled : fallback.enabled,
    phaseLayBias: clampInteger(
      input.phaseLayBias,
      fallback.phaseLayBias,
      -200,
      200,
    ),
    hitBias: clampInteger(input.hitBias, fallback.hitBias, -200, 200),
    discardPickupBias: clampInteger(
      input.discardPickupBias,
      fallback.discardPickupBias,
      -200,
      200,
    ),
    wildRetentionBias: clampInteger(
      input.wildRetentionBias,
      fallback.wildRetentionBias,
      -200,
      200,
    ),
    highCardDiscardBias: clampInteger(
      input.highCardDiscardBias,
      fallback.highCardDiscardBias,
      -200,
      200,
    ),
    notes: trimText(input.notes, fallback.notes, 280),
  };
}

export function getDefaultPhase10BotAiProfiles(): readonly Phase10BotAiProfile[] {
  return defaultPhase10Profiles.map((profile) => ({ ...profile }));
}

export function normalizePhase10BotAiProfiles(
  input: unknown,
): readonly Phase10BotAiProfile[] {
  const rawProfiles = Array.isArray(input) ? input : [];

  return defaultPhase10Profiles.map((fallback) => {
    const rawProfile = rawProfiles.find(
      (candidate): candidate is Phase10BotAiProfileInput =>
        typeof candidate === 'object' &&
        candidate !== null &&
        'id' in candidate &&
        candidate.id === fallback.id,
    );

    return normalizePhase10Profile(rawProfile ?? {}, fallback);
  });
}

export function resolvePhase10BotAiProfileForParticipant(
  participant: BotParticipantLike,
  profiles: readonly Phase10BotAiProfile[],
): Phase10BotAiProfile {
  const normalizedName = normalizeName(participant.displayName);
  const fallbackProfile =
    profiles.find((profile) => profile.id === 'fallback-bot') ??
    defaultPhase10Profiles[3]!;
  const matchedProfile = normalizedName.includes('run')
    ? profiles.find((profile) => profile.id === 'run-bot')
    : normalizedName.includes('set')
      ? profiles.find((profile) => profile.id === 'set-bot')
      : normalizedName.includes('phase')
        ? profiles.find((profile) => profile.id === 'phase-bot')
        : undefined;

  return resolveEnabledProfile(matchedProfile, fallbackProfile);
}

function getPhase10HandCard(
  state: MatchState<Phase10State>,
  playerId: PlayerId,
  cardId: string,
) {
  return (
    state.state.hands[playerId]?.find((card) => card.id === cardId) ?? null
  );
}

function scorePhase10DiscardMove(input: {
  card: Phase10Card | null;
  move: Extract<Phase10Move, { kind: 'discard-card' }>;
  playerId: PlayerId;
  profile: Phase10BotAiProfile;
  state: MatchState<Phase10State>;
}) {
  const { card, move, playerId, profile, state } = input;

  if (!card) {
    return 0;
  }

  let score = 0;

  if (card.kind === 'number') {
    score += (card.value ?? 0) * (profile.highCardDiscardBias / 10);
  }

  if (card.kind === 'wild') {
    score -= profile.wildRetentionBias;
  }

  if (card.kind === 'skip') {
    score -= profile.wildRetentionBias / 2;
  }

  if (isHelpfulPhase10Card(card, state, playerId)) {
    score -= Math.max(20, Math.abs(profile.highCardDiscardBias) / 2);
  }

  if (card.kind === 'skip' && move.payload.targetPlayerId) {
    score += profile.hitBias / 3;
  }

  return score;
}

function scorePhase10Move(
  move: Phase10Move,
  state: MatchState<Phase10State>,
  playerId: PlayerId,
  profile: Phase10BotAiProfile,
) {
  if (move.kind === 'lay-phase') {
    return 320 + profile.phaseLayBias;
  }

  if (move.kind === 'hit-phase') {
    return 220 + profile.hitBias;
  }

  if (move.kind === 'draw-card') {
    if (move.payload.source === 'discard') {
      const discardTop =
        state.state.discardPile[state.state.discardPile.length - 1] ?? null;

      return isHelpfulPhase10Card(discardTop, state, playerId)
        ? 110 + profile.discardPickupBias
        : profile.discardPickupBias - 50;
    }

    return 60 - Math.max(0, profile.discardPickupBias / 3);
  }

  return (
    120 +
    scorePhase10DiscardMove({
      card: getPhase10HandCard(state, playerId, move.payload.cardId),
      move,
      playerId,
      profile,
      state,
    })
  );
}

export function choosePhase10BotMove(input: {
  legalMoves: readonly Phase10Move[];
  playerId: PlayerId;
  profile: Phase10BotAiProfile;
  seed: number | string;
  state: MatchState<Phase10State>;
}): Phase10Move | null {
  const ownMoves = input.legalMoves.filter(
    (move) => move.playerId === input.playerId,
  );

  if (ownMoves.length === 0) {
    return null;
  }

  if (!input.profile.enabled) {
    return choosePhase10Move(input);
  }

  return (
    chooseTopScoredMove({
      moves: ownMoves,
      seed: `${input.seed}:${input.playerId}:${input.state.turn}`,
      score: (move) =>
        scorePhase10Move(move, input.state, input.playerId, input.profile),
    }) ?? choosePhase10Move(input)
  );
}

export function createPhase10BotsFromProfiles(
  participants: readonly SessionParticipant[],
  profiles: readonly Phase10BotAiProfile[],
  seed: number | string = 'phase-10-bot',
): Partial<Record<PlayerId, LocalGameSessionBot<Phase10State, Phase10Move>>> {
  return Object.fromEntries(
    participants
      .filter((participant) => participant.controller === 'bot')
      .map((participant) => {
        const bot: LocalGameSessionBot<Phase10State, Phase10Move> = {
          chooseMove({ legalMoves, playerId, state }) {
            const profile = resolvePhase10BotAiProfileForParticipant(
              participant,
              profiles,
            );

            return choosePhase10BotMove({
              legalMoves,
              playerId,
              profile,
              seed: `${seed}:${state.matchId}`,
              state,
            });
          },
        };

        return [participant.playerId, bot] as const;
      }),
  );
}
