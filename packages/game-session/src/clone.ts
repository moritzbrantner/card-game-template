import type { MatchState } from '@repo/game-contracts';

export function cloneState<TState>(
  state: MatchState<TState>,
): MatchState<TState> {
  return structuredClone(state);
}

export function cloneValue<TValue>(value: TValue): TValue {
  return structuredClone(value);
}
