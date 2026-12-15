'use client';

import { CalendarCog, Flag, Heart, LogIn, LogOut, ShieldCheck, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { Link, useRouter } from '@/i18n/navigation';
import { formatPhone } from '@/lib/phone';
import { hasRole } from '@/lib/roles';
import { signOut, useSession } from '@/lib/api/browser-session';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((part) => /^\p{L}/u.test(part)) // an account named after its number has no initials
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');

/** A link or button in the menu. */
const item =
  'flex items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground [&_svg]:size-4 [&_svg]:shrink-0';

/**
 * Sign in, or the signed-in visitor's menu. The session is read in the browser, so every page
 * stays prerendered and nothing needs an account to be browsed.
 */
export function UserMenu() {
  const t = useTranslations('header');
  const router = useRouter();
  const session = useSession();
  const [open, setOpen] = useState(false);
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  // A tap or click anywhere else closes it.
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  if (session === undefined) return <span aria-hidden="true" className="size-9" />;
  if (!session) {
    return (
      <Link
        href="/sign-in"
        // Not fetched ahead: its code (Better Auth's client, the code boxes) would cost every
        // visitor on every page about 30 kB, and most never sign in.
        prefetch={false}
        className="flex h-9 items-center gap-2 rounded-md bg-primary px-3.5 text-sm font-bold text-primary-foreground hover:bg-[#B02E25] max-[440px]:px-2.5"
      >
        {/* On a phone the header keeps one row: the icon stands in for the words. */}
        <LogIn aria-hidden="true" className="size-4 min-[441px]:hidden" />
        <span className="max-[440px]:sr-only">{t('signIn')}</span>
      </Link>
    );
  }

  const { name, email, phoneNumber, role } = session.user;
  // Accounts made with a phone number carry a placeholder email; show the number instead.
  const contact = phoneNumber ? formatPhone(phoneNumber) : email;
  // Until they choose one, such accounts are named after their number.
  const shownName = phoneNumber && name === phoneNumber ? formatPhone(name) : name;
  const close = () => setOpen(false);
  const links = [
    { href: '/account', icon: Heart, label: t('account'), shown: true },
    {
      href: '/organiser',
      icon: CalendarCog,
      label: t('organiserArea'),
      shown: hasRole(role, 'organiser'),
    },
    { href: '/officials', icon: Flag, label: t('officialArea'), shown: hasRole(role, 'official') },
    { href: '/admin', icon: ShieldCheck, label: t('admin'), shown: hasRole(role, 'admin') },
  ];

  // A disclosure: the button shows a list of links. Escape, or the focus leaving, closes it.
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !open) return;
    close();
    button.current?.focus();
  };
  const onBlur = (e: FocusEvent) => {
    if (!box.current?.contains(e.relatedTarget as Node | null)) close();
  };

  return (
    <div ref={box} className="relative" onKeyDown={onKeyDown} onBlur={onBlur}>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={`${id}menu`}
        onClick={() => setOpen(!open)}
        className="flex size-9 items-center justify-center rounded-full bg-indigo font-bold text-white focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        {/* Named by this text, not aria-label: the initials shown are decoration. */}
        <span className="sr-only">{t('accountMenu', { name: shownName })}</span>
        <span aria-hidden="true">
          {initials(name) || <UserRound aria-hidden="true" className="size-4" />}
        </span>
      </button>
      <div
        id={`${id}menu`}
        role="group"
        aria-labelledby={`${id}name`}
        hidden={!open}
        className="absolute end-0 top-full z-50 mt-2 min-w-56 rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10"
      >
        <p className="grid gap-0.5 px-2 py-1.5">
          {/* A name may be in Latin letters, or be the number itself: keep it in its own direction. */}
          <bdi id={`${id}name`} className="text-sm font-bold">
            {shownName}
          </bdi>
          <span dir="ltr" className="text-start text-xs text-muted-foreground">
            {contact}
          </span>
        </p>
        <div className="-mx-1 my-1 h-px bg-border" />
        <ul>
          {links
            .filter((link) => link.shown)
            .map(({ href, icon: Icon, label }) => (
              <li key={href}>
                <Link href={href} onClick={close} className={item}>
                  <Icon aria-hidden="true" />
                  {label}
                </Link>
              </li>
            ))}
          <li>
            <button
              type="button"
              className={`${item} w-full`}
              onClick={async () => {
                close();
                await signOut();
                router.refresh();
              }}
            >
              <LogOut aria-hidden="true" />
              {t('signOut')}
            </button>
          </li>
        </ul>
      </div>
    </div>
  );
}
