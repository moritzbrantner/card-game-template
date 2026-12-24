'use client';

import {
  startTransition,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';

import { Badge, Button, cn } from '@moritzbrantner/ui';
import {
  CardActionPileControl,
  PlayerHand,
  PlayingCard,
} from '@moritzbrantner/card-games';
import {
  createLocalGameSession,
  type LocalGameSession,
} from '@repo/game-session';
import {
  clonePhase10Phases,
  createDefaultPhase10TableConfig,
  createPhase10Adapter,
  defaultPhase10Rules,
  getPhase10ExamplePreset,
  isPhase10ExamplePresetId,
  parsePhase10PhaseTokens,
  projectPhase10PlayerView,
  toPhase10PhaseTokens,
  type Phase10Card,
  type Phase10Move,
  type Phase10PlayerView,
  type Phase10State,
  type Phase10TableConfig,
} from '@repo/game-phase-10';

import {
  createPhase10BotsFromProfiles,
  getDefaultPhase10BotAiProfiles,
  type Phase10BotAiProfile,
} from '@/src/domain/game-bot-ai/logic';
import { GameSessionFrame } from './game-session';
import {
  describeRecentMoves,
  fillLabel,
  HowToPlay,
  RecentMoves,
  responsiveHandClassName,
  TurnHint,
} from './game-session/table-guidance';
import {
  Phase10Configurator,
  type Phase10ConfiguratorLabels,
} from './phase-10-configurator';

type Phase10PageLabels = Phase10ConfiguratorLabels & {
  botLabel: string;
  cardColors: Record<Phase10Card['color'], string>;
  cardsLabel: string;
  configureTitle: string;
  description: string;
  emptyPileLabel: string;
  handTitle: string;
  hintDiscard: string;
  hintDraw: string;
  hintLayPhase: string;
  hintPhaseLaid: string;
  hotseatDescription: string;
  hotseatTitle: string;
  humanLabel: string;
  laidCardsTitle: string;
  legalActionsTitle: string;
  localModeBadge: string;
  newDealAction: string;
  phaseLabel: string;
  phaseLaidLabel: string;
  phaseOrderTitle: string;
  recentMovesTitle: string;
  refusedBeforeDraw: string;
  restartAction: string;
  resultLost: string;
  resultWon: string;
  revealHandAction: string;
  roundLabel: string;
  rules: string;
  rulesTitle: string;
  skippedLabel: string;
  tableDiscardLabel: string;
  tableDrawLabel: string;
  title: string;
  waitingForPlayers: string;
};

// One array for all renders: a new one would start the session over each time.
const DEFAULT_BOT_AI_PROFILES = getDefaultPhase10BotAiProfiles();

/** Visitors usually open the page alone, so the first table is against a bot. */
function createFirstTableConfig(): Phase10TableConfig {
  return { ...createDefaultPhase10TableConfig(), presetId: 'bot-duel' };
}

function createSession(
  config: Phase10TableConfig,
  botAiProfiles: readonly Phase10BotAiProfile[],
  dealId: string | null,
): LocalGameSession<Phase10State, Phase10Move, Phase10PlayerView> {
  const preset = getPhase10ExamplePreset(config.presetId);
  const seed = [
    'web-phase-10',
    config.presetId,
    toPhase10PhaseTokens(config.phases).join(','),
    ...(dealId ? [dealId] : []),
  ].join(':');

  return createLocalGameSession({
    adapter: createPhase10Adapter(),
    bots: createPhase10BotsFromProfiles(preset.seats, botAiProfiles, seed),
    hotseat: preset.hotseat,
    matchId: `web-phase-10:${config.presetId}`,
    participants: preset.seats,
    projectView: projectPhase10PlayerView,
    setup: {
      phases: config.phases,
      rules: defaultPhase10Rules,
      seed,
    },
  });
}

const CARD_LOOKS = {
  blue: { textClassName: 'text-sky-300', tone: 'midnight' },
  green: { textClassName: 'text-emerald-800', tone: 'emerald' },
  red: { textClassName: 'text-red-700', tone: 'rose' },
  skip: { textClassName: 'text-zinc-800', tone: 'classic' },
  wild: { textClassName: 'text-fuchsia-300', tone: 'midnight' },
  yellow: { textClassName: 'text-amber-700', tone: 'classic' },
} as const;

function getCardSymbol(card: Phase10Card) {
  if (card.kind === 'number') {
    return String(card.value ?? '?');
  }

  return card.kind === 'wild' ? '★' : '⊘';
}

const CARD_SIZE_CLASS_NAMES = {
  hand: 'w-[4.5rem]! sm:w-24!',
  laid: 'w-14!',
  pile: 'w-20! sm:w-24!',
};

// Styled in app/globals.css.
const SMALL_CARD_CLASS_NAME = 'small-playing-card';

function readPhase10TableConfigFromUrl(): Phase10TableConfig {
  const fallback = createFirstTableConfig();
  const url = new URL(window.location.href);
  const presetId = url.searchParams.get('preset');

  return {
    phases:
      parsePhase10PhaseTokens(url.searchParams.get('phases')) ??
      fallback.phases,
    presetId: isPhase10ExamplePresetId(presetId) ? presetId : fallback.presetId,
  };
}

function replacePhase10Url(config: Phase10TableConfig) {
  const url = new URL(window.location.href);
  url.searchParams.set('preset', config.presetId);
  url.searchParams.set('phases', toPhase10PhaseTokens(config.phases).join(','));
  window.history.replaceState({}, '', url);
}

export function Phase10PageClient({
  botAiProfiles = DEFAULT_BOT_AI_PROFILES,
  labels,
}: {
  botAiProfiles?: readonly Phase10BotAiProfile[];
  labels: Phase10PageLabels;
}) {
  const [hasInitializedFromUrl, setHasInitializedFromUrl] = useState(false);
  const [activeConfig, setActiveConfig] = useState<Phase10TableConfig>(
    createFirstTableConfig,
  );
  const [draftConfig, setDraftConfig] = useState<Phase10TableConfig>(
    createFirstTableConfig,
  );
  const [dealId, setDealId] = useState<string | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState(() =>
    createSession(createFirstTableConfig(), botAiProfiles, null).getSnapshot(),
  );
  const sessionRef = useRef<LocalGameSession<
    Phase10State,
    Phase10Move,
    Phase10PlayerView
  > | null>(null);
  const tableRef = useRef<HTMLDivElement>(null);

  const handleSnapshot = useEffectEvent(
    (
      nextSnapshot: ReturnType<
        LocalGameSession<
          Phase10State,
          Phase10Move,
          Phase10PlayerView
        >['getSnapshot']
      >,
    ) => {
      startTransition(() => {
        setSnapshot(nextSnapshot);
        setRefusal(null);
      });
    },
  );

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const nextConfig = readPhase10TableConfigFromUrl();
    setActiveConfig(nextConfig);
    setDraftConfig(nextConfig);
    setHasInitializedFromUrl(true);
  }, []);

  useEffect(() => {
    if (!hasInitializedFromUrl || typeof window === 'undefined') {
      return;
    }

    replacePhase10Url(activeConfig);
  }, [activeConfig, hasInitializedFromUrl]);

  useEffect(() => {
    const session = createSession(activeConfig, botAiProfiles, dealId);
    sessionRef.current = session;

    const unsubscribe = session.subscribe((nextSnapshot) => {
      handleSnapshot(nextSnapshot);
    });

    handleSnapshot(session.getSnapshot());

    return () => {
      unsubscribe();
      if (sessionRef.current === session) {
        sessionRef.current = null;
      }
    };
  }, [activeConfig, botAiProfiles, dealId]);

  const { matchResult, view } = snapshot;
  const viewer = view.players.find((player) => player.isViewer) ?? null;
  const playersWithLaidCards = view.players.filter(
    (player) => player.laidGroups.length > 0,
  );
  const legalMoveKinds = new Set(
    view.legalActions.map((action) => action.move.kind),
  );
  const mustDraw = legalMoveKinds.has('draw-card');

  function playerName(playerId: string) {
    return (
      view.players.find((player) => player.playerId === playerId)
        ?.displayName ?? playerId
    );
  }

  function turnHint() {
    if (mustDraw) {
      return labels.hintDraw;
    }

    if (legalMoveKinds.has('lay-phase')) {
      return labels.hintLayPhase;
    }

    return viewer?.phaseComplete
      ? labels.hintPhaseLaid
      : fillLabel(labels.hintDiscard, { phase: view.phaseLabel });
  }

  function resultText() {
    const winnerId = matchResult?.winnerIds[0];

    if (!winnerId) {
      return undefined;
    }

    const humans = view.players.filter(
      (player) => player.controller === 'human',
    );

    return humans.length === 1 && humans[0]?.playerId === winnerId
      ? labels.resultWon
      : fillLabel(labels.resultLost, { winner: playerName(winnerId) });
  }

  function refuseCard(card: Phase10Card) {
    if (mustDraw) {
      setRefusal(fillLabel(labels.refusedBeforeDraw, { card: card.label }));
    }
  }

  function renderCard(card: Phase10Card, size: 'hand' | 'laid' | 'pile') {
    const look = CARD_LOOKS[card.color];
    const inHand = size === 'hand';

    return (
      <PlayingCard
        key={card.id}
        aria-label={card.label}
        artwork={
          <div
            className={cn(
              'grid justify-items-center gap-1 text-center',
              look.textClassName,
            )}
          >
            <span
              className={cn(
                'font-black leading-none',
                size === 'laid' ? 'text-2xl' : 'text-3xl sm:text-4xl',
              )}
            >
              {getCardSymbol(card)}
            </span>
            <span className="text-[0.7rem] font-bold leading-none">
              {labels.cardColors[card.color]}
            </span>
          </div>
        }
        className={cn(SMALL_CARD_CLASS_NAME, CARD_SIZE_CLASS_NAMES[size])}
        effect={card.kind === 'wild' ? 'foil' : 'standard'}
        interactive={false}
        rank={getCardSymbol(card)}
        size="sm"
        tone={look.tone}
        {...(inHand
          ? {
              onClick: () => refuseCard(card),
              onKeyDown: (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  refuseCard(card);
                }
              },
              role: 'button',
              tabIndex: 0,
            }
          : {})}
      />
    );
  }

  const newDeal = {
    id: 'new-deal',
    label: labels.newDealAction,
    onSelect: () => setDealId(crypto.randomUUID()),
  };
  const restart = {
    id: 'restart',
    label: labels.restartAction,
    onSelect: () => {
      sessionRef.current?.restart();
    },
    tone: 'secondary' as const,
  };

  return (
    <div ref={tableRef} className="scroll-mt-20 pb-8">
      <GameSessionFrame
        actions={[
          ...view.legalActions.map((action) => ({
            id: action.id,
            label: action.label,
            onSelect: () => {
              sessionRef.current?.submitMove(action.move);
            },
          })),
          newDeal,
          restart,
        ]}
        actionsLabel={labels.legalActionsTitle}
        emptyActionsLabel={labels.waitingForPlayers}
        eyebrow={labels.localModeBadge}
        participants={view.players.map((player) => ({
          detail: [
            player.controller === 'human' ? labels.humanLabel : labels.botLabel,
            `${player.handCount} ${labels.cardsLabel}`,
            ...(player.phaseComplete ? [labels.phaseLaidLabel] : []),
            ...(player.skipped ? [labels.skippedLabel] : []),
          ].join(' · '),
          displayName: player.displayName,
          id: player.playerId,
          isActive: player.isActive && !matchResult,
          isViewer: player.isViewer && player.controller === 'human',
        }))}
        result={resultText()}
        statusItems={[
          {
            id: 'phase',
            label: labels.phaseLabel,
            value: view.phaseLabel,
          },
          {
            id: 'round',
            label: labels.roundLabel,
            value: view.round,
          },
        ]}
        subtitle={labels.description}
        table={
          <div className="space-y-6">
            <div className="flex items-start justify-center gap-10 sm:gap-16">
              <div className="flex w-28 flex-col items-center text-center">
                <CardActionPileControl
                  actionTarget="draw-pile"
                  aria-label={labels.tableDrawLabel}
                  className="p-0 disabled:opacity-80!"
                >
                  <PlayingCard
                    aria-label={labels.tableDrawLabel}
                    back={<span className="text-2xl text-amber-200">✦</span>}
                    className={cn(
                      SMALL_CARD_CLASS_NAME,
                      CARD_SIZE_CLASS_NAMES.pile,
                    )}
                    face="back"
                    interactive={false}
                    rank="10"
                    size="sm"
                    tone="midnight"
                  />
                </CardActionPileControl>
                <p className="mt-3 text-sm font-semibold text-white">
                  {labels.tableDrawLabel}
                </p>
                <p className="text-sm text-white/70">
                  {view.drawPileCount} {labels.cardsLabel}
                </p>
              </div>

              <div className="flex w-28 flex-col items-center text-center">
                <CardActionPileControl
                  actionTarget="discard-pile"
                  aria-label={labels.tableDiscardLabel}
                  className="p-0 disabled:opacity-80!"
                >
                  {view.discardTop ? (
                    renderCard(view.discardTop, 'pile')
                  ) : (
                    <span className="grid aspect-[5/7] w-20 place-items-center rounded-xl border border-dashed border-white/30 text-sm text-white/70 sm:w-24">
                      {labels.emptyPileLabel}
                    </span>
                  )}
                </CardActionPileControl>
                <p className="mt-3 text-sm font-semibold text-white">
                  {labels.tableDiscardLabel}
                </p>
                <p className="text-sm text-white/70">
                  {view.discardTop?.label ?? labels.emptyPileLabel}
                </p>
              </div>
            </div>

            {snapshot.pendingHotseatPlayerId ? (
              <div className="rounded-[1.25rem] border border-amber-200/30 bg-amber-50/10 p-4 text-white">
                <p className="font-semibold">{labels.hotseatTitle}</p>
                <p className="mt-2 leading-6 text-white/80">
                  {fillLabel(labels.hotseatDescription, {
                    player: playerName(snapshot.pendingHotseatPlayerId),
                  })}
                </p>
                <Button
                  className="mt-4 min-h-11 border-white/16 bg-white text-slate-950 hover:bg-white/90"
                  onClick={() => {
                    sessionRef.current?.confirmHotseat();
                  }}
                  variant="outline"
                >
                  {labels.revealHandAction}
                </Button>
              </div>
            ) : null}

            {viewer && !matchResult ? (
              <TurnHint
                text={refusal ?? turnHint()}
                tone={refusal ? 'refused' : 'info'}
              />
            ) : null}

            {viewer?.visibleCards.length ? (
              <section aria-labelledby="hand-heading">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <h3
                    id="hand-heading"
                    className="text-sm font-semibold uppercase tracking-[0.18em] text-white/70"
                  >
                    {labels.handTitle}
                  </h3>
                  <p className="text-sm text-white/70">
                    {viewer.displayName} · {viewer.visibleCards.length}{' '}
                    {labels.cardsLabel}
                  </p>
                </div>
                <PlayerHand
                  aria-label={labels.handTitle}
                  className={responsiveHandClassName}
                  curve={2}
                  hoverLift={10}
                  overlap={10}
                  spreadDegrees={6}
                >
                  {viewer.visibleCards.map((card) => renderCard(card, 'hand'))}
                </PlayerHand>
              </section>
            ) : null}

            {playersWithLaidCards.length > 0 ? (
              <section>
                <h3 className="text-sm font-semibold uppercase tracking-[0.18em] text-white/70">
                  {labels.laidCardsTitle}
                </h3>
                <div className="mt-3 flex flex-wrap gap-x-8 gap-y-4">
                  {playersWithLaidCards.flatMap((player) =>
                    player.laidGroups.map((group, index) => (
                      <div key={`${player.playerId}-${index}`}>
                        <p className="text-sm text-white/80">
                          {player.displayName}: {group.label}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {group.cards.map((card) => renderCard(card, 'laid'))}
                        </div>
                      </div>
                    )),
                  )}
                </div>
              </section>
            ) : null}

            <RecentMoves
              moves={describeRecentMoves(snapshot.history, view.players)}
              title={labels.recentMovesTitle}
            />
          </div>
        }
        aside={
          view.phaseOrder.length > 1 ? (
            <div>
              <h3 className="text-sm font-semibold text-white">
                {labels.phaseOrderTitle}
              </h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {view.phaseOrder.map((phaseLabel, index) => (
                  <Badge
                    key={`${phaseLabel}-${index}`}
                    className="border-white/18 bg-white/10 text-white hover:bg-white/10"
                    variant="outline"
                  >
                    {phaseLabel}
                  </Badge>
                ))}
              </div>
            </div>
          ) : undefined
        }
        title={labels.title}
      />
      <HowToPlay rules={labels.rules} title={labels.rulesTitle} />
      <details className="mt-2">
        <summary className="flex min-h-11 w-fit cursor-pointer items-center font-semibold text-zinc-950 underline underline-offset-4 dark:text-zinc-50">
          {labels.configureTitle}
        </summary>
        <div className="mt-2">
          <Phase10Configurator
            config={draftConfig}
            labels={labels}
            onChange={setDraftConfig}
            onStart={() => {
              setActiveConfig({
                phases: clonePhase10Phases(draftConfig.phases),
                presetId: draftConfig.presetId,
              });
              // The table is above the form that was just submitted.
              tableRef.current?.scrollIntoView?.();
            }}
          />
        </div>
      </details>
    </div>
  );
}
