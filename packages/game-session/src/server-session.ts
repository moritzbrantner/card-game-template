import type {
  GameMove,
  GameReplayMetadata,
  MatchExecutionMode,
  MatchReplay,
  MatchReplayAcceptedMove,
  MatchReplayAnalysis,
  MatchResult,
  MatchState,
  PlayerId,
  PlayerProfile,
} from '@repo/game-contracts';
import { createMatchReplay, summarizeMatchReplay } from '@repo/game-contracts';
import type { GameAdapter } from '@repo/game-engine';
import { createGameEngine, createReplayMetadata } from '@repo/game-engine';

import { cloneState, cloneValue } from './clone.ts';
import { sortPlayersBySeat } from './participants.ts';
import {
  canonicalizeAdapterMove,
  rebuildServerReplay,
  rebuildVerifiedReplay,
  withAcceptedFinishedAt,
} from './replay.ts';

export type ServerGameSessionSnapshot<TState, TMove extends GameMove> = {
  analysis: MatchReplayAnalysis;
  history: readonly MatchState<TState>[];
  legalMoves: readonly TMove[];
  match: MatchState<TState>;
  matchResult: MatchResult | null;
  participants: readonly PlayerProfile[];
  replay: MatchReplay<TState, TMove>;
  selectedActorPlayerId: PlayerId | null;
};

export type ServerGameSessionPersistence<TState, TMove extends GameMove> = {
  save(
    snapshot: ServerGameSessionSnapshot<TState, TMove>,
  ): Promise<void> | void;
};

export type CreateServerGameSessionInput<
  TSetup,
  TState,
  TMove extends GameMove,
  TEvent = never,
> = {
  adapter: GameAdapter<TSetup, TState, TMove, TEvent>;
  executionMode?: Extract<MatchExecutionMode, 'server-authoritative'>;
  matchId: string;
  now?: () => string;
  participants: readonly PlayerProfile[];
  persistence?: ServerGameSessionPersistence<TState, TMove>;
  replayMetadata?: GameReplayMetadata<TSetup>;
  setup: TSetup;
};

export type ResumeServerGameSessionInput<
  TSetup,
  TState,
  TMove extends GameMove,
  TEvent = never,
> = {
  adapter: GameAdapter<TSetup, TState, TMove, TEvent>;
  now?: () => string;
  participants: readonly PlayerProfile[];
  persistence?: ServerGameSessionPersistence<TState, TMove>;
  replay: MatchReplay<TState, TMove>;
};

export type ServerGameSession<TState, TMove extends GameMove> = {
  getAnalysis(): MatchReplayAnalysis;
  getReplay(): MatchReplay<TState, TMove>;
  getSnapshot(): ServerGameSessionSnapshot<TState, TMove>;
  submitMove(move: TMove): void;
  subscribe(
    listener: (snapshot: ServerGameSessionSnapshot<TState, TMove>) => void,
  ): () => void;
};

function createServerSessionRuntime<
  TSetup,
  TState,
  TMove extends GameMove,
  TEvent = never,
