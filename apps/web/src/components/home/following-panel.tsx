import { ArrowRight } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { apiAsVisitor } from '@/lib/api/client';
import { FollowedHorseStatus } from './followed-horse-status';

const HORSES = 4;

/**
 * The horses a signed-in visitor follows, each with how it is doing in the live ride or where it
 * rides next. Nothing for a signed-out visitor, or when the API can't say.
 */
export async function FollowingPanel() {
  const api = await apiAsVisitor();
  const { data } = await api.GET('/me/follows').catch(() => ({ data: undefined }));
  if (!data) return null;
  const [t, locale] = await Promise.all([getTranslations('home'), getLocale() as Promise<Locale>]);
  const horses = data.horses.slice(0, HORSES);
  return (
    <section aria-labelledby="home-following" className="min-w-0 rounded-[10px] border bg-card">
      <div className="flex items-center justify-between gap-3.5 border-b px-[18px] py-3.5">
        <h2 id="home-following" className="text-[22px] font-bold">
          {t('following')}
        </h2>
        <Link
          href="/account"
          className="inline-flex items-center gap-1 text-[14px] font-bold text-link hover:underline"
        >
          {t('manage')}
          <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
        </Link>
      </div>
      {horses.length === 0 ? (
        <div className="grid justify-items-center gap-2.5 px-[18px] py-8 text-center text-muted-foreground">
          <b className="text-[16px] text-foreground">{t('notFollowing')}</b>
          {t('followHint')}
          <Link
            href="/horses"
            className="inline-flex h-8 items-center rounded-md border px-3 text-[13.5px] font-bold text-foreground hover:bg-accent"
          >
            {t('horses')}
          </Link>
        </div>
      ) : (
        <ul>
          {horses.map((horse) => (
            <li key={horse.id} className="border-t first:border-t-0">
              <Link
                href={`/horses/${horse.id}`}
                className="grid gap-0.5 px-[18px] py-3 hover:bg-accent"
              >
                <b className="font-semibold">{horse.name[locale]}</b>
                <span className="text-[13.5px] text-muted-foreground">
                  <FollowedHorseStatus
                    horseId={horse.id}
                    otherwise={
                      horse.next ? t('next', { event: horse.next.name[locale] }) : t('noUpcoming')
                    }
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
