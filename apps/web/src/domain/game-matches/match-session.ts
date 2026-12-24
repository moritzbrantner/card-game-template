import { randomUUID } from 'node:crypto';

import type { GameId, GameMove } from '@repo/game-contracts';
import {
  createServerGameSession,
  resumeServerGameSession,
} from '@repo/game-session';

import { playBotTurns, type BotMoveChooser } from './bots';
import type {
  GameMatchParticipantRecord,
  MatchOwnerIdentity,
  PersistedGameMatchRecord,
} from './contracts';
import {
  buildPersistedGameMatchRecord,
  createReplayFromPersistedMatch,
} from './match-record';
import { toSessionParticipants } from './participants';
import { getRegisteredGame } from './registry';

/**
 * The seed decides every hand and the draw pile, so it must stay on the server
 * and must not follow from anything a player can see, such as the match id.
 */
function createMatchSeed() {
  return randomUUID();
}

/** Deals a new match and plays the bots' opening turns. */
export function startMatch(input: {
  gameId: GameId;
  createdAt: string;
  createdBy: MatchOwnerIdentity;
  participants: readonly GameMatchParticipantRecord[];
  chooseBotMove: BotMoveChooser;
  now?: () => string;
}): PersistedGameMatchRecord {
  const { adapter, analyzeReplay } = getRegisteredGame(input.gameId);
  const session = createServerGameSession({
    adapter,
    matchId: randomUUID(),
    participants: toSessionParticipants(input.participants),
    setup: { seed: createMatchSeed() },
    now: input.now,
  });

  playBotTurns(session, input.participants, input.chooseBotMove);

  return buildPersistedGameMatchRecord({
    createdAt: input.createdAt,
    createdBy: input.createdBy,
    participants: input.participants,
    session,
    analysis: analyzeReplay(session.getReplay()),
  });
}

/** Plays one move and the bot turns that follow it. */
export function advanceMatch(input: {
  match: PersistedGameMatchRecord;
  move: GameMove;
  chooseBotMove: BotMoveChooser;
  now: () => string;
}): PersistedGameMatchRecord {
  const { match } = input;
  const { adapter, analyzeReplay } = getRegisteredGame(match.gameId);
  const session = resumeServerGameSession({
    adapter,
    participants: toSessionParticipants(match.participants),
    replay: createReplayFromPersistedMatch(match),
    now: input.now,
  });

  session.submitMove(input.move);
  playBotTurns(session, match.participants, input.chooseBotMove);

  return buildPersistedGameMatchRecord({
    createdAt: match.createdAt,
    createdBy: match.createdBy,
    participants: match.participants,
    session,
    analysis: analyzeReplay(session.getReplay()),
  });
}
