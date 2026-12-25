// @vitest-environment jsdom

import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

vi.mock('@/components/navigation-bar', () => ({ NavigationBar: () => null }));

import { LocaleShell } from '@/components/locale-shell';

it('shows the active site announcements above the page', () => {
  render(
    <LocaleShell
      locale="de"
      siteName="Test"
      announcements={[
        { id: '1', title: 'Wartung', body: 'Heute um 22 Uhr.', href: null },
        { id: '2', title: 'Neu', body: 'Turniere.', href: '/changelog' },
      ]}
    >
      <p>Seite</p>
    </LocaleShell>,
  );

  const page = screen.getByText('Seite');
  expect(
    screen.getByText('Wartung').compareDocumentPosition(page) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    screen.getByRole('link', { name: /Turniere/ }).getAttribute('href'),
  ).toBe('/de/changelog');
});
