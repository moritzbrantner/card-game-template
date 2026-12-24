import type { GameMove } from '@repo/game-contracts';
import type { LocalGameSession } from '@repo/game-session';

/**
 * Keeps one local match alive while the player visits other routes. Changing
 * the options starts a new match.
 */
export function createLocalGame<
  TOptions,
  TState,
  TMove extends GameMove,
  TView,
>(
  initialOptions: TOptions,
  createSession: (options: TOptions) => LocalGameSession<TState, TMove, TView>,
) {
  let options = initialOptions;
  let session: LocalGameSession<TState, TMove, TView> | null = null;
  let unsubscribe: (() => void) | null = null;

  function start(onChange: () => void) {
    unsubscribe?.();
    session = createSession(options);
    unsubscribe = session.subscribe(onChange);
    return session;
  }

  return {
    open(onChange: () => void) {
      const current = session ?? start(onChange);

      return {
        options,
        session: current,
        snapshot: current.getSnapshot(),
        change(nextOptions: TOptions) {
          options = nextOptions;
          start(onChange);
          onChange();
        },
      };
    },
  };
}
