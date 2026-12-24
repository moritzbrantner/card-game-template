import { shuffleWithSeed } from '@repo/card-kit';
import type {
  MatchResult,
  MatchState,
  PlayerId,
  PlayerProfile,
} from '@repo/game-contracts';

import type { UnoCard, UnoState } from './types.ts';

export function cloneHands(
  hands: Record<PlayerId, readonly UnoCard[]>,
): Record<PlayerId, readonly UnoCard[]> {
  return Object.fromEntries(
    Object.entries(hands).map(([playerId, cards]) => [playerId, [...cards]]),
  ) as Record<PlayerId, readonly UnoCard[]>;
}

export function getTopDiscard(state: UnoState): UnoCard {
  return state.discardPile[state.discardPile.length - 1]!;
}

function getPlayerIndex(
  players: readonly PlayerProfile[],
  playerId: PlayerId,
): number {
  const index = players.findIndex((player) => player.playerId === playerId);

  if (index < 0) {
    throw new Error(`Unknown UNO player ${playerId}`);
  }

  return index;
}

export function nextPlayerId(
  players: readonly PlayerProfile[],
  currentPlayerId: PlayerId,
  direction: 1 | -1,
  steps = 1,
): PlayerId {
  const currentIndex = getPlayerIndex(players, currentPlayerId);
  const normalizedIndex =
    (currentIndex + direction * steps + players.length * 4) % players.length;
  return players[normalizedIndex]!.playerId;
}

export function playerIdsAfter(
  players: readonly PlayerProfile[],
  currentPlayerId: PlayerId,
): PlayerId[] {
  const currentIndex = getPlayerIndex(players, currentPlayerId);
  const orderedPlayerIds: PlayerId[] = [];

  for (let offset = 1; offset < players.length; offset += 1) {
    orderedPlayerIds.push(
      players[(currentIndex + offset) % players.length]!.playerId,
    );
  }

  return orderedPlayerIds;
}

function recycleDrawPile(
  drawPile: readonly UnoCard[],
  discardPile: readonly UnoCard[],
  seed: number | string,
) {
  if (drawPile.length > 0) {
    return {
      discardPile,
      drawPile,
    };
  }

  const topDiscard = discardPile[discardPile.length - 1];
  const recyclableCards = discardPile.slice(0, -1);

  if (!topDiscard || recyclableCards.length === 0) {
    return {
      discardPile,
      drawPile,
    };
  }

  const nextSeed = `${seed}:${topDiscard.id}:${recyclableCards.length}`;

  return {
    discardPile: [topDiscard],
    drawPile: shuffleWithSeed(recyclableCards, nextSeed),
  };
}

export function drawCards(
  state: UnoState,
  amount: number,
): {
  discardPile: readonly UnoCard[];
  drawPile: readonly UnoCard[];
  drawnCards: readonly UnoCard[];
} {
  let drawPile = [...state.drawPile];
  let discardPile = [...state.discardPile];
  const drawnCards: UnoCard[] = [];

  while (drawnCards.length < amount) {
    if (drawPile.length === 0) {
      const recycled = recycleDrawPile(
        drawPile,
        discardPile,
        `${state.seed}:${drawnCards.length}`,
      );
      drawPile = [...recycled.drawPile];
      discardPile = [...recycled.discardPile];
    }

    const nextCard = drawPile.shift();

    if (!nextCard) {
      break;
    }

    drawnCards.push(nextCard);
  }

  return {
    discardPile,
    drawPile,
    drawnCards,
  };
}

export function rotateHands(
  players: readonly PlayerProfile[],
  hands: Record<PlayerId, readonly UnoCard[]>,
  direction: 1 | -1,
): Record<PlayerId, readonly UnoCard[]> {
  const rotated = cloneHands(hands);
  const previousDirection = direction === 1 ? -1 : 1;

  for (const player of players) {
    const sourcePlayerId = nextPlayerId(
      players,
      player.playerId,
      previousDirection,
    );
    rotated[player.playerId] = [...(hands[sourcePlayerId] ?? [])];
  }

  return rotated;
}

export function createWinnerResult(
  state: MatchState<UnoState>,
): MatchResult | null {
  if (!state.state.winnerPlayerId) {
    return null;
  }

  return {
    matchId: state.matchId,
    gameId: state.gameId,
    winnerIds: [state.state.winnerPlayerId],
    rankings: [
      {
        playerId: state.state.winnerPlayerId,
        position: 1,
      },
    ],
    finishedAt: '2026-04-17T12:00:01.000Z',
    executionMode: state.executionMode,
  };
}
