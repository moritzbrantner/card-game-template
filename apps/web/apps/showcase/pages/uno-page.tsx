import type { AppLocale } from '@moritzbrantner/app-pack';

import { UnoLocalPageClient } from '@/apps/showcase/components/uno-local-page-client';
import {
  createGameTableLabels,
  createUnoGameText,
} from '@/apps/showcase/pages/game-text';
import { createTranslator } from '@/src/i18n/messages';

export default async function UnoPage({ locale }: { locale: AppLocale }) {
  const t = createTranslator(locale, 'UnoPage');

  return (
    <UnoLocalPageClient
      labels={{
        activeColorLabel: t('activeColorLabel'),
        botLabel: t('botLabel'),
        cancelColorAction: t('wildChoiceCancel'),
        cardsLabel: t('cardsLabel'),
        description: t('description'),
        discardPileLabel: t('discardPileLabel'),
        drawPileLabel: t('drawPileLabel'),
        gameText: createUnoGameText(locale),
        handTitle: t('handTitle'),
        hintChooseColor: t('hintChooseColor'),
        hintDraw: t('hintDraw'),
        hintDrawnCard: t('hintDrawnCard'),
        hintPlay: t('hintPlay'),
        hintPlayColorOnly: t('hintPlayColorOnly'),
        humanLabel: t('humanLabel'),
        legalActionsTitle: t('legalActionsTitle'),
        localMatchLabel: t('localMatchLabel'),
        newDealAction: t('newDealAction'),
        recentMovesTitle: t('recentMovesTitle'),
        refusedColorOnly: t('refusedColorOnly'),
        refusedDrawFour: t('refusedDrawFour'),
        refusedDrawnCard: t('refusedDrawnCard'),
        refusedMatch: t('refusedMatch'),
        restartAction: t('restartAction'),
        resultLost: t('resultLost'),
        resultWon: t('resultWon'),
        rules: t('rules'),
        rulesTitle: t('rulesTitle'),
        tableLabel: t('tableLabel'),
        tableLabels: createGameTableLabels(locale),
        title: t('title'),
        turnLabel: t('turnLabel'),
        waitingForPlayers: t('waitingForPlayers'),
      }}
    />
  );
}
