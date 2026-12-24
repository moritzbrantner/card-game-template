import type { GameDefinition, GameMove, PlayerId } from '@repo/game-contracts';
import type { SessionParticipant } from '@repo/game-session';

export type PokerSuit = 'clubs' | 'diamonds' | 'hearts' | 'spades';
export type PokerRank =
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | 'J'
  | 'Q'
  | 'K'
  | 'A';
export type PokerPhase = 'preflop' | 'flop' | 'turn' | 'river' | 'complete';

export type PokerCard = {
  id: string;
  label: string;
  rank: PokerRank;
  suit: PokerSuit;
};

export type PokerRules = {
  betSizes: readonly number[];
  startingStack: number;
};

export type PokerHandRank =
  | 'high-card'
  | 'pair'
  | 'two-pair'
  | 'three-kind'
  | 'straight'
  | 'flush'
  | 'full-house'
  | 'four-kind'
  | 'straight-flush';

export type PokerHandEvaluation = {
  description: string;
  rank: PokerHandRank;
  score: readonly number[];
};

export type PokerState = {
  actedPlayerIds: readonly PlayerId[];
  betsThisRound: Record<PlayerId, number>;
  communityCards: readonly PokerCard[];
  currentBet: number;
  deck: readonly PokerCard[];
  foldedPlayerIds: readonly PlayerId[];
  hands: Record<PlayerId, readonly PokerCard[]>;
  lastEvent: string;
  phase: PokerPhase;
  pot: number;
  rules: PokerRules;
  seed: number | string;
  stacks: Record<PlayerId, number>;
  showdown: Record<PlayerId, PokerHandEvaluation> | null;
  winnerIds: readonly PlayerId[];
};

export type PokerCheckMove = GameMove<Record<string, never>>;
export type PokerFoldMove = GameMove<Record<string, never>>;
export type PokerCallMove = GameMove<Record<string, never>>;
export type PokerBetMove = GameMove<{ amount: number }>;
export type PokerMove =
  | PokerCheckMove
  | PokerFoldMove
  | PokerCallMove
  | PokerBetMove;

export type PokerSetup = {
  rules?: Partial<PokerRules>;
  seed?: number | string;
};

export type PokerPlayerView = {
  activePlayerId: PlayerId;
  communityCards: readonly PokerCard[];
  legalActions: ReadonlyArray<{
    id: string;
    label: string;
    move: PokerMove;
  }>;
  matchResultBanner: string | null;
  phase: PokerPhase;
  players: ReadonlyArray<{
    controller: SessionParticipant['controller'];
    displayName: string;
    hasFolded: boolean;
    isActive: boolean;
    isViewer: boolean;
    playerId: PlayerId;
    stack: number;
    visibleCards: readonly PokerCard[];
  }>;
  pot: number;
  status: string;
  viewerPlayerId: PlayerId | null;
};

export type PokerExamplePresetId = 'heads-up' | 'four-seat-bots';
export type PokerExamplePreset = {
  hotseat: boolean;
  id: PokerExamplePresetId;
  label: string;
  seats: readonly SessionParticipant[];
};

export type PokerCatalogMetadata = {
  presets: readonly PokerExamplePreset[];
  route: '/poker';
  supportsBots: true;
};

export type PokerCatalogEntry = {
  definition: GameDefinition;
  metadata: PokerCatalogMetadata;
};
