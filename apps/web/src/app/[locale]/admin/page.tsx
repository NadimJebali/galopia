import { Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import Form from 'next/form';
import { Suspense } from 'react';
import { AccessNotice } from '@/components/access-notice';
import { control, fieldLabel, primaryButton } from '@/components/organiser/styles';
import { apiAsVisitor } from '@/lib/api/client';
import { requireRole } from '@/lib/api/session';
import { OrganiserButton } from './role-button';

export default function AdminPage({ searchParams }: PageProps<'/[locale]/admin'>) {
  const t = useTranslations('organiser');
  return (
    <main className="mx-auto w-full max-w-[960px] flex-1 px-7 pt-[22px] pb-12 max-[900px]:px-3.5">
      <Suspense fallback={<p className="text-muted-foreground">{t('loading')}</p>}>
        <Accounts searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Accounts({
  searchParams,
}: {
  searchParams: PageProps<'/[locale]/admin'>['searchParams'];
}) {
  if ((await requireRole('admin')) === 'forbidden') return <AccessNotice area="admin" />;
  const [t, locale, params] = await Promise.all([
    getTranslations('admin'),
    getLocale(),
    searchParams,
  ]);
  const q = typeof params.q === 'string' ? params.q.trim() : '';
  const api = await apiAsVisitor();
  const users =
    q.length >= 2
      ? ((await api.GET('/admin/users', { params: { query: { q } } })).data ?? [])
      : null;

  return (
    <>
      <h1 className="text-[44px] leading-tight font-bold max-[900px]:text-[32px]">{t('title')}</h1>
      <p className="mt-1 text-muted-foreground">{t('intro')}</p>

      <Form
        action={`/${locale}/admin`}
        role="search"
        className="mt-6 flex flex-wrap items-end gap-3"
      >
        <div className="grid min-w-64 flex-1 gap-1.5">
          <label htmlFor="admin-q" className={fieldLabel}>
            {t('search')}
          </label>
          <input
            id="admin-q"
            name="q"
            defaultValue={q}
            placeholder={t('searchHint')}
            aria-describedby={q.length === 1 ? 'admin-q-short' : undefined}
            className={control}
          />
        </div>
        <button type="submit" className={primaryButton}>
          <Search aria-hidden="true" className="size-4" />
          {t('searchButton')}
        </button>
      </Form>
      {q.length === 1 && (
        <p id="admin-q-short" className="mt-2 text-[14px] text-muted-foreground">
          {t('tooShort')}
        </p>
      )}

      {users && users.length === 0 && (
        <p className="mt-6 text-muted-foreground">{t('noResults', { q })}</p>
      )}
      {users && users.length > 0 && (
        <ul className="mt-6 grid gap-3">
          {users.map((user) => (
            <li
              key={user.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-5 py-4"
            >
              <div className="grid gap-1">
                <bdi className="font-heading text-[19px] font-bold">{user.name}</bdi>
                <span dir="ltr" className="text-start text-[14px] text-muted-foreground">
                  {user.contact}
                </span>
                <ul aria-label={t('rolesLabel')} className="flex flex-wrap gap-1.5 pt-1">
                  {user.roles.map((role) => (
                    <li
                      key={role}
                      className="rounded-full border px-2.5 py-0.5 text-[12px] font-bold text-ink-soft"
                    >
                      {t(`roles.${role}`)}
                    </li>
                  ))}
                </ul>
              </div>
              <OrganiserButton userId={user.id} isOrganiser={user.roles.includes('organiser')} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
