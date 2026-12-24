import type { AppLocale } from '@moritzbrantner/app-pack';

import { Phase10PageClient } from '@/apps/showcase/components/phase-10-page-client';
import { listPhase10BotAiProfiles } from '@/src/domain/game-bot-ai/service';
import { createTranslator } from '@/src/i18n/messages';

export default async function Phase10Page({ locale }: { locale: AppLocale }) {
  const t = createTranslator(locale, 'Phase10Page');
  const botAiProfiles = await listPhase10BotAiProfiles();

  return (
    <Phase10PageClient
      botAiProfiles={botAiProfiles}
      labels={{
        addPhaseAction: t('addPhaseAction'),
        addRequirementActions: {
          color: t('addRequirementActions.color'),
          run: t('addRequirementActions.run'),
          set: t('addRequirementActions.set'),
        },
        botLabel: t('botLabel'),
        cardColors: {
          blue: t('cardColors.blue'),
          green: t('cardColors.green'),
          red: t('cardColors.red'),
          skip: t('cardColors.skip'),
          wild: t('cardColors.wild'),
          yellow: t('cardColors.yellow'),
        },
        cardsLabel: t('cardsLabel'),
        configureTitle: t('configureTitle'),
        decreaseSetSizeAction: t('decreaseSetSizeAction'),
        description: t('description'),
        emptyPileLabel: t('emptyPileLabel'),
        handTitle: t('handTitle'),
        hintDiscard: t('hintDiscard'),
        hintDraw: t('hintDraw'),
        hintLayPhase: t('hintLayPhase'),
        hintPhaseLaid: t('hintPhaseLaid'),
        hotseatDescription: t('hotseatDescription'),
        hotseatTitle: t('hotseatTitle'),
        humanLabel: t('humanLabel'),
        increaseSetSizeAction: t('increaseSetSizeAction'),
        laidCardsTitle: t('laidCardsTitle'),
        legalActionsTitle: t('legalActionsTitle'),
        localModeBadge: t('localModeBadge'),
        movePhaseEarlierAction: t('movePhaseEarlierAction'),
        movePhaseLaterAction: t('movePhaseLaterAction'),
        newDealAction: t('newDealAction'),
        phaseConfiguratorDescription: t('phaseConfiguratorDescription'),
        phaseConfiguratorTitle: t('phaseConfiguratorTitle'),
        phaseLabel: t('phaseLabel'),
        phaseLaidLabel: t('phaseLaidLabel'),
        phaseOrderTitle: t('phaseOrderTitle'),
        presetNames: {
          'bot-duel': t('presetNames.botDuel'),
          'hotseat-duo': t('presetNames.hotseatDuo'),
          'mixed-table': t('presetNames.mixedTable'),
        },
        presetsTitle: t('presetsTitle'),
        recentMovesTitle: t('recentMovesTitle'),
        refusedBeforeDraw: t('refusedBeforeDraw'),
        removePhaseAction: t('removePhaseAction'),
        removeRequirementAction: t('removeRequirementAction'),
        restartAction: t('restartAction'),
        resultLost: t('resultLost'),
        resultWon: t('resultWon'),
        revealHandAction: t('revealHandAction'),
        roundLabel: t('roundLabel'),
        rules: t('rules'),
        rulesTitle: t('rulesTitle'),
        skippedLabel: t('skippedLabel'),
        startConfiguredRoundAction: t('startConfiguredRoundAction'),
        tableDiscardLabel: t('tableDiscardLabel'),
        tableDrawLabel: t('tableDrawLabel'),
        title: t('title'),
        waitingForPlayers: t('waitingForPlayers'),
      }}
    />
  );
}
