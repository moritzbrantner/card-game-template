'use client';

import { useEffect, useRef, useState } from 'react';

import { CardActionPileControl, PlayerHand } from '@moritzbrantner/card-games';
import { cn } from '@moritzbrantner/ui';
import {
  createLocalGameSession,
  type LocalGameSession,
} from '@repo/game-session';
import {
  createUnoAdapter,
  createUnoBots,
  defaultUnoRules,
  getUnoExamplePreset,
  projectUnoPlayerView,
  type UnoCard,
  type UnoColor,
  type UnoDirectPlayActionView,
  type UnoEvent,
  type UnoMove,
  type UnoPlayerView,
  type UnoState,
  type UnoVisibleCardView,
} from '@repo/game-uno';

import { unoCardName } from '@/components/uno-card-text';
import {
  HiddenUnoCardStack,
  UnoCardVisual,
  UnoColorBadge,
} from '@/components/uno-card-visuals';
import { GameSessionFrame, type GameTableLabels } from './game-session';
import {
  fillLabel,
  HowToPlay,
  RecentMoves,
  recentMoveLines,
  responsiveHandClassName,
  TurnHint,
} from './game-session/table-guidance';
import {
  describeUnoAction,
  describeUnoEvent,
  type UnoGameText,
} from './uno-game-text';

type UnoLocalPageLabels = {
  activeColorLabel: string;
  botLabel: string;
  cancelColorAction: string;
  cardsLabel: string;
  description: string;
  discardPileLabel: string;
  drawPileLabel: string;
  gameText: UnoGameText;
  handTitle: string;
  hintChooseColor: string;
  hintDraw: string;
  hintDrawnCard: string;
  hintPlay: string;
  hintPlayColorOnly: string;
  humanLabel: string;
  legalActionsTitle: string;
  localMatchLabel: string;
  newDealAction: string;
  recentMovesTitle: string;
  refusedColorOnly: string;
  refusedDrawFour: string;
  refusedDrawnCard: string;
  refusedMatch: string;
  restartAction: string;
  resultLost: string;
  resultWon: string;
  rules: string;
  rulesTitle: string;
  tableLabel: string;
  tableLabels: GameTableLabels;
  title: string;
  turnLabel: string;
  waitingForPlayers: string;
};

type PendingColorChoice = {
  actions: readonly UnoDirectPlayActionView[];
  cardId: string;
};

const PRESET_ID = 'bot-duel' as const;
const FIRST_DEAL_SEED = 'web-preview:uno:bot-duel';

type UnoSession = LocalGameSession<UnoState, UnoMove, UnoPlayerView, UnoEvent>;

function createPreviewSession(seed: string): UnoSession {
  const preset = getUnoExamplePreset(PRESET_ID);

  return createLocalGameSession({
    adapter: createUnoAdapter(),
    bots: createUnoBots(preset.seats, seed),
    hotseat: false,
    matchId: 'web-preview:uno:bot-duel',
    participants: preset.seats,
    projectView: projectUnoPlayerView,
    setup: {
      rules: defaultUnoRules,
      seed,
    },
  });
}

function colorChoiceActions(actions: readonly UnoDirectPlayActionView[]) {
  const seen = new Set<UnoColor>();

  return actions.filter((action) => {
    if (!action.chosenColor || seen.has(action.chosenColor)) {
      return false;
    }

    seen.add(action.chosenColor);
    return true;
  });
}

/** The number or action a card can be matched by, besides its color. */
function matchingSymbol(card: UnoCard | null, symbols: UnoGameText['symbols']) {
  if (!card || card.kind === 'wild' || card.kind === 'wild-draw-four') {
    return null;
  }

  return card.kind === 'number' ? String(card.value) : symbols[card.kind];
}

