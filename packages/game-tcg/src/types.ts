import type { GameDefinition, GameMove, PlayerId } from '@repo/game-contracts';
import type { SessionParticipant } from '@repo/game-session';

export type TcgCardKind = 'creature' | 'spell';
export type TcgSpellEffect = 'deal-2' | 'heal-2';

export type TcgCard = {
  attack?: number;
  catalogId?: string;
  cost: number;
  effect?: TcgSpellEffect;
  health?: number;
  id: string;
  kind: TcgCardKind;
  label: string;
};

export type TcgUnit = {
  card: TcgCard;
  damage: number;
  id: string;
  ownerPlayerId: PlayerId;
};

export type TcgRules = {
  maxBattlefieldSize: number;
  maxMana: number;
  startingHandSize: number;
  startingLife: number;
};

export type TcgCollection = Record<string, number>;
export type TcgDeckList = readonly string[];
export type TcgDeckValidation = {
  copyCounts: Record<string, number>;
  deckSize: number;
  errors: readonly string[];
  missingCards: Record<string, number>;
  unknownCardIds: readonly string[];
  valid: boolean;
};

export type TcgSetup = {
  collections?: Partial<Record<PlayerId, TcgCollection>>;
  deckLists?: Partial<Record<PlayerId, TcgDeckList>>;
  rules?: Partial<TcgRules>;
  seed?: number | string;
};

export type TcgState = {
  battlefield: Record<PlayerId, readonly TcgUnit[]>;
  decks: Record<PlayerId, readonly TcgCard[]>;
  exhaustedUnitIds: readonly string[];
  graveyards: Record<PlayerId, readonly TcgCard[]>;
  hands: Record<PlayerId, readonly TcgCard[]>;
  lastEvent: string;
  life: Record<PlayerId, number>;
  mana: Record<PlayerId, number>;
  maxMana: Record<PlayerId, number>;
  rules: TcgRules;
  seed: number | string;
  winnerPlayerId: PlayerId | null;
};

export type TcgPlayCardMove = GameMove<{
  cardId: string;
  targetPlayerId?: PlayerId;
  targetUnitId?: string;
}> & {
  kind: 'play-card';
};
export type TcgAttackMove = GameMove<{
  attackerUnitId: string;
  targetPlayerId?: PlayerId;
  targetUnitId?: string;
}> & {
  kind: 'attack';
};
export type TcgEndTurnMove = GameMove<Record<string, never>> & {
  kind: 'end-turn';
};
export type TcgMove = TcgPlayCardMove | TcgAttackMove | TcgEndTurnMove;

export type TcgPlayerView = {
  activePlayerId: PlayerId;
  legalActions: ReadonlyArray<{
    id: string;
    label: string;
    move: TcgMove;
  }>;
  matchResultBanner: string | null;
  players: ReadonlyArray<{
    battlefield: readonly TcgUnit[];
    controller: SessionParticipant['controller'];
    deckCount: number;
    displayName: string;
    handCount: number;
    isActive: boolean;
    isViewer: boolean;
    life: number;
    mana: number;
    maxMana: number;
    playerId: PlayerId;
    visibleHand: readonly TcgCard[];
  }>;
  status: string;
  viewerPlayerId: PlayerId | null;
};

export type TcgExamplePresetId = 'duel' | 'bot-rival';
export type TcgExamplePreset = {
  hotseat: boolean;
  id: TcgExamplePresetId;
  label: string;
  seats: readonly SessionParticipant[];
};

export type TcgCatalogMetadata = {
  presets: readonly TcgExamplePreset[];
  route: '/tcg';
  supportsBots: true;
};

export type TcgCatalogEntry = {
  definition: GameDefinition;
  metadata: TcgCatalogMetadata;
};
