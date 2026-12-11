import { useId } from 'react';
import type { Runner } from '@/lib/api/client';

/** The jacket's outline, in a 34×34 box: body and sleeves. */
const BODY = 'M10 7 15 4.5Q17 7.5 19 4.5L24 7 31 13 27.5 17.5 25 15.5V31H9V15.5L6.5 17.5 3 13Z';

/**
 * A jockey's silks (docs/DESIGN.md): the jacket in its colour with the pattern in the second
 * colour. Named by `label`; a runner with no silks set shows an outline.
 */
export function Silks({
  silks,
  label,
  size = 34,
}: {
  silks: Runner['silks'];
  label: string;
  size?: number;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const b = silks?.secondColour ?? 'transparent';
  const pattern =
    silks &&
    {
      PLAIN: null,
      HOOP: <rect x={0} y={15} width={34} height={6} fill={b} />,
      SASH: <path d="M8 6 L14 4 L30 30 L22 32Z" fill={b} />,
      QUARTERS: (
        <>
          <rect x={17} y={0} width={17} height={17} fill={b} />
          <rect x={0} y={17} width={17} height={17} fill={b} />
        </>
      ),
      STRIPES: (
        <>
          <rect x={10} y={0} width={4} height={34} fill={b} />
          <rect x={20} y={0} width={4} height={34} fill={b} />
        </>
      ),
    }[silks.pattern];
  return (
    <svg
      viewBox="0 0 34 34"
      width={size}
      height={size}
      role="img"
      aria-label={label}
      className="shrink-0"
    >
      <clipPath id={`silk-${id}`}>
        <path d={BODY} />
      </clipPath>
      {silks && (
        <g clipPath={`url(#silk-${id})`}>
          <rect width={34} height={34} fill={silks.colour} />
          {pattern}
        </g>
      )}
      <path
        d={BODY}
        fill="none"
        className={silks ? 'stroke-black/45' : 'stroke-muted-foreground'}
        strokeWidth={0.8}
        strokeDasharray={silks ? undefined : '2 1.5'}
      />
    </svg>
  );
}
