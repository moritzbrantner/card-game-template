import type { GameMove } from '@repo/game-contracts';
import type {
  ServerGameSession,
  ServerGameSessionSnapshot,
} from '@repo/game-session';
import type { PokerMove, PokerState } from '@repo/game-poker';
import { createTcgBots, type TcgMove, type TcgState } from '@repo/game-tcg';
import type { UnoMove, UnoState } from '@repo/game-uno';

import {
  choosePokerBotMove,
  chooseUnoBotMove,
  resolvePokerBotAiProfileForParticipant,
  resolveUnoBotAiProfileForParticipant,
  type PokerBotAiProfile,
  type UnoBotAiProfile,
} from '@/src/domain/game-bot-ai/service';

import type { GameMatchParticipantRecord } from './contracts';
import { toSessionParticipants } from './participants';

type BotTurn<TState, TMove extends GameMove> = {
  bot: GameMatchParticipantRecord;
  participants: readonly GameMatchParticipantRecord[];
  snapshot: ServerGameSessionSnapshot<TState, TMove>;
};

type GameBotMoveChooser<TState, TMove extends GameMove> = (
  turn: BotTurn<TState, TMove>,
) => TMove | null;

/** Matches are stored untyped, so the types of the single games end here. */
export type BotMoveChooser = GameBotMoveChooser<unknown, GameMove>;

function toBotMoveChooser<TState, TMove extends GameMove>(
  chooseMove: GameBotMoveChooser<TState, TMove>,
) {
  return chooseMove as unknown as BotMoveChooser;
}

export function createUnoBotMoveChooser(profiles: readonly UnoBotAiProfile[]) {
  return toBotMoveChooser<UnoState, UnoMove>(({ bot, snapshot }) => {
    const legalMoves = snapshot.legalMoves.filter(
      (move) => move.playerId === bot.playerId,
    );

    return (
      chooseUnoBotMove({
        legalMoves,
        playerId: bot.playerId,
        profile: resolveUnoBotAiProfileForParticipant(bot, profiles),
        seed: snapshot.match.state.seed,
        state: snapshot.match.state,
      }) ??
      legalMoves[0] ??
      null
    );
  });
}

export function createPokerBotMoveChooser(
  profiles: readonly PokerBotAiProfile[],
) {
  return toBotMoveChooser<PokerState, PokerMove>(
    ({ bot, snapshot }) =>
      choosePokerBotMove({
        legalMoves: snapshot.legalMoves,
        playerId: bot.playerId,
        profile: resolvePokerBotAiProfileForParticipant(bot, profiles),
        seed: snapshot.match.state.seed,
        state: snapshot.match.state,
      }) ??
      snapshot.legalMoves[0] ??
      null,
  );
}

export const chooseTcgBotMove = toBotMoveChooser<TcgState, TcgMove>(
  ({ bot, participants: matchParticipants, snapshot }) => {
    const participants = toSessionParticipants(matchParticipants);

    return (
      createTcgBots(participants)[bot.playerId]?.chooseMove({
        legalMoves: snapshot.legalMoves,
        participants,
        playerId: bot.playerId,
        state: snapshot.match,
      }) ??
      snapshot.legalMoves.find((move) => move.playerId === bot.playerId) ??
      null
    );
  },
);

/** Lets the bots play until a person has to move or the match is over. */
export function playBotTurns(
  session: ServerGameSession<unknown, GameMove>,
  participants: readonly GameMatchParticipantRecord[],
  chooseMove: BotMoveChooser,
) {
  for (;;) {
    const snapshot = session.getSnapshot();
    const bot = participants.find(
      (participant) =>
        participant.isBot &&
        participant.playerId === snapshot.selectedActorPlayerId,
    );

    if (snapshot.matchResult || !bot) {
      return;
    }

    const move = chooseMove({ bot, participants, snapshot });

    if (!move) {
      return;
    }

    session.submitMove(move);
  }
}
