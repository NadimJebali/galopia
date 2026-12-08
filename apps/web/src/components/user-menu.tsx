'use client';

import { LogIn, LogOut } from 'lucide-react';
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

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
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

  const { name, email } = data.user;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t('accountMenu', { name })}
        className="rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <Avatar className="size-9">
          <AvatarFallback className="bg-indigo font-bold text-white">
            {initials(name)}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuLabel className="grid gap-0.5">
          <span className="font-bold">{name}</span>
          <span dir="ltr" className="text-start text-xs font-normal text-muted-foreground">
            {email}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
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
