import type {
  GameMove,
  MatchReplay,
  MatchReplayAcceptedMove,
  MatchResult,
  MatchState,
} from '@repo/game-contracts';
import { createMatchReplay } from '@repo/game-contracts';
import type { GameAdapter } from '@repo/game-engine';
import {
  canonicalizeMove,
  createGameEngine,
  DEFAULT_RNG_VERSION,
} from '@repo/game-engine';

import { cloneState, cloneValue } from './clone.ts';

function isSerializableDeepEqual(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) {
    return true;
  }

  if (
    typeof left !== 'object' ||
    left === null ||
    typeof right !== 'object' ||
    right === null
  ) {
    return false;
  }

  if (Array.isArray(left) || Array.isArray(right)) {
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((value, index) => isSerializableDeepEqual(value, right[index]))
    );
  }

  const leftEntries = Object.entries(left);
  const rightObject = right as Record<string, unknown>;

  if (leftEntries.length !== Object.keys(rightObject).length) {
    return false;
  }

  return leftEntries.every(
    ([key, value]) =>
      Object.prototype.hasOwnProperty.call(rightObject, key) &&
      isSerializableDeepEqual(value, rightObject[key]),
  );
}

export type ReplayIntegrityCheck =
  | {
      ok: true;
    }
  | {
      ok: false;
      reason: string;
    };

export function withAcceptedFinishedAt(
  result: MatchResult | null,
  finishedAt: string,
): MatchResult | null {
  return result
    ? {
        ...result,
        finishedAt,
      }
    : null;
}

export function canonicalizeAdapterMove<
  TSetup,
  TState,
  TMove extends GameMove,
  TEvent,
>(adapter: GameAdapter<TSetup, TState, TMove, TEvent>, move: TMove): TMove {
  const validatedMove = adapter.validateMove
    ? adapter.validateMove(move)
    : move;
  return canonicalizeMove(
    adapter.canonicalizeMove
      ? adapter.canonicalizeMove(validatedMove)
      : validatedMove,
  );
}

function expectedReplayVersions<TSetup, TState, TMove extends GameMove, TEvent>(
  adapter: GameAdapter<TSetup, TState, TMove, TEvent>,
) {
  return {
    gameVersion: adapter.metadata?.gameVersion ?? adapter.definition.gameId,
    rngVersion: adapter.metadata?.rngVersion ?? DEFAULT_RNG_VERSION,
    rulesetVersion:
      adapter.metadata?.rulesetVersion ?? adapter.definition.gameId,
  };
}

type RebuildReplayInput<TSetup, TState, TMove extends GameMove, TEvent> = {
  adapter: GameAdapter<TSetup, TState, TMove, TEvent>;
  replay: MatchReplay<TState, TMove>;
};

export function rebuildServerReplay<
  TSetup,
  TState,
  TMove extends GameMove,
  TEvent,
>(input: RebuildReplayInput<TSetup, TState, TMove, TEvent>) {
  const engine = createGameEngine(input.adapter);
  let currentState = cloneState(input.replay.initialState);
  const history: MatchState<TState>[] = [cloneState(currentState)];
  const acceptedMoves: MatchReplayAcceptedMove<TMove>[] = [];
  let matchResult = withAcceptedFinishedAt(
    engine.finalize(currentState),
    input.replay.startedAt,
  );

  for (const acceptedMove of input.replay.acceptedMoves) {
    const submittedMove = canonicalizeAdapterMove(
      input.adapter,
      acceptedMove.move,
    );
    const transition = engine.submitMove(currentState, submittedMove);

    currentState = transition.nextState;
    history.push(cloneState(transition.nextState));
    matchResult = withAcceptedFinishedAt(
      transition.result,
      acceptedMove.acceptedAt,
    );
    acceptedMoves.push({
      sequence: acceptedMove.sequence,
      acceptedAt: acceptedMove.acceptedAt,
      move: cloneValue(submittedMove),
    });
  }

  const replay = createMatchReplay<TState, TMove>({
    startedAt: input.replay.startedAt,
    initialState: cloneState(input.replay.initialState),
    latestState: cloneState(currentState),
    acceptedMoves,
    finishedAt: matchResult?.finishedAt ?? null,
    metadata: cloneValue(input.replay.metadata),
    result: cloneValue(matchResult),
  });

  return {
    history,
    replay,
    match: currentState,
    matchResult,
  };
}

export function reconstructMatchHistoryFromReplay<
  TSetup,
  TState,
  TMove extends GameMove,
  TEvent = never,
>(input: {
  adapter: GameAdapter<TSetup, TState, TMove, TEvent>;
  replay: MatchReplay<TState, TMove>;
}): MatchState<TState>[] {
  return rebuildServerReplay(input).history;
}

export function verifyReplayIntegrity<
  TSetup,
  TState,
  TMove extends GameMove,
  TEvent = never,
>(
  input: RebuildReplayInput<TSetup, TState, TMove, TEvent>,
): ReplayIntegrityCheck {
  const checked = rebuildVerifiedReplay(input);
  return checked.ok ? { ok: true } : checked;
}

export function rebuildVerifiedReplay<
  TSetup,
  TState,
  TMove extends GameMove,
  TEvent,
>(
  input: RebuildReplayInput<TSetup, TState, TMove, TEvent>,
):
  | {
      ok: true;
      progress: ReturnType<
        typeof rebuildServerReplay<TSetup, TState, TMove, TEvent>
      >;
    }
  | Extract<ReplayIntegrityCheck, { ok: false }> {
  if (input.replay.metadata) {
    const expected = expectedReplayVersions(input.adapter);

    if (input.replay.metadata.gameVersion !== expected.gameVersion) {
      return {
        ok: false,
        reason: 'replay game version does not match the adapter',
      };
    }

    if (input.replay.metadata.rulesetVersion !== expected.rulesetVersion) {
      return {
        ok: false,
        reason: 'replay ruleset version does not match the adapter',
      };
    }

    if (input.replay.metadata.rngVersion !== expected.rngVersion) {
      return {
        ok: false,
        reason: 'replay RNG version does not match the adapter',
      };
    }
  }

  for (const [index, acceptedMove] of input.replay.acceptedMoves.entries()) {
    if (acceptedMove.sequence !== index + 1) {
      return {
        ok: false,
        reason: `accepted move sequence ${acceptedMove.sequence} does not match its replay position`,
      };
    }

    if (
      index > 0 &&
      input.replay.acceptedMoves[index - 1]!.acceptedAt >
        acceptedMove.acceptedAt
    ) {
      return {
        ok: false,
        reason: 'accepted move timestamps are out of order',
      };
    }
  }

  let rebuilt: ReturnType<
    typeof rebuildServerReplay<TSetup, TState, TMove, TEvent>
  >;

  try {
    rebuilt = rebuildServerReplay(input);
  } catch (error) {
    return {
      ok: false,
      reason:
        error instanceof Error ? error.message : 'replay reconstruction failed',
    };
  }

  if (
    !isSerializableDeepEqual(
      rebuilt.replay.latestState,
      input.replay.latestState,
    )
  ) {
    return {
      ok: false,
      reason: 'latest state does not match the accepted move log',
    };
  }

  if (!isSerializableDeepEqual(rebuilt.replay.result, input.replay.result)) {
    return {
      ok: false,
      reason: 'result does not match the reconstructed replay outcome',
    };
  }

  if (
    input.replay.result &&
    rebuilt.replay.finishedAt !== input.replay.finishedAt
  ) {
    return {
      ok: false,
      reason:
        'finished timestamp does not match the reconstructed replay outcome',
    };
  }

  return { ok: true, progress: rebuilt };
}
