import type { AppLocale } from '@moritzbrantner/app-pack';

import { repositoryUrl } from '@/apps/showcase/repository';
import type { AppLocale as RoutingLocale } from '@/i18n/routing';
import { LocalizedLink } from '@/i18n/server-link';
import { createTranslator } from '@/src/i18n/messages';

/** Stands in for pages that only work with the game server on a static export. */
export function ServerRequiredPage({
  locale,
  title,
}: {
  locale: AppLocale;
  title: string;
}) {
  const t = createTranslator(locale, 'ServerRequiredPage');

  return (
    <section className="max-w-2xl py-6">
      <h1 className="text-3xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
        {title}
      </h1>
      <p className="mt-3 leading-7 text-zinc-600 dark:text-zinc-300">
        {t('description')}
      </p>
      <p className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 font-semibold">
        <LocalizedLink
          href="/"
          locale={locale as RoutingLocale}
          className="inline-flex min-h-11 items-center rounded-full bg-zinc-900 px-5 text-white dark:bg-zinc-50 dark:text-zinc-950"
        >
          {t('gamesAction')}
        </LocalizedLink>
        <a
          href={repositoryUrl}
          className="inline-flex min-h-11 items-center text-zinc-950 underline underline-offset-4 dark:text-zinc-50"
        >
          {t('sourceAction')}
        </a>
      </p>
    </section>
  );
}
