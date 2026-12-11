import type { ReactNode, Ref } from 'react';
import type { JumpingClass } from '@/lib/api/client';
import { cn } from '@/lib/utils';

type Fence = JumpingClass['fences'][number];
type Placed = Fence & { x: number; y: number };

/** A rail's length on the plan, in metres. */
const RAIL = 7;

export const placed = (f: Fence): f is Placed => f.x !== null && f.y !== null;

/**
 * One fence on the plan: its rails across the line of approach (one for a vertical, two for an
 * oxer, three for a triple bar, a pool under a water jump), and its number in a disc beside it.
 * A knocked fence turns madder; one off the round's course fades.
 */
export function FenceMark({
  fence: f,
  knocked = false,
  faded = false,
  className,
}: {
  fence: Placed;
  knocked?: boolean;
  faded?: boolean;
  className?: string;
}) {
  const r = (f.angle * Math.PI) / 180;
  const dx = (Math.cos(r) * RAIL) / 2;
  const dy = (Math.sin(r) * RAIL) / 2;
  const nx = -Math.sin(r) * 1.4;
  const ny = Math.cos(r) * 1.4;
  const rails = f.type === 'OXER' ? [-1, 1] : f.type === 'TRIPLE_BAR' ? [-1.6, 0, 1.6] : [0];
  return (
    <g opacity={faded ? 0.28 : 1} className={className}>
      {f.type === 'WATER' && (
        <rect
          x={f.x - 4}
          y={f.y - 2.2}
          width={8}
          height={4.4}
          rx={1}
          className="fill-indigo opacity-50"
          transform={`rotate(${f.angle} ${f.x} ${f.y})`}
        />
      )}
      {rails.map((m) => (
        <line
          key={m}
          x1={f.x - dx + nx * m}
          y1={f.y - dy + ny * m}
          x2={f.x + dx + nx * m}
          y2={f.y + dy + ny * m}
          strokeLinecap="round"
          className={knocked ? 'stroke-live-text' : 'stroke-foreground'}
          strokeWidth={knocked ? 1.1 : 0.75}
        />
      ))}
      <circle
        cx={f.x + nx * 3.4}
        cy={f.y + ny * 3.4}
        r={2.1}
        strokeWidth={0.3}
        className={knocked ? 'fill-live stroke-live' : 'fill-card stroke-muted-foreground'}
      />
      <text
        x={f.x + nx * 3.4}
        y={f.y + ny * 3.4 + 0.9}
        textAnchor="middle"
        className={cn('font-heading font-bold', knocked ? 'fill-white' : 'fill-foreground')}
        style={{ fontSize: f.number.length > 2 ? 2 : 2.5 }}
      >
        {f.number}
      </text>
    </g>
  );
}

/**
 * The arena plan (docs/DESIGN.md): the arena to scale, the line of the round through its fences
 * in order, and every placed fence, those knocked in madder and those off the round's course faded.
 */
export function ArenaPlan({
  arena,
  fences,
  onCourse,
  knocked = [],
  label,
  children,
  className,
  ref,
}: {
  ref?: Ref<SVGSVGElement>;
  arena: JumpingClass['arena'];
  fences: Fence[];
  /** The ids of the fences jumped in the round shown; all of them if left out. */
  onCourse?: string[];
  knocked?: string[];
  label: string;
  /** Drawn over the plan, in its metres: the editor's handles. */
  children?: ReactNode;
  className?: string;
}) {
  const shown = fences.filter(placed);
  const route = shown.filter((f) => !onCourse || onCourse.includes(f.id));
  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${arena.lengthM} ${arena.widthM}`}
      // With handles to move the fences, the plan is a group of controls rather than a picture.
      role={children ? 'group' : 'img'}
      aria-label={label}
      direction="ltr"
      className={cn('block h-auto w-full', className)}
    >
      <rect
        x={0.5}
        y={0.5}
        width={arena.lengthM - 1}
        height={arena.widthM - 1}
        rx={2}
        className="fill-muted stroke-border"
        strokeWidth={0.3}
      />
      {route.length > 1 && (
        <polyline
          points={route.map((f) => `${f.x},${f.y}`).join(' ')}
          fill="none"
          className="stroke-gold"
          strokeWidth={0.5}
          strokeDasharray="1.4 1.2"
          strokeLinejoin="round"
          opacity={0.8}
        />
      )}
      {shown.map((f) => (
        <FenceMark
          key={f.id}
          fence={f}
          knocked={knocked.includes(f.id)}
          faded={onCourse !== undefined && !onCourse.includes(f.id)}
        />
      ))}
      {children}
    </svg>
  );
}

/** The fence-by-fence strip: one chip per fence on the round's course, knocked ones madder. */
export function FenceStrip({
  fences,
  knocked,
  label,
  knockedLabel,
  clearLabel,
}: {
  fences: Fence[];
  knocked: string[];
  label: string;
  knockedLabel: string;
  clearLabel: string;
}) {
  return (
    <ol aria-label={label} className="flex flex-wrap gap-[3px]">
      {fences.map((f) => {
        const k = knocked.includes(f.id);
        return (
          <li
            key={f.id}
            className={cn(
              'grid h-[22px] min-w-6 place-items-center rounded-[3px] px-1 font-heading text-[12px] font-bold',
              k ? 'bg-live text-white' : 'bg-muted text-muted-foreground',
            )}
          >
            <span aria-hidden="true">{f.number}</span>
            <span className="sr-only">
              {f.number}: {k ? knockedLabel : clearLabel}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
