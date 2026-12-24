import type { MatchState, PlayerId, PlayerProfile } from '@repo/game-contracts';

import { compareScores, evaluateTexasHoldemHand } from './hand-evaluation.ts';
import type {
  PokerCard,
  PokerHandEvaluation,
  PokerPhase,
  PokerState,
} from './types.ts';

function _nextPlayerId(
  players: readonly PlayerProfile[],
  currentPlayerId: PlayerId,
): PlayerId {
  const activePlayers = players.filter(
    (player) => player.playerId !== currentPlayerId,
  );
  const currentIndex = players.findIndex(
    (player) => player.playerId === currentPlayerId,
  );

  for (let offset = 1; offset <= players.length; offset += 1) {
    const candidate =
      players[(currentIndex + offset + players.length) % players.length]!;

    if (
      activePlayers.some((player) => player.playerId === candidate.playerId)
    ) {
      return candidate.playerId;
    }
  }

  return currentPlayerId;
}

function nextEligiblePlayerId(
  players: readonly PlayerProfile[],
  state: PokerState,
  currentPlayerId: PlayerId,
): PlayerId {
  const currentIndex = players.findIndex(
    (player) => player.playerId === currentPlayerId,
  );

  for (let offset = 1; offset <= players.length; offset += 1) {
    const candidate =
      players[(currentIndex + offset + players.length) % players.length]!;

    if (
      !state.foldedPlayerIds.includes(candidate.playerId) &&
      state.stacks[candidate.playerId] !== 0
    ) {
      return candidate.playerId;
    }
  }

  return currentPlayerId;
}

function activePlayerIds(
  players: readonly PlayerProfile[],
  state: PokerState,
): PlayerId[] {
  return players
    .map((player) => player.playerId)
    .filter((playerId) => !state.foldedPlayerIds.includes(playerId));
}

export function canAct(playerId: PlayerId, state: PokerState): boolean {
  return (
    !state.foldedPlayerIds.includes(playerId) &&
    (state.stacks[playerId] ?? 0) > 0
  );
}

function isBettingRoundComplete(
  players: readonly PlayerProfile[],
  state: PokerState,
): boolean {
  const actingPlayerIds = players
    .map((player) => player.playerId)
    .filter((playerId) => canAct(playerId, state));

  // An all-in bettor can no longer act, but the bet still has to be answered.
  if (
    actingPlayerIds.some(
      (playerId) => (state.betsThisRound[playerId] ?? 0) !== state.currentBet,
    )
  ) {
    return false;
  }

  return (
    actingPlayerIds.length <= 1 ||
    actingPlayerIds.every((playerId) => state.actedPlayerIds.includes(playerId))
  );
}

function revealForPhase(deck: readonly PokerCard[], phase: PokerPhase) {
  if (phase === 'preflop') {
    return {
      communityCardsToAdd: deck.slice(0, 3),
      deck: deck.slice(3),
      phase: 'flop' as const,
    };
  }

  if (phase === 'flop') {
    return {
      communityCardsToAdd: deck.slice(0, 1),
      deck: deck.slice(1),
      phase: 'turn' as const,
    };
  }

  if (phase === 'turn') {
    return {
      communityCardsToAdd: deck.slice(0, 1),
      deck: deck.slice(1),
      phase: 'river' as const,
    };
  }

  return {
    communityCardsToAdd: [],
    deck,
    phase: 'complete' as const,
  };
}

function completeByShowdown(
  state: MatchState<PokerState>,
): MatchState<PokerState> {
  const showdown = Object.fromEntries(
    activePlayerIds(state.players, state.state).map((playerId) => [
      playerId,
      evaluateTexasHoldemHand([
        ...(state.state.hands[playerId] ?? []),
        ...state.state.communityCards,
      ]),
    ]),
  ) as Record<PlayerId, PokerHandEvaluation>;
  const bestScore =
    Object.values(showdown)
      .map((evaluation) => evaluation.score)
      .sort((left, right) => compareScores(right, left))[0] ?? [];
  const winnerIds = Object.entries(showdown)
    .filter(
      ([, evaluation]) => compareScores(evaluation.score, bestScore) === 0,
    )
    .map(([playerId]) => playerId);
  const winningShare = Math.floor(
    state.state.pot / Math.max(winnerIds.length, 1),
  );
  const stacks = { ...state.state.stacks };
  let remainder = state.state.pot - winningShare * winnerIds.length;

  for (const winnerId of winnerIds) {
    const oddChip = Math.min(remainder, 1);
    remainder -= oddChip;
    stacks[winnerId] = (stacks[winnerId] ?? 0) + winningShare + oddChip;
  }

  return {
    ...state,
    activePlayerId: winnerIds[0] ?? state.activePlayerId,
    state: {
      ...state.state,
      betsThisRound: {},
      currentBet: 0,
      lastEvent: `Showdown: ${winnerIds.join(', ')} won ${state.state.pot}`,
      phase: 'complete',
      showdown,
      stacks,
      winnerIds,
    },
  };
}

export function advanceRound(
  state: MatchState<PokerState>,
  lastActorId: PlayerId,
): MatchState<PokerState> {
  if (activePlayerIds(state.players, state.state).length === 1) {
    const winnerId = activePlayerIds(state.players, state.state)[0]!;
    return {
      ...state,
      activePlayerId: winnerId,
      state: {
        ...state.state,
        lastEvent: `${winnerId} won ${state.state.pot} after everyone else folded`,
        phase: 'complete',
        stacks: {
          ...state.state.stacks,
          [winnerId]: (state.state.stacks[winnerId] ?? 0) + state.state.pot,
        },
        winnerIds: [winnerId],
      },
    };
  }

  if (!isBettingRoundComplete(state.players, state.state)) {
    return {
      ...state,
      activePlayerId: nextEligiblePlayerId(
        state.players,
        state.state,
        lastActorId,
      ),
    };
  }

  if (state.state.phase === 'river') {
    return completeByShowdown(state);
  }

  const revealed = revealForPhase(state.state.deck, state.state.phase);
  const nextRound: MatchState<PokerState> = {
    ...state,
    activePlayerId: nextEligiblePlayerId(
      state.players,
      state.state,
      state.players[state.players.length - 1]?.playerId ?? lastActorId,
    ),
    state: {
      ...state.state,
      actedPlayerIds: [],
      betsThisRound: {},
      communityCards: [
        ...state.state.communityCards,
        ...revealed.communityCardsToAdd,
      ],
      currentBet: 0,
      deck: revealed.deck,
      lastEvent: `Dealt the ${revealed.phase}`,
      phase: revealed.phase,
    },
  };

  // With at most one player left to bet, deal the remaining streets at once.
  return isBettingRoundComplete(nextRound.players, nextRound.state)
    ? advanceRound(nextRound, lastActorId)
    : nextRound;
}
