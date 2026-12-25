import { isGithubPagesBuild } from '@moritzbrantner/app-pack';

import { AuthNavigation } from '@/components/auth-navigation';
import { GroupedNavigationMenu } from '@/components/grouped-navigation-menu';
import { NavigationHotkeysTrigger } from '@/components/navigation-hotkeys-trigger';
import { NavigationPreferences } from '@/components/navigation-preferences';
import { NotificationBell } from '@/components/notification-bell';
import { ProfileMenu } from '@/components/profile-menu';
import { LocalizedLink } from '@/i18n/server-link';
import type { AppLocale } from '@/i18n/routing';
import type { AppSession } from '@/src/auth';
import { getPermissionSetForRole } from '@/src/domain/authorization/service';
import type { NotificationPreview } from '@/src/domain/notifications/use-cases';
import { getFoundationFeatureAvailabilityMap } from '@/src/foundation/features/access';
import { createTranslator } from '@/src/i18n/messages';
import {
  formatAppHotkey,
  getVisibleAppPages,
} from '@/src/navigation/app-routes';
import { buildNavigationCategories } from '@/src/navigation/navigation-categories';
import { buildPublicProfilePath } from '@/src/profile/tags';

/** Every other page needs the server that a GitHub Pages export does not have. */
const staticSitePageKeys = new Set(['home', 'uno', 'phase10', 'about']);

type NavigationBarProps = {
  locale: AppLocale;
  siteName: string;
  session?: AppSession | null;
  notificationCenter?: NotificationPreview | null;
};

function getHotkeyGroupLabel(
  category: 'discover' | 'workspace' | 'admin' | undefined,
  t: ReturnType<typeof createTranslator>,
) {
  if (category === 'discover') {
    return t('categories.discover');
  }

  if (category === 'workspace') {
    return t('categories.workspace');
  }

  if (category === 'admin') {
    return t('categories.admin');
  }

  return t('hotkeys.accountGroup');
}

export async function NavigationBar({
  locale,
  siteName,
  session,
  notificationCenter,
}: NavigationBarProps) {
  const t = createTranslator(locale, 'NavigationBar');
  // Resolve the same dynamic permissions and feature overrides the route
  // guards enforce, so the menus and the shortcut palette only offer
  // reachable pages.
  const [permissionSet, featureStateByKey] = await Promise.all([
    getPermissionSetForRole(session?.user?.role),
    getFoundationFeatureAvailabilityMap(session?.user),
  ]);
  const access = {
    isAuthenticated: Boolean(session?.user?.id),
    role: session?.user?.role,
    permissionSet,
    featureStateByKey,
  };
  const visiblePages = getVisibleAppPages(access).filter(
    (page) => !isGithubPagesBuild || staticSitePageKeys.has(page.key),
  );
  const hotkeyItems = visiblePages.map((page) => {
    const label = t(page.translationKey);
    const groupLabel = getHotkeyGroupLabel(page.navigationCategory, t);
    const hotkeyLabel = formatAppHotkey(page.hotkey);

    return {
      key: page.key,
      href: page.href,
      label,
      groupLabel,
      hotkey: page.hotkey,
      hotkeyLabel,
      searchText:
        `${groupLabel} ${label} ${page.hotkey.join(' ')} ${hotkeyLabel}`.toLowerCase(),
    };
  });
  const hotkeyLabels = {
    button: t('hotkeys.button'),
    title: t('hotkeys.title'),
    description: t('hotkeys.description'),
    searchPlaceholder: t('hotkeys.searchPlaceholder'),
    empty: t('hotkeys.empty'),
  };

  const hotkeys = (
    <NavigationHotkeysTrigger items={hotkeyItems} labels={hotkeyLabels} />
  );

  if (isGithubPagesBuild) {
    return (
      <header className={`sticky top-0 ${headerClassName}`}>
        <nav className="mx-auto flex min-h-16 w-full max-w-[90rem] items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          <SiteLink locale={locale} siteName={siteName} />
          <div className="flex shrink-0 items-center gap-4 sm:gap-5">
            <GameLinks locale={locale} />
            {hotkeys}
          </div>
        </nav>
      </header>
    );
  }

  const canOpen = (pageKey: string) =>
    visiblePages.some((page) => page.key === pageKey);
  const categories = buildNavigationCategories(access).map((category) => ({
    key: category.key,
    label: t(`categories.${category.key}`),
    links: category.links.map((link) => ({
      href: link.href,
      label: t(link.translationKey),
      hotkey: formatAppHotkey(link.hotkey),
      prefetch: link.prefetch,
    })),
  }));

  return (
    // Two rows would cover too much of a phone, so only wide screens keep them in view.
    <header className={`relative xl:sticky xl:top-0 ${headerClassName}`}>
      <nav className="relative mx-auto grid min-h-16 w-full max-w-[90rem] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-2 sm:px-6 lg:px-8 xl:grid-cols-[auto_minmax(0,1fr)_auto]">
        <SiteLink locale={locale} siteName={siteName} hideNameOnPhones />
        <div className="col-span-2 row-start-2 min-w-0 xl:col-span-1 xl:col-start-2 xl:row-start-1">
          <GroupedNavigationMenu categories={categories} />
        </div>
        <div className="flex items-center gap-2 justify-self-end xl:col-start-3">
          {session?.user?.id ? (
            <>
              {canOpen('notifications') ? (
                <NotificationBell
                  items={notificationCenter?.items ?? []}
                  unreadCount={notificationCenter?.unreadCount ?? 0}
                />
              ) : null}
              <ProfileMenu
                locale={locale}
                profileHref={
                  session.user.tag
                    ? buildPublicProfilePath(session.user.tag)
                    : '/profile'
                }
                settingsHref="/settings"
                imageUrl={session.user.image ?? null}
                displayName={session.user.name ?? 'User'}
                labels={{
                  profile: t('menu.profile'),
                  settings: t('menu.settings'),
                  logout: t('menu.logout'),
                  openMenu: t('menu.openMenu'),
                }}
              />
            </>
          ) : (
            <AuthNavigation
              locale={locale}
              canRegister={canOpen('register')}
              labels={{
                login: t('auth.login'),
                register: t('auth.register'),
              }}
            />
          )}
          {hotkeys}
          <NavigationPreferences />
        </div>
      </nav>
    </header>
  );
}