export function UnoLocalPageClient({ labels }: { labels: UnoLocalPageLabels }) {
  const sessionRef = useRef<UnoSession | null>(null);
  const applyingMoveRef = useRef(false);
  const [seed, setSeed] = useState(FIRST_DEAL_SEED);
  const [isApplyingMove, setIsApplyingMove] = useState(false);
  const [pendingColorChoice, setPendingColorChoice] =
    useState<PendingColorChoice | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState(() =>
    createPreviewSession(FIRST_DEAL_SEED).getSnapshot(),
  );

  useEffect(() => {
    const session = createPreviewSession(seed);
    sessionRef.current = session;
    const unsubscribe = session.subscribe((nextSnapshot) => {
      setSnapshot(nextSnapshot);
      setPendingColorChoice(null);
      setRefusal(null);
      requestAnimationFrame(() => {
        applyingMoveRef.current = false;
        setIsApplyingMove(false);
      });
    });

    setSnapshot(session.getSnapshot());

    return unsubscribe;
  }, [seed]);

  const { matchResult, view } = snapshot;
  const humanPlayer = view.players.find(
    (player) => player.controller === 'human',
  );
  const activePlayer = view.players.find(
    (player) => player.playerId === view.activePlayerId,
  );
  const text = labels.gameText;
  const activeColor = text.colors[view.activeColor];
  const symbol = matchingSymbol(view.discardTop, text.symbols);
  const hasDrawnCard = view.legalActions.some(
    (action) => action.move.kind === 'pass',
  );
  const colorChoiceCard = humanPlayer?.visibleCards.find(
    (card) => card.id === pendingColorChoice?.cardId,
  );

  function playerName(playerId: string) {
    return (
      view.players.find((player) => player.playerId === playerId)
        ?.displayName ?? playerId
    );
  }

  function submitMove(move: UnoMove) {
    const session = sessionRef.current;

    if (!session || applyingMoveRef.current) {
      return;
    }

    applyingMoveRef.current = true;
    setIsApplyingMove(true);
    setPendingColorChoice(null);

    try {
      session.submitMove(move);
    } catch (error) {
      applyingMoveRef.current = false;
      setIsApplyingMove(false);
      throw error;
    }
  }

  function explainRefusal(card: UnoVisibleCardView) {
    if (hasDrawnCard) {
      return labels.refusedDrawnCard;
    }

    const values = {
      card: unoCardName(card, text),
      color: activeColor,
      symbol: symbol ?? '',
    };

    if (card.kind === 'wild-draw-four') {
      return fillLabel(labels.refusedDrawFour, values);
    }

    return fillLabel(
      symbol ? labels.refusedMatch : labels.refusedColorOnly,
      values,
    );
  }

  function handleCardPlay(card: UnoVisibleCardView) {
    if (isApplyingMove) {
      return;
    }

    if (!card.directPlay) {
      setPendingColorChoice(null);
      setRefusal(explainRefusal(card));
      return;
    }

    setRefusal(null);

    if (card.directPlay.promptsForColorChoice) {
      setPendingColorChoice({
        actions: card.directPlay.actions,
        cardId: card.id,
      });
      return;
    }

    const action = card.directPlay.actions.find(
      (candidate) => candidate.id === card.directPlay?.defaultActionId,
    );

    if (action) {
      submitMove(action.move);
    }
  }

  function restartMatch() {
    setPendingColorChoice(null);
    sessionRef.current?.restart();
  }

  function dealNewCards() {
    setPendingColorChoice(null);
    setRefusal(null);
    setSeed(`${FIRST_DEAL_SEED}:${crypto.randomUUID()}`);
  }

  function turnHint() {
    if (pendingColorChoice) {
      return labels.hintChooseColor;
    }

    if (hasDrawnCard) {
      return labels.hintDrawnCard;
    }

    if (!humanPlayer?.visibleCards.some((card) => card.directPlay)) {
      return labels.hintDraw;
    }

    return fillLabel(symbol ? labels.hintPlay : labels.hintPlayColorOnly, {
      color: activeColor,
      symbol: symbol ?? '',
    });
  }

  function resultText() {
    const winnerId = matchResult?.winnerIds[0];

    if (!winnerId) {
      return undefined;
    }

    return winnerId === humanPlayer?.playerId
      ? labels.resultWon
      : fillLabel(labels.resultLost, {
          count: String(humanPlayer?.handCount ?? 0),
          winner: playerName(winnerId),
        });
  }

  const newDeal = {
    id: 'new-deal',
    label: labels.newDealAction,
    disabled: isApplyingMove,
    onSelect: dealNewCards,
  };
  const restart = {
    id: 'restart',
    label: labels.restartAction,
    disabled: isApplyingMove,
    onSelect: restartMatch,
    tone: 'secondary' as const,
  };

  return (
    <div className="pb-8">
      <GameSessionFrame
        actions={[
          ...view.legalActions
            .filter((action) => action.move.kind !== 'play-card')
            .map((action) => ({
              id: action.id,
              label: describeUnoAction(action.move, {
                pendingDrawAmount: view.pendingDrawAmount,
                text,
              }),
              disabled: isApplyingMove,
              onSelect: () => submitMove(action.move),
            })),
          newDeal,
          restart,
        ]}
        actionsLabel={labels.legalActionsTitle}
        emptyActionsLabel={labels.waitingForPlayers}
        eyebrow={labels.localMatchLabel}
        labels={labels.tableLabels}
        participants={view.players.map((player) => ({
          detail: `${player.controller === 'human' ? labels.humanLabel : labels.botLabel} · ${player.handCount} ${labels.cardsLabel}`,
          displayName: player.displayName,
          id: player.playerId,
          isActive: player.isActive && !matchResult,
          isActor: player.isActor && !player.isActive,
          isViewer: player.controller === 'human',
        }))}
        pending={isApplyingMove}
        result={resultText()}
        statusItems={
          matchResult
            ? []
            : [
                {
                  id: 'turn',
                  label: labels.turnLabel,
                  value: activePlayer?.displayName ?? view.activePlayerId,
                },
                {
                  id: 'color',
                  label: labels.activeColorLabel,
                  value: (
                    <UnoColorBadge
                      color={view.activeColor}
                      label={activeColor}
                    />
                  ),
                },
              ]
        }
        subtitle={labels.description}
        table={
          <div aria-label={labels.tableLabel} className="space-y-6">
            <div className="flex items-start justify-center gap-8 sm:gap-16">
              <CardActionPileControl
                actionTarget="draw-pile"
                aria-label={labels.drawPileLabel}
                className="p-0 text-left disabled:opacity-80!"
              >
                <HiddenUnoCardStack
                  backText={labels.cardsLabel}
                  cardCount={view.drawPileCount}
                  countLabel={`${view.drawPileCount} ${labels.cardsLabel}`}
                  label={labels.drawPileLabel}
                  compact
                  cardClassName="max-sm:w-20! max-sm:min-w-0!"
                  className="flex-col justify-center gap-0! text-center text-white"
                />
              </CardActionPileControl>

              <div className="flex flex-col items-center pt-1.5 text-center">
                {view.discardTop ? (
                  <UnoCardVisual
                    card={view.discardTop}
                    className="max-sm:w-20! max-sm:min-w-0!"
                    interactive={false}
                    text={text}
                    variant="compact"
                  />
                ) : (
                  <div className="grid aspect-[5/7] w-20 place-items-center rounded-2xl border border-dashed border-white/20 text-sm text-white/60 sm:w-24">
                    —
                  </div>
                )}
                <p className="mt-8 text-xs font-semibold uppercase tracking-[0.18em] text-white/60">
                  {labels.discardPileLabel}
                </p>
                <p className="mt-1 text-sm font-medium text-white">
                  {view.discardTop ? unoCardName(view.discardTop, text) : null}
                </p>
              </div>
            </div>

            {matchResult ? null : (
              <TurnHint
                text={refusal ?? turnHint()}
                tone={refusal ? 'refused' : 'info'}
              />
            )}

            {pendingColorChoice ? (
              <div className="flex flex-wrap items-center justify-center gap-2">
                {colorChoiceActions(pendingColorChoice.actions).map(
                  (action) => (
                    <button
                      key={action.id}
                      type="button"
                      aria-label={fillLabel(text.actions.playAs, {
                        card: colorChoiceCard
                          ? unoCardName(colorChoiceCard, text)
                          : '',
                        color: text.colors[action.chosenColor!],
                      })}
                      className="inline-flex min-h-11 items-center rounded-full px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                      disabled={isApplyingMove}
                      onClick={() => submitMove(action.move)}
                    >
                      <UnoColorBadge
                        color={action.chosenColor!}
                        label={text.colors[action.chosenColor!]}
                      />
                    </button>
                  ),
                )}
                <button
                  type="button"
                  className="min-h-11 rounded-full border border-white/20 px-4 text-sm font-medium text-white/80 hover:bg-white/8 hover:text-white"
                  onClick={() => setPendingColorChoice(null)}
                >
                  {labels.cancelColorAction}
                </button>
              </div>
            ) : null}

            {humanPlayer?.visibleCards.length ? (
              <section aria-labelledby="hand-heading">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <h3
                    id="hand-heading"
                    className="text-sm font-semibold uppercase tracking-[0.18em] text-white/70"
                  >
                    {labels.handTitle}
                  </h3>
                  <p className="text-sm text-white/70">
                    {humanPlayer.handCount} {labels.cardsLabel}
                  </p>
                </div>

                <PlayerHand
                  aria-label={labels.handTitle}
                  className={responsiveHandClassName}
                  curve={2}
                  hoverLift={10}
                  overlap={14}
                  spreadDegrees={6}
                >
                  {humanPlayer.visibleCards.map((card) => {
                    const playable = Boolean(card.directPlay);

                    return (
                      <UnoCardVisual
                        key={card.id}
                        aria-disabled={!playable || isApplyingMove}
                        card={card}
                        className={cn(
                          'max-sm:w-[4.5rem]! max-sm:min-w-0! focus-visible:ring-2 focus-visible:ring-white/90',
                          !playable && !matchResult && 'brightness-50',
                          pendingColorChoice?.cardId === card.id &&
                            'ring-2 ring-white/80 ring-offset-2 ring-offset-zinc-950',
                        )}
                        interactive={playable && !isApplyingMove}
                        onClick={() => handleCardPlay(card)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            handleCardPlay(card);
                          }
                        }}
                        role="button"
                        tabIndex={0}
                        text={text}
                        variant="compact"
                      />
                    );
                  })}
                </PlayerHand>
              </section>
            ) : null}

            <RecentMoves
              moves={recentMoveLines(snapshot.eventLog, (event) =>
                describeUnoEvent(event, text, playerName),
              )}
              title={labels.recentMovesTitle}
            />
          </div>
        }
        title={labels.title}
      />
      <HowToPlay rules={labels.rules} title={labels.rulesTitle} />
    </div>
  );
}
