import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

/** Sign in / Create account, as two pages so each has its own address. */
export function ModeSwitch({ current }: { current: 'sign-in' | 'sign-up' }) {
  const t = useTranslations('auth');
  const item = (mode: 'sign-in' | 'sign-up', label: string) => (
    <Link
      href={`/${mode}`}
      aria-current={current === mode ? 'page' : undefined}
      className={cn(
        'grid h-9 flex-1 place-items-center rounded-[5px] text-sm font-bold text-muted-foreground hover:text-foreground',
        current === mode && 'bg-foreground text-background hover:text-background',
      )}
    >
      {label}
    </Link>
  );
  return (
    <nav aria-label={t('modes')} className="flex gap-1 rounded-md border bg-background p-1">
      {item('sign-in', t('signIn'))}
      {item('sign-up', t('createAccount'))}
    </nav>
  );
}