const headerClassName =
  'z-40 border-b border-zinc-200/80 bg-white/88 backdrop-blur-xl dark:border-white/8 dark:bg-zinc-950/88';

function SiteLink({
  locale,
  siteName,
  hideNameOnPhones = false,
}: {
  locale: AppLocale;
  siteName: string;
  hideNameOnPhones?: boolean;
}) {
  return (
    <LocalizedLink
      href="/"
      locale={locale}
      className="flex min-h-11 min-w-0 items-center gap-3 text-zinc-950 dark:text-zinc-50"
    >
      <span
        aria-hidden="true"
        className="grid size-8 shrink-0 place-items-center rounded-lg border border-zinc-300 bg-zinc-950 text-sm font-black text-white shadow-sm dark:border-white/14 dark:bg-white dark:text-zinc-950"
      >
        C
      </span>
      <span
        className={`${hideNameOnPhones ? 'max-sm:sr-only' : ''} truncate text-sm font-semibold tracking-[-0.01em] sm:text-base`}
      >
        {siteName}
      </span>
    </LocalizedLink>
  );
}

function GameLinks({ locale }: { locale: AppLocale }) {
  const labels =
    locale === 'de'
      ? { games: 'Spiele', phase10: 'Phase 10', uno: 'UNO' }
      : { games: 'Games', phase10: 'Phase 10', uno: 'UNO' };
  const links = [
    { href: '/', label: labels.games },
    { href: '/uno', label: labels.uno },
    { href: '/phase-10', label: labels.phase10 },
  ] as const;

  return (
    <div
      className="flex shrink-0 items-center gap-4 sm:gap-5"
      aria-label={labels.games}
    >
      {links.map((link) => (
        <LocalizedLink
          key={link.href}
          href={link.href}
          locale={locale}
          // On phones, the site name next to it is the link to the games.
          className={`${link.href === '/' ? 'hidden sm:inline-flex' : 'inline-flex'} min-h-11 items-center whitespace-nowrap text-sm font-medium text-zinc-600 transition hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white`}
        >
          {link.label}
        </LocalizedLink>
      ))}
    </div>
  );
}
