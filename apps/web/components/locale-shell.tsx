import type { ReactNode } from 'react';

import { NavigationBar } from '@/components/navigation-bar';
import { SiteAnnouncementBanner } from '@/components/site-announcement-banner';
import type { AppLocale } from '@/i18n/routing';
import type { AppSession } from '@/src/auth';
import type { NotificationPreview } from '@/src/domain/notifications/use-cases';

type LocaleShellProps = {
  children: ReactNode;
  locale: AppLocale;
  siteName: string;
  session?: AppSession | null;
  notificationCenter?: NotificationPreview | null;
  announcements?: Array<{
    id: string;
    title: string;
    body: string;
    href: string | null;
  }>;
  analyticsEnabled?: boolean;
};

export function LocaleShell({
  children,
  locale,
  siteName,
  session,
  notificationCenter,
  announcements = [],
}: LocaleShellProps) {
  return (
    <>
      <NavigationBar
        locale={locale}
        siteName={siteName}
        session={session}
        notificationCenter={notificationCenter}
      />
      <main className="app-shell mx-auto min-h-[calc(100vh-4rem)] w-full max-w-[90rem] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {announcements.length > 0 ? (
          <div className="mb-6 grid gap-3">
            {announcements.map((announcement) => (
              <SiteAnnouncementBanner
                key={announcement.id}
                announcement={announcement}
                locale={locale}
              />
            ))}
          </div>
        ) : null}
        {children}
      </main>
    </>
  );
}
