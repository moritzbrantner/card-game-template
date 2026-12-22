import type { PersistedUnoMatchSnapshotDto } from './contracts';

type UnoMatchSocketLike = {
  readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
};

type UnoMatchSubscriber = {
  /** Loads the match as seen by the player who owns this socket. */
  loadSnapshot(): Promise<PersistedUnoMatchSnapshotDto | null>;
  latestRequest: number;
  socket: UnoMatchSocketLike;
};

type RealtimeState = {
  unoMatchSubscribers: Map<string, Set<UnoMatchSubscriber>>;
};

function getRealtimeState(): RealtimeState {
  const globalForRealtime = globalThis as typeof globalThis & {
    __gameMatchRealtimeState__?: RealtimeState;
  };

  if (globalForRealtime.__gameMatchRealtimeState__) {
    return globalForRealtime.__gameMatchRealtimeState__;
  }

  const state: RealtimeState = {
    unoMatchSubscribers: new Map(),
  };

  globalForRealtime.__gameMatchRealtimeState__ = state;
  return state;
}

async function sendLatestSnapshot(subscriber: UnoMatchSubscriber) {
  subscriber.latestRequest += 1;
  const request = subscriber.latestRequest;

  try {
    const snapshot = await subscriber.loadSnapshot();

    // A newer request is already loading a snapshot at least as recent.
    if (request !== subscriber.latestRequest) {
      return;
    }

    if (snapshot && subscriber.socket.readyState === 1) {
      subscriber.socket.send(
        JSON.stringify({ type: 'uno.match.snapshot', snapshot }),
      );
    }
  } catch {
    // The client reconnects and starts over from a fresh snapshot.
    subscriber.socket.close(1011, 'Unable to load match.');
  }
}

/** Sends the current snapshot, then a new one after every published change. */
export function subscribeToUnoMatch(
  matchId: string,
  socket: UnoMatchSocketLike,
  loadSnapshot: UnoMatchSubscriber['loadSnapshot'],
) {
  const state = getRealtimeState();
  const subscribers = state.unoMatchSubscribers.get(matchId) ?? new Set();
  const subscriber: UnoMatchSubscriber = {
    loadSnapshot,
    latestRequest: 0,
    socket,
  };
  subscribers.add(subscriber);
  state.unoMatchSubscribers.set(matchId, subscribers);
  void sendLatestSnapshot(subscriber);

  return () => {
    subscribers.delete(subscriber);

    if (
      subscribers.size === 0 &&
      state.unoMatchSubscribers.get(matchId) === subscribers
    ) {
      state.unoMatchSubscribers.delete(matchId);
    }
  };
}

export async function publishUnoMatchChange(matchId: string) {
  const subscribers = getRealtimeState().unoMatchSubscribers.get(matchId);

  await Promise.all([...(subscribers ?? [])].map(sendLatestSnapshot));
}
