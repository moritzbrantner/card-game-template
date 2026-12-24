import type { AppLocale } from '@moritzbrantner/app-pack';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@moritzbrantner/ui';

import { repositoryUrl } from '@/apps/showcase/repository';
import { createTranslator } from '@/src/i18n/messages';

export default async function AboutPage({ locale }: { locale: AppLocale }) {
  const t = createTranslator(locale, 'AboutPage');

  return (
    <Card className="mx-auto max-w-2xl">
      <CardHeader>
        <CardTitle>
          <h1>{t('title')}</h1>
        </CardTitle>
        <CardDescription>{t('description')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm text-zinc-700 dark:text-zinc-300">
        <p>{t('paragraphOne')}</p>
        <p>{t('paragraphTwo')}</p>
        <p>
          <a
            href={repositoryUrl}
            className="inline-flex min-h-11 items-center font-semibold text-zinc-950 underline underline-offset-4 dark:text-zinc-50"
          >
            {t('sourceAction')}
          </a>
        </p>
      </CardContent>
    </Card>
  );
}
