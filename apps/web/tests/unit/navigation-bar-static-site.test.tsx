// @vitest-environment jsdom

import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@moritzbrantner/app-pack', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@moritzbrantner/app-pack')>()),
  isGithubPagesBuild: true,
}));
vi.mock('@/src/domain/authorization/service', () => ({
  getPermissionSetForRole: vi.fn(async () => new Set()),
}));
vi.mock('@/src/foundation/features/access', () => ({
  getFoundationFeatureAvailabilityMap: vi.fn(async () => ({})),
}));
vi.mock('@/components/navigation-hotkeys-trigger', () => ({
  NavigationHotkeysTrigger: ({ items }: { items: { key: string }[] }) => (
    <output aria-label="palette">
      {items.map((item) => item.key).join(' ')}
    </output>
  ),
}));

import { NavigationBar } from '@/components/navigation-bar';

describe('NavigationBar on a static site', () => {
  it('only offers pages that work without a server', async () => {
    render(await NavigationBar({ locale: 'en', siteName: 'Cards' }));

    expect(screen.getByLabelText('palette').textContent).toBe(
      'home uno phase10 about',
    );
  });

  it('links to the games and leaves out what needs an account', async () => {
    render(await NavigationBar({ locale: 'en', siteName: 'Cards' }));

    expect(
      screen.getAllByRole('link').map((link) => link.getAttribute('href')),
    ).toEqual(['/en', '/en', '/en/uno', '/en/phase-10']);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
