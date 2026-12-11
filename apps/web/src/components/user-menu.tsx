'use client';

import { CalendarCog, Flag, LogIn, LogOut, ShieldCheck, UserRound, Heart } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Link, useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';
import { formatPhone } from '@/lib/phone';
import { hasRole } from '@/lib/roles';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((part) => /^\p{L}/u.test(part)) // an account named after its number has no initials
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');

/**
 * Sign in, or the signed-in visitor's menu. The session is read in the browser, so every page
 * stays prerendered and nothing needs an account to be browsed.
 */
export function UserMenu() {
  const t = useTranslations('header');
  const router = useRouter();
  const { data, isPending } = authClient.useSession();

  if (isPending) return <span aria-hidden="true" className="size-9" />;
  if (!data) {
    return (
      <Link
        href="/sign-in"
        className="flex h-9 items-center gap-2 rounded-md bg-primary px-3.5 text-sm font-bold text-primary-foreground hover:bg-[#B02E25] max-[440px]:px-2.5"
      >
        {/* On a phone the header keeps one row: the icon stands in for the words. */}
        <LogIn aria-hidden="true" className="size-4 min-[441px]:hidden" />
        <span className="max-[440px]:sr-only">{t('signIn')}</span>
      </Link>
    );
  }

  const { name, email, phoneNumber } = data.user;
  // Accounts made with a phone number carry a placeholder email; show the number instead.
  const contact = phoneNumber ? formatPhone(phoneNumber) : email;
  // Until they choose one, such accounts are named after their number.
  const shownName = phoneNumber && name === phoneNumber ? formatPhone(name) : name;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
        {/* Named by this text, not aria-label: the initials shown are decoration. */}
        <span className="sr-only">{t('accountMenu', { name: shownName })}</span>
        <Avatar aria-hidden="true" className="size-9">
          <AvatarFallback className="bg-indigo font-bold text-white">
            {initials(name) || <UserRound aria-hidden="true" className="size-4" />}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuLabel className="grid gap-0.5">
          {/* A name may be in Latin letters, or be the number itself: keep it in its own direction. */}
          <bdi className="font-bold">{shownName}</bdi>
          <span dir="ltr" className="text-start text-xs font-normal text-muted-foreground">
            {contact}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/account">
            <Heart aria-hidden="true" />
            {t('account')}
          </Link>
        </DropdownMenuItem>
        {hasRole(data.user.role, 'organiser') && (
          <DropdownMenuItem asChild>
            <Link href="/organiser">
              <CalendarCog aria-hidden="true" />
              {t('organiserArea')}
            </Link>
          </DropdownMenuItem>
        )}
        {hasRole(data.user.role, 'official') && (
          <DropdownMenuItem asChild>
            <Link href="/officials">
              <Flag aria-hidden="true" />
              {t('officialArea')}
            </Link>
          </DropdownMenuItem>
        )}
        {hasRole(data.user.role, 'admin') && (
          <DropdownMenuItem asChild>
            <Link href="/admin">
              <ShieldCheck aria-hidden="true" />
              {t('admin')}
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onSelect={async () => {
            await authClient.signOut();
            router.refresh();
          }}
        >
          <LogOut aria-hidden="true" />
          {t('signOut')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
