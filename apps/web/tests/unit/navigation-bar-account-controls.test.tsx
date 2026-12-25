// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AppPermissionKey } from '@/lib/authorization';
import type { AppSession } from '@/src/auth';

const { getFoundationFeatureAvailabilityMap, getPermissionSetForRole } =
  vi.hoisted(() => ({
    getFoundationFeatureAvailabilityMap: vi.fn(),
    getPermissionSetForRole: vi.fn(),
  }));

vi.mock('@/src/domain/authorization/service', () => ({
  getPermissionSetForRole,
}));
vi.mock('@/src/foundation/features/access', () => ({
  getFoundationFeatureAvailabilityMap,
}));
vi.mock('@/components/navigation-hotkeys-trigger', () => ({
  NavigationHotkeysTrigger: () => null,
}));
vi.mock('@/components/navigation-preferences', () => ({
  NavigationPreferences: () => <div>preferences</div>,
}));
vi.mock('@/components/notification-bell', () => ({
  NotificationBell: ({ unreadCount }: { unreadCount: number }) => (
    <div>{unreadCount} unread</div>
  ),
}));
vi.mock('@/components/profile-menu', () => ({
  ProfileMenu: ({
    displayName,
    profileHref,
  }: {
    displayName: string;
    profileHref: string;
  }) => <a href={profileHref}>{displayName}</a>,
}));
vi.mock('@/components/grouped-navigation-menu', () => ({
  GroupedNavigationMenu: ({
    categories,
  }: {
    categories: { key: string; links: { href: string }[] }[];
  }) => (
    <output aria-label="menu">
      {categories
        .flatMap(({ key, links }) => links.map(({ href }) => `${key}:${href}`))
        .join(' ')}
    </output>
  ),
}));

import { NavigationBar } from '@/components/navigation-bar';

const session = {
  user: { id: 'user-1', role: 'USER', name: 'Ada', tag: 'ada' },
} as unknown as AppSession;

async function renderBar(currentSession: AppSession | null) {
  render(
    await NavigationBar({
      locale: 'en',
      siteName: 'Cards',
      session: currentSession,
      notificationCenter: { items: [], unreadCount: 3 },
    }),
  );
}

describe('NavigationBar account controls', () => {
  beforeEach(() => {
    getPermissionSetForRole.mockResolvedValue(
      new Set<AppPermissionKey>(['notifications.readOwn']),
    );
    getFoundationFeatureAvailabilityMap.mockResolvedValue({});
  });

  afterEach(cleanup);

  it('offers guests to log in and register', async () => {
    getPermissionSetForRole.mockResolvedValue(new Set<AppPermissionKey>());
    await renderBar(null);

    expect(
      screen.getByRole('link', { name: 'Log in' }).getAttribute('href'),
    ).toBe('/en/login');
    expect(
      screen.getByRole('link', { name: 'Register' }).getAttribute('href'),
    ).toBe('/en/register');
    expect(screen.getByText('preferences')).toBeTruthy();
    expect(screen.queryByText('3 unread')).toBeNull();
  });

  it('gives signed-in users their profile menu and notifications', async () => {
    await renderBar(session);

    expect(screen.getByRole('link', { name: 'Ada' }).getAttribute('href')).toBe(
      '/profile/@ada',
    );
    expect(screen.getByText('3 unread')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Log in' })).toBeNull();
  });

  it('leaves out controls whose feature is switched off', async () => {
    getFoundationFeatureAvailabilityMap.mockResolvedValue({
      notifications: false,
      'account.register': false,
    });

    await renderBar(session);
    expect(screen.queryByText('3 unread')).toBeNull();
    cleanup();

    await renderBar(null);
    expect(screen.getByRole('link', { name: 'Log in' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Register' })).toBeNull();
  });

  it('lists only the pages the user may open in the menu', async () => {
    await renderBar(session);
    const userMenu = screen.getByLabelText('menu').textContent;
    expect(userMenu).toContain('discover:/uno');
    expect(userMenu).toContain('workspace:/notifications');
    expect(userMenu).not.toContain('admin:');
    cleanup();

    getPermissionSetForRole.mockResolvedValue(
      new Set<AppPermissionKey>(['admin.access']),
    );
    await renderBar(session);
    expect(screen.getByLabelText('menu').textContent).toContain('admin:/admin');
  });
});
