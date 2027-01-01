import type {
  GameDefinition,
  GameMove,
  MatchReplayAnalysis,
  MatchReplayPlayerSummary,
  PlayerId,
} from '@repo/game-contracts';
import type { SessionParticipant } from '@repo/game-session';

export const UNO_COLORS = ['red', 'yellow', 'green', 'blue'] as const;
export type UnoColor = (typeof UNO_COLORS)[number];

export const UNO_CARD_KINDS = [
  'number',
  'skip',
  'reverse',
  'draw-two',
  'wild',
  'wild-draw-four',
] as const;
export type UnoCardKind = (typeof UNO_CARD_KINDS)[number];

export type UnoCard = {
  color: UnoColor | 'wild';
  id: string;
  kind: UnoCardKind;
  label: string;
  value?: number;
};

export type UnoRules = {
  drawStacking: boolean;
  jumpIn: boolean;
  requireUnoCall: boolean;
  sevenZero: boolean;
};

export type UnoSetup = {
  rules?: Partial<UnoRules>;
  seed?: number | string;
};

export type UnoState = {
  currentColor: UnoColor;
  direction: 1 | -1;
  discardPile: readonly UnoCard[];
  drawPile: readonly UnoCard[];
  drawnCardThisTurnId: string | null;
  hands: Record<PlayerId, readonly UnoCard[]>;
  lastEvent: string;
  pendingDrawAmount: number;
  pendingDrawSource: 'draw-two' | 'wild-draw-four' | null;
  rules: UnoRules;
  seed: number | string;
  winnerPlayerId: PlayerId | null;
};

export type UnoPlayCardMove = GameMove<{
  cardId: string;
  chosenColor?: UnoColor;
  sayUno?: boolean;
  targetPlayerId?: PlayerId;
}>;

export type UnoDrawCardMove = GameMove<Record<string, never>>;
export type UnoPassMove = GameMove<Record<string, never>>;
export type UnoMove = UnoPlayCardMove | UnoDrawCardMove | UnoPassMove;
export type UnoEvent =
  | {
      type: 'card-played';
      playerId: PlayerId;
      cardId: string;
      cardKind: UnoCardKind;
      cardColor: UnoCard['color'];
      /** The number of a number card. */
      cardValue?: number;
      resultingColor: UnoColor;
      saidUno: boolean;
      targetPlayerId?: PlayerId;
    }
  | {
      type: 'cards-drawn';
      playerId: PlayerId;
      amount: number;
      source: 'draw' | 'draw-two' | 'wild-draw-four' | 'uno-penalty';
      cardIds: readonly string[];
    }
  | {
      type: 'turn-passed';
      playerId: PlayerId;
    }
  | {
      type: 'direction-reversed';
      playerId: PlayerId;
      direction: 1 | -1;
    }
  | {
      type: 'player-skipped';
      playerId: PlayerId;
      skippedPlayerId: PlayerId;
    }
  | {
      type: 'draw-penalty-stacked';
      playerId: PlayerId;
      targetPlayerId: PlayerId;
      source: 'draw-two' | 'wild-draw-four';
      amount: number;
    }
  | {
      type: 'hands-swapped';
      playerId: PlayerId;
      targetPlayerId: PlayerId;
    }
  | {
      type: 'hands-rotated';
      playerId: PlayerId;
      direction: 1 | -1;
    }
  | {
      type: 'winner-declared';
      playerId: PlayerId;
    };

const EVENT_TYPES: Record<UnoEvent['type'], true> = {
  'card-played': true,
  'cards-drawn': true,
  'turn-passed': true,
  'direction-reversed': true,
  'player-skipped': true,
  'draw-penalty-stacked': true,
  'hands-swapped': true,
  'hands-rotated': true,
  'winner-declared': true,
};

/** Every kind of event, for checks that each one is handled. */
export const UNO_EVENT_TYPES = Object.keys(EVENT_TYPES) as UnoEvent['type'][];

export type UnoPlayerView = {
  activeColor: UnoColor;
  activePlayerId: PlayerId;
  discardTop: UnoCard | null;
  drawPileCount: number;
  legalActions: ReadonlyArray<{
    id: string;
    label: string;
    move: UnoMove;
  }>;
  matchResultBanner: string | null;
  pendingDrawAmount: number;
  pendingHotseatPlayerId: PlayerId | null;
  selectedActorPlayerId: PlayerId | null;
  players: ReadonlyArray<{
    controller: SessionParticipant['controller'];
    displayName: string;
    handCount: number;
    isActor: boolean;
    isActive: boolean;
    isViewer: boolean;
    playerId: PlayerId;
    visibleCards: readonly UnoVisibleCardView[];
  }>;
  status: string;
  viewerPlayerId: PlayerId | null;
};

export type UnoDirectPlayActionView = {
  id: string;
  label: string;
  move: UnoPlayCardMove;
  chosenColor: UnoColor | null;
  targetPlayerId: PlayerId | null;
  sayUno: boolean;
};

export type UnoVisibleCardView = UnoCard & {
  directPlay: {
    actions: readonly UnoDirectPlayActionView[];
    defaultActionId: string | null;
    promptsForColorChoice: boolean;
  } | null;
};

export type UnoReplayPlayerSummary = MatchReplayPlayerSummary & {
  cardsDrawn: number;
  cardsPlayed: number;
  penaltiesTaken: number;
  turnsSurvived: number;
  unoCallsMade: number;
  unoCallsMissed: number;
  wildColorChoices: ReadonlyArray<{
    color: UnoColor;
    count: number;
  }>;
  wildsPlayed: number;
  won: boolean;
};

export type UnoReplayAnalysis = MatchReplayAnalysis & {
  players: readonly UnoReplayPlayerSummary[];
};

export type UnoCatalogMetadata = {
  presets: readonly UnoExamplePreset[];
  route: '/uno';
  supportsBots: true;
};

export type UnoCatalogEntry = {
  definition: GameDefinition;
  metadata: UnoCatalogMetadata;
};

export type UnoExamplePresetId = 'hotseat-duo' | 'mixed-table' | 'bot-duel';
export type UnoExamplePreset = {
  hotseat: boolean;
  id: UnoExamplePresetId;
  label: string;
  seats: readonly SessionParticipant[];
};
