import type { PlayerId } from '@repo/game-contracts';
import type {
  LocalGameSessionProjectViewInput,
  SessionParticipant,
} from '@repo/game-session';

import type {
  UnoCard,
  UnoColor,
  UnoDirectPlayActionView,
  UnoMove,
  UnoPlayCardMove,
  UnoPlayerView,
  UnoState,
  UnoVisibleCardView,
} from './types.ts';

function describeMove(
  move: UnoMove,
  state: UnoState,
  players: readonly SessionParticipant[],
) {
  if (move.kind === 'draw-card') {
    return state.pendingDrawAmount > 0
      ? `Draw ${state.pendingDrawAmount} cards`
      : 'Draw a card';
  }

  if (move.kind === 'pass') {
    return 'Pass';
  }

  const card = (state.hands[move.playerId] ?? []).find(
    (candidate) => candidate.id === move.payload.cardId,
  );
  const targetPlayer = players.find(
    (player) => player.playerId === move.payload.targetPlayerId,
  );
  const fragments = [card?.label ?? move.payload.cardId];

  if (move.payload.chosenColor) {
    fragments.push(`as ${move.payload.chosenColor}`);
  }

  if (targetPlayer) {
    fragments.push(`target ${targetPlayer.displayName}`);
  }

  if (move.payload.sayUno) {
    fragments.push('call UNO');
  }

  return fragments.join(' • ');
}

function isUnoPlayCardMove(move: UnoMove): move is UnoPlayCardMove {
  return move.kind === 'play-card';
}

function getDirectPlayActionsForCard(
  actions: readonly UnoDirectPlayActionView[],
  cardId: string,
) {
  return actions.filter((action) => action.move.payload.cardId === cardId);
}

function promptsForColorChoice(actions: readonly UnoDirectPlayActionView[]) {
  return (
    new Set(
      actions
        .map((action) => action.chosenColor)
        .filter((color): color is UnoColor => color !== null),
    ).size > 1
  );
}

function chooseDefaultDirectPlayAction(input: {
  activeColor: UnoColor;
  actions: readonly UnoDirectPlayActionView[];
  cardId: string;
  targetHandCounts: ReadonlyMap<PlayerId, number>;
  visibleCards: readonly UnoCard[];
}) {
  if (input.actions.length === 0) {
    return null;
  }

  const remainingColorCounts = new Map<string, number>();

  for (const card of input.visibleCards) {
    if (card.id === input.cardId || card.color === 'wild') {
      continue;
    }

    remainingColorCounts.set(
      card.color,
      (remainingColorCounts.get(card.color) ?? 0) + 1,
    );
  }

  let bestAction: UnoDirectPlayActionView | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;

  for (const action of input.actions) {
    let score = 0;

    if (action.sayUno) {
      score += 1000;
    }

    if (action.chosenColor) {
      score += (remainingColorCounts.get(action.chosenColor) ?? 0) * 100;

      if (action.chosenColor === input.activeColor) {
        score += 1;
      }
    }

    if (action.targetPlayerId) {
      score -= input.targetHandCounts.get(action.targetPlayerId) ?? 99;
    }

    if (score > bestScore) {
      bestScore = score;
      bestAction = action;
    }
  }

  return bestAction;
}

export function projectUnoPlayerView(
  input: LocalGameSessionProjectViewInput<UnoState, UnoMove>,
): UnoPlayerView {
  const legalActions = input.viewerPlayerId
    ? input.legalMoves
        .filter((move) => move.playerId === input.viewerPlayerId)
        .map((move) => ({
          id: `${move.kind}:${JSON.stringify(move.payload)}`,
          label: describeMove(move, input.state.state, input.participants),
          move,
        }))
    : [];
  const directPlayActions = legalActions
    .filter(
      (
        action,
      ): action is (typeof legalActions)[number] & {
        move: UnoPlayCardMove;
      } => isUnoPlayCardMove(action.move),
    )
    .map((action): UnoDirectPlayActionView => ({
      chosenColor: action.move.payload.chosenColor ?? null,
      id: action.id,
      label: action.label,
      move: action.move,
      sayUno: action.move.payload.sayUno ?? false,
      targetPlayerId: action.move.payload.targetPlayerId ?? null,
    }));
  const targetHandCounts = new Map(
    input.participants.map(
      (participant) =>
        [
          participant.playerId,
          input.state.state.hands[participant.playerId]?.length ?? 0,
        ] as const,
    ),
  );
  const visibleCardsForViewer = input.viewerPlayerId
    ? [...(input.state.state.hands[input.viewerPlayerId] ?? [])]
    : [];

  function projectVisibleCards(
    participant: SessionParticipant,
  ): UnoVisibleCardView[] {
    if (participant.playerId !== input.viewerPlayerId) {
      return [];
    }

    return visibleCardsForViewer.map((card) => {
      const actions = getDirectPlayActionsForCard(directPlayActions, card.id);
      const defaultAction = chooseDefaultDirectPlayAction({
        activeColor: input.state.state.currentColor,
        actions,
        cardId: card.id,
        targetHandCounts,
        visibleCards: visibleCardsForViewer,
      });

      return {
        ...card,
        directPlay:
          actions.length > 0
            ? {
                actions,
                defaultActionId: defaultAction?.id ?? null,
                promptsForColorChoice: promptsForColorChoice(actions),
              }
            : null,
      };
    });
  }

  return {
    activeColor: input.state.state.currentColor,
    activePlayerId: input.state.activePlayerId,
    discardTop:
      input.state.state.discardPile[input.state.state.discardPile.length - 1] ??
      null,
    drawPileCount: input.state.state.drawPile.length,
    legalActions,
    matchResultBanner: input.matchResult
      ? `Winner: ${input.participants.find((player) => player.playerId === input.matchResult?.winnerIds[0])?.displayName ?? input.matchResult.winnerIds[0]}`
      : null,
    pendingDrawAmount: input.state.state.pendingDrawAmount,
    pendingHotseatPlayerId: input.pendingHotseatPlayerId,
    selectedActorPlayerId: input.selectedActorPlayerId,
    players: input.participants.map((participant) => ({
      controller: participant.controller,
      displayName: participant.displayName,
      handCount: input.state.state.hands[participant.playerId]?.length ?? 0,
      isActor: participant.playerId === input.selectedActorPlayerId,
      isActive: participant.playerId === input.state.activePlayerId,
      isViewer: participant.playerId === input.viewerPlayerId,
      playerId: participant.playerId,
      visibleCards: projectVisibleCards(participant),
    })),
    status: input.state.state.lastEvent,
    viewerPlayerId: input.viewerPlayerId,
  };
}
