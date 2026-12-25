import type { AppLocale } from '@/i18n/routing';
import { LocalizedLink } from '@/i18n/server-link';

import { buttonVariants } from '@/components/ui/button';

type AuthNavigationProps = {
  locale: AppLocale;
  canRegister: boolean;
  labels: {
    login: string;
    register: string;
  };
};

export function AuthNavigation({
  locale,
  canRegister,
  labels,
}: AuthNavigationProps) {
  return (
    <>
      <LocalizedLink
        href="/login"
        locale={locale}
        className={buttonVariants({ variant: 'ghost', size: 'sm' })}
      >
        {labels.login}
      </LocalizedLink>
      {canRegister ? (
        <LocalizedLink
          href="/register"
          locale={locale}
          // On phones, the login page has the link to register.
          className={buttonVariants({
            size: 'sm',
            className: 'max-sm:hidden!',
          })}
        >
          {labels.register}
        </LocalizedLink>
      ) : null}
    </>
  );
}
