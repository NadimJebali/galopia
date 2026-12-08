import { useTranslations } from 'next-intl';
import type { ApiEvent } from '@/lib/api/client';
import { cn } from '@/lib/utils';

/** Each discipline's diamond colour (DESIGN.md): endurance saffron, show jumping indigo, racing madder. */
export const DISCIPLINE_COLOUR: Record<ApiEvent['discipline'], string> = {
  ENDURANCE: 'bg-gold',
  SHOW_JUMPING: 'bg-link',
  RACING: 'bg-live-text',
};

export function DisciplineTag({ discipline }: { discipline: ApiEvent['discipline'] }) {
  const t = useTranslations('event.discipline');
  return (
    <span className="inline-flex items-center gap-2 text-[13px] font-semibold whitespace-nowrap">
      <i
        aria-hidden="true"
        className={cn('size-2.5 rotate-45 rounded-[1px]', DISCIPLINE_COLOUR[discipline])}
      />
      {t(discipline)}
    </span>
  );
}

const chip =
  'inline-flex h-[26px] items-center gap-1.5 rounded-[4px] border px-[9px] text-[13px] font-semibold whitespace-nowrap';

export function StatusChip({ status }: { status: ApiEvent['status'] }) {
  const t = useTranslations('event.status');
  if (status === 'LIVE') {
    return (
      <span className={cn(chip, 'border-live bg-live text-white')}>
        <i
          aria-hidden="true"
          className="size-2 animate-pulse rounded-full bg-white motion-reduce:animate-none"
        />
        {t(status)}
      </span>
    );
  }
  return (
    <span
      className={cn(
        chip,
        status === 'START_LISTS_OUT'
          ? 'border-gold text-gold-text'
          : 'border-border bg-secondary text-ink-soft',
      )}
    >
      {t(status)}
    </span>
  );
}
