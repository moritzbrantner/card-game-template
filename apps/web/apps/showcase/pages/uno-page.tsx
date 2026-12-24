import type { AppLocale } from '@moritzbrantner/app-pack';

import { UnoLocalPageClient } from '@/apps/showcase/components/uno-local-page-client';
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
        colors: {
          blue: t('colors.blue'),
          green: t('colors.green'),
          red: t('colors.red'),
          yellow: t('colors.yellow'),
        },
        description: t('description'),
        discardPileLabel: t('discardPileLabel'),
        drawPileLabel: t('drawPileLabel'),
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
        symbols: {
          'draw-two': t('symbols.drawTwo'),
          reverse: t('symbols.reverse'),
          skip: t('symbols.skip'),
        },
        tableLabel: t('tableLabel'),
        title: t('title'),
        turnLabel: t('turnLabel'),
        waitingForPlayers: t('waitingForPlayers'),
      }}
    />
  );
}
