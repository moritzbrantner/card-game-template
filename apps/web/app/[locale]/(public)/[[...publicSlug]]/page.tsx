import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

import { routing } from '@/i18n/routing';
import { I18nProvider } from '@/src/i18n';
import { getMessages } from '@/src/i18n/messages';
import { isPublicPageRedirectResult } from '@/src/app-config/contracts';
import { loadActiveApp } from '@/src/app-config/load-active-app';
import {
  generatePublicRouteParams,
  resolveEnabledPublicRoute,
} from '@/src/app-config/public-route-resolver';
import { resolveLocale } from '@/src/server/page-guards';

export function generateStaticParams() {
  return generatePublicRouteParams(routing.locales, loadActiveApp());
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; publicSlug?: string[] }>;
}): Promise<Metadata> {
  const { locale: rawLocale, publicSlug } = await params;
  const locale = resolveLocale(rawLocale);
  const manifest = loadActiveApp();
  const resolvedRoute = resolveEnabledPublicRoute(manifest, publicSlug);

  if (!resolvedRoute) {
    return {};
  }

  if (resolvedRoute.page.generateMetadata) {
    return resolvedRoute.page.generateMetadata({
      locale,
      pageId: resolvedRoute.page.id,
      matchedSlug: resolvedRoute.matchedSlug,
      pathname: resolvedRoute.pathname,
    });
  }

  // Name the tab after the page, using the heading the page itself shows.
  const { namespace } = resolvedRoute.page;
  const pageMessages = getMessages(locale, [namespace])[namespace];

  return {
    ...(typeof pageMessages?.title === 'string'
      ? { title: pageMessages.title }
      : {}),
    ...(typeof pageMessages?.description === 'string'
      ? { description: pageMessages.description }
      : {}),
  };
}

export default async function PublicPageResolver({
  params,
}: {
  params: Promise<{ locale: string; publicSlug?: string[] }>;
}) {
  const { locale: rawLocale, publicSlug } = await params;
  const locale = resolveLocale(rawLocale);
  const manifest = loadActiveApp();
  const resolvedRoute = resolveEnabledPublicRoute(manifest, publicSlug);

  if (!resolvedRoute) {
    notFound();
  }

  const pageMessages = getMessages(locale, [resolvedRoute.page.namespace]);
  const renderedPage = await resolvedRoute.page.render({
    locale,
    pageId: resolvedRoute.page.id,
    matchedSlug: resolvedRoute.matchedSlug,
    pathname: resolvedRoute.pathname,
  });

  if (isPublicPageRedirectResult(renderedPage)) {
    redirect(renderedPage.href);
  }

  return (
    <I18nProvider locale={locale} messages={pageMessages}>
      {renderedPage}
    </I18nProvider>
  );
}
