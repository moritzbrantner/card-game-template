import { isGithubPagesBuild } from '@moritzbrantner/app-pack';

import { NavigationHotkeysTrigger } from '@/components/navigation-hotkeys-trigger';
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
}: NavigationBarProps) {
  const labels =
    locale === 'de'
      ? { games: 'Spiele', phase10: 'Phase 10', uno: 'UNO' }
      : { games: 'Games', phase10: 'Phase 10', uno: 'UNO' };
  const t = createTranslator(locale, 'NavigationBar');
  const links = [
    { href: '/', label: labels.games },
    { href: '/uno', label: labels.uno },
    { href: '/phase-10', label: labels.phase10 },
  ] as const;
  // Resolve the same dynamic permissions and feature overrides the route
  // guards enforce, so the shortcut palette only offers reachable pages.
  const [permissionSet, featureStateByKey] = await Promise.all([
    getPermissionSetForRole(session?.user?.role),
    getFoundationFeatureAvailabilityMap(session?.user),
  ]);
  const hotkeyItems = getVisibleAppPages({
    isAuthenticated: Boolean(session?.user?.id),
    role: session?.user?.role,
    permissionSet,
    featureStateByKey,
  })
    .filter((page) => !isGithubPagesBuild || staticSitePageKeys.has(page.key))
    .map((page) => {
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

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200/80 bg-white/88 backdrop-blur-xl dark:border-white/8 dark:bg-zinc-950/88">
      <nav className="mx-auto flex min-h-16 w-full max-w-[90rem] items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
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
          <span className="truncate text-sm font-semibold tracking-[-0.01em] sm:text-base">
            {siteName}
          </span>
        </LocalizedLink>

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
          <NavigationHotkeysTrigger items={hotkeyItems} labels={hotkeyLabels} />
        </div>
      </nav>
    </header>
  );
}
