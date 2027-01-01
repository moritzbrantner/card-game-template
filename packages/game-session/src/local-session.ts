import type {
  GameMove,
  MatchExecutionMode,
  MatchResult,
  MatchState,
  PlayerId,
} from '@repo/game-contracts';
import type { GameAdapter } from '@repo/game-engine';
import { createGameEngine } from '@repo/game-engine';

import type { SessionParticipant } from './participants.ts';
import { sortPlayersBySeat } from './participants.ts';

export type LocalGameSessionSnapshot<
  TState,
  TMove extends GameMove,
  TView,
  TEvent = unknown,
> = {
  /**
   * What each accepted move did, oldest first: `eventLog[index]` led from
   * `history[index]` to `history[index + 1]`. Empty lists for adapters
   * without events.
   */
  eventLog: readonly (readonly TEvent[])[];
  history: readonly MatchState<TState>[];
  legalMoves: readonly TMove[];
  match: MatchState<TState>;
  matchResult: MatchResult | null;
  pendingHotseatPlayerId: PlayerId | null;
  participants: readonly SessionParticipant[];
  selectedActorPlayerId: PlayerId | null;
  view: TView;
  viewerPlayerId: PlayerId | null;
};

export type LocalGameSessionProjectViewInput<TState, TMove extends GameMove> = {
  legalMoves: readonly TMove[];
  matchResult: MatchResult | null;
  participants: readonly SessionParticipant[];
  pendingHotseatPlayerId: PlayerId | null;
  selectedActorPlayerId: PlayerId | null;
  state: MatchState<TState>;
  viewerPlayerId: PlayerId | null;
};

export type LocalGameSessionBot<TState, TMove extends GameMove> = {
  chooseMove(input: {
    legalMoves: readonly TMove[];
    participants: readonly SessionParticipant[];
    playerId: PlayerId;
    state: MatchState<TState>;
  }): TMove | null;
};

export type LocalGameSessionPersistence<
  TState,
  TMove extends GameMove,
  TView,
> = {
  save(
    snapshot: LocalGameSessionSnapshot<TState, TMove, TView>,
  ): Promise<void> | void;
};

export type CreateLocalGameSessionInput<
  TSetup,
  TState,
  TMove extends GameMove,
  TView,
  TEvent = never,
> = {
  adapter: GameAdapter<TSetup, TState, TMove, TEvent>;
  bots?: Partial<Record<PlayerId, LocalGameSessionBot<TState, TMove>>>;
  executionMode?: MatchExecutionMode;
  hotseat?: boolean;
  matchId: string;
  participants: readonly SessionParticipant[];
  persistence?: LocalGameSessionPersistence<TState, TMove, TView>;
  projectView(input: LocalGameSessionProjectViewInput<TState, TMove>): TView;
  setup: TSetup;
};

export type LocalGameSession<
  TState,
  TMove extends GameMove,
  TView,
  TEvent = unknown,
> = {
  confirmHotseat(): void;
  getSnapshot(): LocalGameSessionSnapshot<TState, TMove, TView, TEvent>;
  restart(): void;
  submitMove(move: TMove): void;
  subscribe(
    listener: (
      snapshot: LocalGameSessionSnapshot<TState, TMove, TView, TEvent>,
    ) => void,
  ): () => void;
};

export function createLocalGameSession<
  TSetup,
  TState,
  TMove extends GameMove,
  TView,
  TEvent = never,
