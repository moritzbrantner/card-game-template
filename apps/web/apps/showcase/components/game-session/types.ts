import type { ReactNode } from 'react';

export type GameSessionBadge = {
  id: string;
  label: string;
  tone?: 'neutral' | 'success' | 'warning' | 'danger';
};

export type GameSessionStatusItem = {
  id: string;
  label: string;
  value: ReactNode;
  detail?: ReactNode;
};

export type GameSessionParticipant = {
  id: string;
  displayName: string;
  detail?: ReactNode;
  isActive?: boolean;
  isActor?: boolean;
  isViewer?: boolean;
};

export type GameSessionAction = {
  id: string;
  label: string;
  disabled?: boolean;
  pending?: boolean;
  tone?: 'primary' | 'secondary' | 'danger';
  onSelect(): void;
};

/** The words of the frame itself, in the language of the page. */
export type GameSessionFrameLabels = {
  /** Marks the player who may act although it is not their turn. */
  actorBadge: string;
  discardDropHint: string;
  /** Names the area a card is dragged to, apart from the pile itself. */
  discardDropLabel: string;
  discardDropTitle: string;
  turnBadge: string;
  viewerBadge: string;
};

/** The frame's words and those of a hand whose cards can be selected. */
export type GameTableLabels = GameSessionFrameLabels & {
  cardActionsLabel: string;
  /** Says which card is selected, from `{card}`. */
  cardSelected: string;
};

export type GameSessionFrameProps = {
  labels: GameSessionFrameLabels;
  title: string;
  subtitle?: ReactNode;
  eyebrow?: ReactNode;
  badges?: readonly GameSessionBadge[];
  statusItems?: readonly GameSessionStatusItem[];
  participants?: readonly GameSessionParticipant[];
  actions: readonly GameSessionAction[];
  actionsLabel: string;
  emptyActionsLabel: string;
  pending?: boolean;
  announcement?: string;
  error?: string;
  result?: ReactNode;
  table: ReactNode;
  aside?: ReactNode;
  footer?: ReactNode;
};
