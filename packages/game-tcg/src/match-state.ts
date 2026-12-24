import type { PlayerId, PlayerProfile } from '@repo/game-contracts';

import type { TcgCard, TcgState, TcgUnit } from './types.ts';

export function cloneZones<TValue>(
  zones: Record<PlayerId, readonly TValue[]>,
): Record<PlayerId, readonly TValue[]> {
  return Object.fromEntries(
    Object.entries(zones).map(([playerId, items]) => [playerId, [...items]]),
  );
}

export function cloneBattlefield(
  zones: Record<PlayerId, readonly TcgUnit[]>,
): Record<PlayerId, readonly TcgUnit[]> {
  return Object.fromEntries(
    Object.entries(zones).map(([playerId, units]) => [
      playerId,
      units.map((unit) => ({
        ...unit,
        card: { ...unit.card },
      })),
    ]),
  );
}

export function opponentOf(
  players: readonly PlayerProfile[],
  playerId: PlayerId,
): PlayerId {
  const opponent = players.find((player) => player.playerId !== playerId);

  if (!opponent) {
    throw new Error(`No TCG opponent found for ${playerId}`);
  }

  return opponent.playerId;
}

export function drawOne(state: TcgState, playerId: PlayerId): TcgState {
  const deck = state.decks[playerId] ?? [];
  const nextCard = deck[0];

  if (!nextCard) {
    return {
      ...state,
      life: {
        ...state.life,
        [playerId]: (state.life[playerId] ?? 0) - 1,
      },
      lastEvent: `${playerId} took 1 fatigue damage`,
    };
  }

  return {
    ...state,
    decks: {
      ...state.decks,
      [playerId]: deck.slice(1),
    },
    hands: {
      ...state.hands,
      [playerId]: [...(state.hands[playerId] ?? []), nextCard],
    },
  };
}

export function removeCardFromHand(
  state: TcgState,
  playerId: PlayerId,
  cardId: string,
) {
  const hand = state.hands[playerId] ?? [];
  const card = hand.find((candidate) => candidate.id === cardId) ?? null;
  let removed = false;

  return {
    card,
    hands: {
      ...state.hands,
      [playerId]: hand.filter((candidate) => {
        if (!removed && candidate.id === cardId) {
          removed = true;
          return false;
        }

        return true;
      }),
    },
  };
}

export function removeDeadUnits(state: TcgState): TcgState {
  const battlefield = cloneZones(state.battlefield);
  const graveyards = cloneZones(state.graveyards);

  for (const [playerId, units] of Object.entries(battlefield)) {
    const survivors: TcgUnit[] = [];

    for (const unit of units) {
      if (unit.damage >= (unit.card.health ?? 0)) {
        graveyards[playerId] = [...(graveyards[playerId] ?? []), unit.card];
      } else {
        survivors.push(unit);
      }
    }

    battlefield[playerId] = survivors;
  }

  return {
    ...state,
    battlefield,
    exhaustedUnitIds: state.exhaustedUnitIds.filter((unitId) =>
      Object.values(battlefield).some((units) =>
        units.some((unit) => unit.id === unitId),
      ),
    ),
    graveyards,
  };
}

export function winnerPlayerId(
  players: readonly PlayerProfile[],
  state: TcgState,
): PlayerId | null {
  const defeated = players.find(
    (player) => (state.life[player.playerId] ?? 0) <= 0,
  );

  return defeated ? opponentOf(players, defeated.playerId) : null;
}

export function createUnit(
  card: TcgCard,
  ownerPlayerId: PlayerId,
  turn: number,
): TcgUnit {
  return {
    card,
    damage: 0,
    id: `${ownerPlayerId}:${card.id}:${turn}`,
    ownerPlayerId,
  };
}

export function resolveTargetUnit(
  state: TcgState,
  targetUnitId: string,
): TcgUnit | null {
  return (
    Object.values(state.battlefield)
      .flat()
      .find((unit) => unit.id === targetUnitId) ?? null
  );
}
