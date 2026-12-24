import type { UnoCard, UnoCardKind, UnoColor } from './types.ts';

export const COLORS: readonly UnoColor[] = ['red', 'yellow', 'green', 'blue'];

function createCard(
  color: UnoColor | 'wild',
  kind: UnoCardKind,
  occurrence: number,
  value?: number,
): UnoCard {
  const valueLabel = kind === 'number' ? `${value}` : kind;
  const label =
    color === 'wild' ? kind.replace(/-/g, ' ') : `${color} ${valueLabel}`;

  return {
    color,
    id: `${color}-${kind}-${valueLabel}-${occurrence}`,
    kind,
    label: label.replace(/\b\w/g, (character) => character.toUpperCase()),
    value,
  };
}

export function createDeck(): UnoCard[] {
  const deck: UnoCard[] = [];

  for (const color of COLORS) {
    deck.push(createCard(color, 'number', 0, 0));

    for (let value = 1; value <= 9; value += 1) {
      deck.push(createCard(color, 'number', 0, value));
      deck.push(createCard(color, 'number', 1, value));
    }

    for (const kind of ['skip', 'reverse', 'draw-two'] as const) {
      deck.push(createCard(color, kind, 0));
      deck.push(createCard(color, kind, 1));
    }
  }

  for (let occurrence = 0; occurrence < 4; occurrence += 1) {
    deck.push(createCard('wild', 'wild', occurrence));
    deck.push(createCard('wild', 'wild-draw-four', occurrence));
  }

  return deck;
}
