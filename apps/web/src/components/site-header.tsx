import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Suspense } from 'react';
import { LanguageLinks, LanguageSwitch } from './language-switch';
import { Logo } from './logo';
import { NotificationBell } from './notifications/bell';
import { ThemeToggle } from './theme-toggle';
import { UserMenu } from './user-menu';

const SECTIONS = [
  { key: 'events', href: '/calendar' },
  { key: 'riders', href: '/riders' },
  { key: 'horses', href: '/horses' },
  { key: 'market', href: '/market' },
] as const;

export function SiteHeader() {
  const t = useTranslations('header');
  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
      {/* Below 900px the sections drop to their own row, which scrolls sideways (as in the prototype). */}
      <div className="mx-auto flex h-15 max-w-[1440px] items-center gap-8 px-7 max-[900px]:h-auto max-[900px]:flex-wrap max-[900px]:gap-x-3.5 max-[900px]:gap-y-0 max-[900px]:px-3.5 max-[900px]:pt-2.5">
        <Link href="/" className="shrink-0">
          <Logo />
        </Link>
        <nav
          aria-label={t('main')}
          className="flex h-full items-center gap-6 [scrollbar-width:none] max-[900px]:order-3 max-[900px]:h-11 max-[900px]:w-full max-[900px]:overflow-x-auto"
        >
          {SECTIONS.map(({ key, href }) => (
            <Link
              key={key}
              href={href}
              className="shrink-0 whitespace-nowrap text-[15px] font-semibold text-muted-foreground hover:text-foreground"
            >
              {t(key)}
            </Link>
          ))}
        </nav>
        <div className="ms-auto flex items-center gap-2">
          <Suspense fallback={<LanguageLinks />}>
            <LanguageSwitch />
          </Suspense>
          <ThemeToggle />
          <NotificationBell />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
