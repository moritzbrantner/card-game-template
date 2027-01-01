// @vitest-environment jsdom

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createUnoGameText } from '@/apps/showcase/pages/game-text';
import {
  HiddenUnoCardStack,
  UnoCardVisual,
  UnoHandPreview,
} from '@/components/uno-card-visuals';

const english = createUnoGameText('en');
const german = createUnoGameText('de');

describe('UNO card visuals', () => {
  it('renders UNO cards as dedicated full-face surfaces', () => {
    render(
      <UnoCardVisual
        card={{
          color: 'red',
          id: 'red-8',
          kind: 'number',
          label: 'Red 8',
          value: 8,
        }}
        text={english}
        variant="compact"
      />,
    );

    const card = screen.getByRole('img', { name: 'Red 8' });

    expect(card.getAttribute('data-uno-card')).toBe('');
    expect(card.getAttribute('data-card-variant')).toBe('compact');
    expect(card.querySelector('[data-uno-card-face]')).toBeTruthy();
    expect(card.querySelector('.mb-playing-card__frame')).toBeNull();
    expect(card.textContent).toContain('8');
  });

  it('names a card and prints its face in the language of the page, not of the stored label', () => {
    render(
      <UnoCardVisual
        card={{
          color: 'green',
          id: 'green-skip',
          kind: 'skip',
          label: 'Green Skip',
        }}
        text={german}
      />,
    );

    const card = screen.getByRole('img', { name: 'Grün Aussetzen' });

    expect(card.textContent).toContain('Aussetzen');
    expect(card.textContent).not.toMatch(/skip/i);
  });

  it('uses the same self-contained card shell for hidden UNO cards', () => {
    const { container } = render(
      <HiddenUnoCardStack
        backText="Karten"
        cardCount={3}
        compact
        countLabel="3 Karten"
        label="Nachziehstapel"
      />,
    );

    expect(screen.getByLabelText('Nachziehstapel: 3 Karten')).toBeTruthy();

    const backs = container.querySelectorAll('[data-uno-card-back]');

    expect(backs).toHaveLength(3);
    for (const back of backs) {
      expect(back.querySelector('[data-uno-card-face]')).toBeTruthy();
      expect(back.querySelector('.mb-playing-card__frame')).toBeNull();
      expect(back.textContent).toContain('Karten');
    }
  });

  it('renders wrapped hands without the wide fanned hand scroller', () => {
    const { container } = render(
      <UnoHandPreview
        hiddenCount={0}
        layout="wrap"
        text={{
          backText: 'Cards',
          card: english,
          hiddenCount: '0 hidden cards',
          hiddenHandLabel: 'Alice hidden hand',
          visibleHandLabel: 'Alice visible hand',
        }}
        visibleCards={[
          {
            color: 'red',
            id: 'red-5',
            kind: 'number',
            label: 'Red 5',
            value: 5,
          },
          {
            color: 'green',
            id: 'green-7',
            kind: 'number',
            label: 'Green 7',
            value: 7,
          },
        ]}
      />,
    );

    expect(
      screen.getByRole('group', { name: 'Alice visible hand' }),
    ).toBeTruthy();
    expect(container.querySelector('[data-player-hand]')).toBeNull();
    expect(screen.getByLabelText('Red 5')).toBeTruthy();
    expect(screen.getByLabelText('Green 7')).toBeTruthy();
  });
});
