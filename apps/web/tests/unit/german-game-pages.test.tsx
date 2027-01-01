// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import Phase10Page from '@/apps/showcase/pages/phase-10-page';
import UnoPage from '@/apps/showcase/pages/uno-page';

import { ENGLISH_GAME_WORDS } from './english-game-words';

vi.mock('@/src/domain/game-bot-ai/service', async () => {
  const { getDefaultPhase10BotAiProfiles } =
    await import('@/src/domain/game-bot-ai/logic');

  return {
    listPhase10BotAiProfiles: async () => getDefaultPhase10BotAiProfiles(),
  };
});

/** Seat names come from the presets and are not game text. */
const SEAT_NAMES = /Player One|Player Two|House Bot|Table Bot/g;

function englishGameTexts() {
  const texts = [
    ...Array.from(document.body.querySelectorAll('*'), (element) =>
      Array.from(element.childNodes)
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent ?? '')
        .join(' '),
    ),
    ...Array.from(
      document.body.querySelectorAll('[aria-label]'),
      (element) => element.getAttribute('aria-label') ?? '',
    ),
  ];

  return [
    ...new Set(
      texts
        .map((text) => text.replace(SEAT_NAMES, '').trim())
        .filter((text) => ENGLISH_GAME_WORDS.test(text)),
    ),
  ];
}

function recentMoves() {
  const heading = screen.queryByRole('heading', { name: 'Letzte Züge' });

  return heading?.parentElement
    ? within(heading.parentElement)
        .getAllByRole('listitem')
        .map((item) => item.textContent ?? '')
    : [];
}

async function untilTheTableIsIdle() {
  await waitFor(() => {
    expect(
      screen.getByRole<HTMLButtonElement>('button', {
        name: 'Partie neu starten',
      }).disabled,
    ).toBe(false);
  });
}

function hand() {
  return screen.getByRole('region', { name: 'Deine Hand' });
}

afterEach(cleanup);

describe('German game pages', () => {
  it('shows a UNO-style match without English game text', async () => {
    render(await UnoPage({ locale: 'de' }));

    const leaks = new Set<string>();
    const moves = new Set<string>();

    for (let turn = 0; turn < 40; turn += 1) {
      englishGameTexts().forEach((text) => leaks.add(text));
      recentMoves().forEach((move) => moves.add(move));

      if (screen.queryByText(/gewonnen/)) {
        break;
      }

      const colorChoice = screen.queryByRole('button', { name: /wählen/ });
      const playable = within(hand())
        .getAllByRole('button')
        .find((card) => card.getAttribute('aria-disabled') !== 'true');
      const pass = screen.queryByRole('button', { name: 'Passen' });

      fireEvent.click(
        colorChoice ??
          playable ??
          pass ??
          screen.getByRole('button', { name: 'Nachziehstapel' }),
      );
      await untilTheTableIsIdle();
    }

    expect([...leaks]).toEqual([]);
    expect([...moves].some((move) => / gelegt\./.test(move))).toBe(true);
    expect([...moves].some((move) => / gezogen\./.test(move))).toBe(true);
  });

  it('shows a Phase 10-style match without English game text', async () => {
    window.history.replaceState({}, '', '/de/phase-10');
    render(await Phase10Page({ locale: 'de' }));

    const leaks = new Set<string>();
    const moves = new Set<string>();

    fireEvent.click(screen.getByText('Mitspieler oder Phasen ändern'));
    fireEvent.click(screen.getByRole('button', { name: 'Phase hinzufügen' }));
    fireEvent.click(
      screen.getAllByRole('button', { name: 'Straße hinzufügen' })[1]!,
    );
    fireEvent.click(
      screen.getAllByRole('button', { name: 'Farbe hinzufügen' })[1]!,
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Partie mit diesen Einstellungen starten',
      }),
    );

    for (let turn = 0; turn < 12; turn += 1) {
      englishGameTexts().forEach((text) => leaks.add(text));

      fireEvent.click(
        screen.getByRole('button', {
          name: turn % 2 === 0 ? 'Nachziehstapel' : 'Ablagestapel',
        }),
      );
      englishGameTexts().forEach((text) => leaks.add(text));

      const layPhase = screen.queryByRole('button', { name: /auslegen/ });

      if (layPhase) {
        fireEvent.click(layPhase);
        englishGameTexts().forEach((text) => leaks.add(text));
      }

      fireEvent.click(within(hand()).getAllByRole('button')[0]!);
      englishGameTexts().forEach((text) => leaks.add(text));
      fireEvent.click(screen.getByRole('button', { name: / ablegen/ }));

      englishGameTexts().forEach((text) => leaks.add(text));
      recentMoves().forEach((move) => moves.add(move));
    }

    expect([...leaks]).toEqual([]);
    expect([...moves].some((move) => / abgelegt\./.test(move))).toBe(true);
    expect([...moves].some((move) => / genommen\./.test(move))).toBe(true);
  });
});