>(input: {
  adapter: GameAdapter<TSetup, TState, TMove, TEvent>;
  now: () => string;
  participants: readonly PlayerProfile[];
  persistence?: ServerGameSessionPersistence<TState, TMove>;
  persistInitialSnapshot: boolean;
  progress: ReturnType<
    typeof rebuildServerReplay<TSetup, TState, TMove, TEvent>
  >;
}): ServerGameSession<TState, TMove> {
  const engine = createGameEngine(input.adapter);
  const listeners = new Set<
    (snapshot: ServerGameSessionSnapshot<TState, TMove>) => void
  >();
  const orderedParticipants = sortPlayersBySeat(input.participants);

  let { history, match: currentState, matchResult, replay } = input.progress;

  function buildSnapshot(): ServerGameSessionSnapshot<TState, TMove> {
    const inspection = engine.inspect(currentState);
    const legalMoves = inspection.legalMoves;
    const selectedActorPlayerId = inspection.actorPlayerId;

    return {
      analysis: summarizeMatchReplay(replay),
      history,
      legalMoves,
      match: currentState,
      matchResult,
      participants: orderedParticipants,
      replay: cloneValue(replay),
      selectedActorPlayerId,
    };
  }

  function persistSnapshot(snapshot: ServerGameSessionSnapshot<TState, TMove>) {
    void input.persistence?.save(snapshot);
  }

  function emit() {
    if (listeners.size === 0 && !input.persistence) {
      return;
    }

    const snapshot = buildSnapshot();

    for (const listener of listeners) {
      listener(snapshot);
    }

    persistSnapshot(snapshot);
  }

  function appendAcceptedMove(acceptedMove: MatchReplayAcceptedMove<TMove>) {
    if (matchResult) {
      throw new Error(`Match ${currentState.matchId} is already complete`);
    }

    const submittedMove = canonicalizeAdapterMove(
      input.adapter,
      acceptedMove.move,
    );
    const transition = engine.submitMove(currentState, submittedMove);

    currentState = transition.nextState;
    history = [...history, cloneState(transition.nextState)];
    matchResult = withAcceptedFinishedAt(
      transition.result,
      acceptedMove.acceptedAt,
    );
    // Readers only ever get a clone of the replay.
    replay = {
      ...replay,
      latestState: transition.nextState,
      acceptedMoves: [
        ...replay.acceptedMoves,
        {
          sequence: acceptedMove.sequence,
          acceptedAt: acceptedMove.acceptedAt,
          move: cloneValue(submittedMove),
        },
      ],
      finishedAt: matchResult?.finishedAt ?? null,
      result: cloneValue(matchResult),
    };
  }

  if (input.persistInitialSnapshot) {
    persistSnapshot(buildSnapshot());
  }

  return {
    getAnalysis() {
      return summarizeMatchReplay(replay);
    },
    getReplay() {
      return cloneValue(replay);
    },
    getSnapshot() {
      return buildSnapshot();
    },
    submitMove(move) {
      appendAcceptedMove({
        sequence: replay.acceptedMoves.length + 1,
        acceptedAt: input.now(),
        move,
      });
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

export function createServerGameSession<
  TSetup,
  TState,
  TMove extends GameMove,
  TEvent = never,
>(
  input: CreateServerGameSessionInput<TSetup, TState, TMove, TEvent>,
): ServerGameSession<TState, TMove> {
  const engine = createGameEngine(input.adapter);
  const orderedParticipants = sortPlayersBySeat(input.participants);
  const now = input.now ?? (() => new Date().toISOString());
  const executionMode = input.executionMode ?? 'server-authoritative';
  const startedAt = now();
  const initialState = engine.startMatch({
    matchId: input.matchId,
    players: orderedParticipants,
    setup: input.setup,
    executionMode,
  });

  return createServerSessionRuntime({
    adapter: input.adapter,
    now,
    participants: orderedParticipants,
    persistence: input.persistence,
    persistInitialSnapshot: true,
    progress: rebuildServerReplay({
      adapter: input.adapter,
      replay: createMatchReplay<TState, TMove>({
        startedAt,
        initialState,
        latestState: initialState,
        metadata:
          input.replayMetadata ??
          createReplayMetadata(input.adapter, input.setup),
      }),
    }),
  });
}

export function resumeServerGameSession<
  TSetup,
  TState,
  TMove extends GameMove,
  TEvent = never,
>(
  input: ResumeServerGameSessionInput<TSetup, TState, TMove, TEvent>,
): ServerGameSession<TState, TMove> {
  const checked = rebuildVerifiedReplay({
    adapter: input.adapter,
    replay: input.replay,
  });

  if (!checked.ok) {
    throw new Error(`Replay integrity check failed: ${checked.reason}`);
  }

  return createServerSessionRuntime({
    adapter: input.adapter,
    now: input.now ?? (() => new Date().toISOString()),
    participants: input.participants,
    persistence: input.persistence,
    persistInitialSnapshot: false,
    progress: checked.progress,
  });
}
