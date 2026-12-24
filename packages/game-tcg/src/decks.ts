import { tcgCardCatalog, tcgCardCatalogById } from './cards.ts';
import type {
  TcgCard,
  TcgCollection,
  TcgDeckList,
  TcgDeckValidation,
} from './types.ts';

export const TCG_DECK_SIZE = 60;
export const TCG_MAX_COPIES_PER_CARD = 3;

export function createDefaultTcgCollection(
  copiesPerCard = TCG_MAX_COPIES_PER_CARD,
): TcgCollection {
  return Object.fromEntries(
    tcgCardCatalog.map((card) => [card.id, copiesPerCard]),
  );
}

export function countTcgDeckCards(
  deckList: TcgDeckList,
): Record<string, number> {
  const counts: Record<string, number> = {};

  for (const cardId of deckList) {
    counts[cardId] = (counts[cardId] ?? 0) + 1;
  }

  return counts;
}

export function validateTcgDeck(
  deckList: TcgDeckList,
  collection: TcgCollection = createDefaultTcgCollection(),
): TcgDeckValidation {
  const copyCounts = countTcgDeckCards(deckList);
  const errors: string[] = [];
  const missingCards: Record<string, number> = {};
  const unknownCardIds = Object.keys(copyCounts).filter(
    (cardId) => !tcgCardCatalogById.has(cardId),
  );

  if (deckList.length !== TCG_DECK_SIZE) {
    errors.push(`A TCG deck must contain exactly ${TCG_DECK_SIZE} cards.`);
  }

  for (const [cardId, count] of Object.entries(copyCounts)) {
    if (count > TCG_MAX_COPIES_PER_CARD) {
      errors.push(`${cardId} has more than ${TCG_MAX_COPIES_PER_CARD} copies.`);
    }

    const ownedCount = collection[cardId] ?? 0;

    if (count > ownedCount) {
      missingCards[cardId] = count - ownedCount;
      errors.push(
        `${cardId} needs ${count} copies, but the collection only has ${ownedCount}.`,
      );
    }
  }

  if (unknownCardIds.length > 0) {
    errors.push(`Unknown TCG card ids: ${unknownCardIds.join(', ')}.`);
  }

  return {
    copyCounts,
    deckSize: deckList.length,
    errors,
    missingCards,
    unknownCardIds,
    valid: errors.length === 0,
  };
}

export function createTcgDeckFromList(
  deckList: TcgDeckList,
): readonly TcgCard[] {
  const copyCounts: Record<string, number> = {};

  return deckList.map((cardId) => {
    const card = tcgCardCatalogById.get(cardId);

    if (!card) {
      throw new Error(`Unknown TCG card id: ${cardId}`);
    }

    const copyNumber = (copyCounts[cardId] ?? 0) + 1;
    copyCounts[cardId] = copyNumber;

    return {
      ...card,
      catalogId: card.id,
      id: `${card.id}-${copyNumber}`,
    };
  });
}

export function createStarterTcgDeckList(): TcgDeckList {
  const cardIds = [
    'ember-scout',
    'ember-adept',
    'ember-spark',
    'ember-surge',
    'tide-scout',
    'tide-adept',
    'tide-spark',
    'tide-surge',
    'grove-scout',
    'grove-guard',
    'grove-spark',
    'grove-surge',
    'storm-scout',
    'storm-raider',
    'storm-spark',
    'storm-surge',
    'sun-scout',
    'sun-guard',
    'sun-spark',
    'sun-surge',
  ];

  return cardIds.flatMap((cardId) => [cardId, cardId, cardId]);
}

export function summarizeTcgDeck(deckList: TcgDeckList): ReadonlyArray<{
  card: TcgCard;
  count: number;
}> {
  return Object.entries(countTcgDeckCards(deckList))
    .map(([cardId, count]) => {
      const card = tcgCardCatalogById.get(cardId);
      return card ? { card, count } : null;
    })
    .filter((entry): entry is { card: TcgCard; count: number } =>
      Boolean(entry),
    )
    .sort(
      (left, right) =>
        left.card.cost - right.card.cost ||
        left.card.label.localeCompare(right.card.label),
    );
}