>(
  input: CreateLocalGameSessionInput<TSetup, TState, TMove, TView, TEvent>,
): LocalGameSession<TState, TMove, TView, TEvent> {
  const engine = createGameEngine(input.adapter);
  const listeners = new Set<
    (snapshot: LocalGameSessionSnapshot<TState, TMove, TView, TEvent>) => void
  >();
  const orderedParticipants = sortPlayersBySeat(input.participants);
  const humanParticipants = orderedParticipants.filter(
    (participant) => participant.controller === 'human',
  );

  let currentState = engine.startMatch({
    matchId: input.matchId,
    players: orderedParticipants,
    setup: input.setup,
    executionMode: input.executionMode,
  });
  let history: MatchState<TState>[] = [structuredClone(currentState)];
  let eventLog: (readonly TEvent[])[] = [];
  let matchResult = engine.finalize(currentState);
  let viewerPlayerId: PlayerId | null = null;
  let pendingHotseatPlayerId: PlayerId | null = null;

  function getParticipant(playerId: PlayerId) {
    return (
      orderedParticipants.find(
        (participant) => participant.playerId === playerId,
      ) ?? null
    );
  }

  function getSnapshot(): LocalGameSessionSnapshot<
    TState,
    TMove,
    TView,
    TEvent
  > {
    const inspection = engine.inspect(currentState);
    const legalMoves = inspection.legalMoves;
    const selectedActorPlayerId = inspection.actorPlayerId;

    return {
      eventLog,
      history,
      legalMoves,
      match: currentState,
      matchResult,
      pendingHotseatPlayerId,
      participants: orderedParticipants,
      selectedActorPlayerId,
      view: input.projectView({
        legalMoves,
        matchResult,
        participants: orderedParticipants,
        pendingHotseatPlayerId,
        selectedActorPlayerId,
        state: currentState,
        viewerPlayerId,
      }),
      viewerPlayerId,
    };
  }

  function persistSnapshot() {
    void input.persistence?.save(getSnapshot());
  }

  function emit() {
    const snapshot = getSnapshot();

    for (const listener of listeners) {
      listener(snapshot);
    }

    persistSnapshot();
  }

  function alignViewer() {
    if (matchResult) {
      pendingHotseatPlayerId = null;
      const winnerPlayerId = matchResult.winnerIds[0];
      viewerPlayerId =
        currentState.players.find(
          (player) => player.playerId === winnerPlayerId,
        )?.playerId ?? viewerPlayerId;
      return;
    }

    const selectedActorPlayerId = engine.inspect(currentState).actorPlayerId;
    const activeParticipant = selectedActorPlayerId
      ? getParticipant(selectedActorPlayerId)
      : null;

    if (!activeParticipant || activeParticipant.controller === 'bot') {
      pendingHotseatPlayerId = null;
      viewerPlayerId = null;
      return;
    }

    if (
      input.hotseat &&
      humanParticipants.length > 1 &&
      viewerPlayerId &&
      viewerPlayerId !== activeParticipant.playerId
    ) {
      pendingHotseatPlayerId = activeParticipant.playerId;
      viewerPlayerId = null;
      return;
    }

    pendingHotseatPlayerId = null;
    viewerPlayerId = activeParticipant.playerId;
  }

  function pushTransition(transition: ReturnType<typeof engine.submitMove>) {
    currentState = transition.nextState;
    history = [...history, structuredClone(transition.nextState)];
    eventLog = [...eventLog, structuredClone(transition.events)];
    matchResult = transition.result;
    alignViewer();
  }

  function processBots() {
    if (pendingHotseatPlayerId) {
      return;
    }

    while (!matchResult) {
      const inspection = engine.inspect(currentState);
      const legalMoves = inspection.legalMoves;
      const selectedActorPlayerId = inspection.actorPlayerId;
      const activeParticipant = selectedActorPlayerId
        ? getParticipant(selectedActorPlayerId)
        : null;

      if (!activeParticipant || activeParticipant.controller !== 'bot') {
        break;
      }

      const bot = input.bots?.[activeParticipant.playerId];
      const chosenMove =
        bot?.chooseMove({
          legalMoves,
          participants: orderedParticipants,
          playerId: activeParticipant.playerId,
          state: currentState,
        }) ??
        legalMoves[0] ??
        null;

      if (!chosenMove) {
        break;
      }

      pushTransition(engine.submitMove(currentState, chosenMove));
    }
  }

  function resetState() {
    currentState = engine.startMatch({
      matchId: input.matchId,
      players: orderedParticipants,
      setup: input.setup,
      executionMode: input.executionMode,
    });
    history = [structuredClone(currentState)];
    eventLog = [];
    matchResult = engine.finalize(currentState);
    viewerPlayerId = null;
    pendingHotseatPlayerId = null;
    alignViewer();
    processBots();
    emit();
  }

  alignViewer();
  processBots();

  return {
    confirmHotseat() {
      if (!pendingHotseatPlayerId) {
        return;
      }

      viewerPlayerId = pendingHotseatPlayerId;
      pendingHotseatPlayerId = null;
      processBots();
      emit();
    },
    getSnapshot,
    restart() {
      resetState();
    },
    submitMove(move) {
      pushTransition(engine.submitMove(currentState, move));
      processBots();
      emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
