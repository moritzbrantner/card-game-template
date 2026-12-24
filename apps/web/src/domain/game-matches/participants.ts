import type { PlayerIdentityRef } from '@repo/game-contracts';
import type { SessionParticipant } from '@repo/game-session';

import type { GameRoomParticipantRecord } from '@/src/domain/game-rooms/contracts';

import type {
  GameMatchParticipantRecord,
  MatchOwnerIdentity,
} from './contracts';

function matchesIdentity(
  identity: MatchOwnerIdentity,
  participant: GameMatchParticipantRecord,
) {
  if (participant.identity.kind === 'bot') {
    return false;
  }

  return identity.kind === 'account'
    ? participant.identity.kind === 'account' &&
        participant.identity.accountId === identity.accountId
    : participant.identity.kind === 'guest' &&
        participant.identity.guestId === identity.guestId;
}

export function getViewerPlayerId(
  participants: readonly GameMatchParticipantRecord[],
  identity: MatchOwnerIdentity,
) {
  return (
    participants.find((participant) => matchesIdentity(identity, participant))
      ?.playerId ?? null
  );
}

export function toSessionParticipants(
  participants: readonly GameMatchParticipantRecord[],
): SessionParticipant[] {
  return participants.map((participant) => ({
    playerId: participant.playerId,
    displayName: participant.displayName,
    seat: participant.seat,
    controller: participant.isBot ? 'bot' : 'human',
    ...(participant.identity.kind === 'account'
      ? { accountId: participant.identity.accountId }
      : {}),
    ...(participant.identity.kind === 'guest' ? { isGuest: true } : {}),
  }));
}

function buildParticipantDisplayName(input: {
  requestedDisplayName: string | null | undefined;
  fallbackDisplayName: string | null;
}) {
  const requested = input.requestedDisplayName?.trim();
  if (requested) {
    return requested;
  }

  const fallback = input.fallbackDisplayName?.trim();
  if (fallback) {
    return fallback;
  }

  throw new Error('A player display name is required.');
}

/** Seats the owner first; bots take every other seat of the preset. */
export function buildPresetMatchParticipants(input: {
  identity: MatchOwnerIdentity;
  fallbackDisplayName: string | null;
  requestedDisplayName: string | null | undefined;
  seats: readonly SessionParticipant[];
}): readonly GameMatchParticipantRecord[] {
  const ownerDisplayName = buildParticipantDisplayName(input);

  return input.seats.map((seat, index) => {
    if (index === 0) {
      return {
        playerId: seat.playerId,
        seat: seat.seat,
        displayName: ownerDisplayName,
        identity: input.identity,
        isBot: false,
      };
    }

    return {
      playerId: seat.playerId,
      seat: seat.seat,
      displayName:
        seat.controller === 'bot'
          ? seat.displayName
          : `${seat.displayName} Bot`,
      identity: { kind: 'bot' } satisfies PlayerIdentityRef,
      isBot: true,
    };
  });
}

export function buildRoomMatchParticipants(input: {
  seats: readonly Pick<
    GameRoomParticipantRecord,
    'seat' | 'playerId' | 'displayName' | 'identity'
  >[];
  maxPlayers: number;
  botCount: number;
}): readonly GameMatchParticipantRecord[] {
  const sortedSeats = [...input.seats].sort(
    (left, right) => left.seat - right.seat,
  );
  const occupiedSeats = new Set(sortedSeats.map((seat) => seat.seat));
  const botSeats = Array.from(
    { length: input.maxPlayers },
    (_, index) => index + 1,
  )
    .filter((seat) => !occupiedSeats.has(seat))
    .slice(0, input.botCount);

  return [
    ...sortedSeats.map((seat) => ({
      playerId: seat.playerId,
      seat: seat.seat,
      displayName: seat.displayName,
      identity: seat.identity,
      isBot: false,
    })),
    ...botSeats.map((seat, index) => ({
      playerId: `bot-room-seat-${seat}`,
      seat,
      displayName: `Bot ${index + 1}`,
      identity: { kind: 'bot' } satisfies PlayerIdentityRef,
      isBot: true,
    })),
  ].sort((left, right) => left.seat - right.seat);
}
