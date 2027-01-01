import type { UnoCard, UnoCardKind, UnoColor } from '@repo/game-uno';

export type UnoActionCardKind = Exclude<UnoCardKind, 'number'>;
export type UnoColoredActionKind = Exclude<
  UnoActionCardKind,
  'wild' | 'wild-draw-four'
>;

/** The words a page needs to name UNO cards and to print their faces. */
export type UnoCardText = {
  /** The short word printed on an action card. */
  cardFace: Record<UnoActionCardKind, string>;
  cardNames: {
    /** The name of a coloured card, from `{color}` and `{symbol}`. */
    colored: string;
    wild: string;
    wildDrawFour: string;
  };
  colors: Record<UnoColor, string>;
  /** What a coloured action card is called in a sentence. */
  symbols: Record<UnoColoredActionKind, string>;
};

/**
 * The name of a card in the language of `text`. The `label` a card carries is
 * English and belongs to the stored match, so pages do not show it.
 */
export function unoCardName(
  card: Pick<UnoCard, 'color' | 'kind' | 'value'>,
  text: UnoCardText,
) {
  if (card.kind === 'wild-draw-four') {
    return text.cardNames.wildDrawFour;
  }

  if (card.kind === 'wild' || card.color === 'wild') {
    return text.cardNames.wild;
  }

  return text.cardNames.colored
    .replace('{color}', text.colors[card.color])
    .replace(
      '{symbol}',
      card.kind === 'number'
        ? String(card.value ?? '?')
        : text.symbols[card.kind],
    );
}
