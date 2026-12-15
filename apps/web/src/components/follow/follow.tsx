import { Heart } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import type { FollowKind } from '@/app/[locale]/account/actions';
import { Link } from '@/i18n/navigation';
import { apiAsVisitor } from '@/lib/api/client';
import { FollowButton, followStyle } from './follow-button';

/**
 * Follow, for an event, horse or rider page. A signed-out visitor is sent to sign in and back
 * to `path`, to press it again.
 */
export async function Follow({ kind, id, path }: { kind: FollowKind; id: string; path: string }) {
  const api = await apiAsVisitor();
  const { data, response } = await api
    .GET('/me/follows/{kind}/{id}', { params: { path: { kind, id } } })
    .catch(() => ({ data: undefined, response: undefined }));
  if (data) return <FollowButton kind={kind} id={id} following={data.following} />;
  // Any other answer: the API is unreachable or unwell; leave the button out.
  if (response?.status !== 401) return null;
  const t = await getTranslations('follow');
  return (
    // Not fetched ahead, like the header's Sign in link: the sign-in page's code is large.
    <Link
      href={{ pathname: '/sign-in', query: { next: path } }}
      prefetch={false}
      className={followStyle}
    >
      <Heart aria-hidden="true" className="size-4" />
      {t('follow')}
    </Link>
  );
}
