import { useId } from 'react';
import { cn } from '@/lib/utils';

/** Nail holes on the horseshoe, cut out with a mask so they show any background. */
const HOLES: [number, number][] = [
  [3.14, 14.77],
  [3.05, 9.47],
  [6.3, 5.59],
  [13.7, 5.59],
  [16.95, 9.47],
  [16.86, 14.77],
];

/** The horseshoe that stands in for the O; the stand-alone app icon uses it too. */
export function Horseshoe({ className }: { className?: string }) {
  const mask = useId();
  return (
    <svg viewBox="0 0 20 22" aria-hidden="true" className={cn('fill-logo stroke-logo', className)}>
      <mask id={mask}>
        <rect width="20" height="22" fill="#fff" />
        {HOLES.map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r=".85" fill="#000" />
        ))}
      </mask>
      <g mask={`url(#${mask})`}>
        <path d="M6.53 18.53A7.4 7.4 0 1 1 13.47 18.53" fill="none" strokeWidth="4.6" />
        <path d="M3.33 19.13h4.6v3h-4.6Z M12.07 19.13h4.6v3h-4.6Z" stroke="none" />
      </g>
    </svg>
  );
}

/**
 * The chosen logo (option C): GALOPIA in condensed capitals with a horseshoe as the O.
 * A logo is one fixed drawing, so it stays left to right in Arabic too. Screen readers
 * get the plain word; the drawn letters (where the O is a picture) are hidden from them.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={className}>
      <span className="sr-only">Galopia</span>
      <span
        aria-hidden="true"
        dir="ltr"
        className={cn(
          'inline-block whitespace-nowrap font-heading text-[28px] font-extrabold uppercase leading-none tracking-[0.06em]',
        )}
      >
        Gal
        <Horseshoe className="mx-[0.03em] inline-block h-[0.72em] w-auto align-baseline" />
        pia
      </span>
    </span>
  );
}
