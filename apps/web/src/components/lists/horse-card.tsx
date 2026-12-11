import { useTranslations } from 'next-intl';
import { DisciplineTag } from '@/components/event-labels';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import type { HorseSummary } from '@/lib/api/client';

/** A horse in the horses list: its discipline, name, breed, sex and age, region and rider. */
export function HorseCard({ horse, locale }: { horse: HorseSummary; locale: Locale }) {
  const t = useTranslations('horseFacts');
  const tp = useTranslations('profile');
  const g = useTranslations('governorates');
  const details = [
    horse.breed && t(`breed.${horse.breed}`),
    horse.sex && t(`sex.${horse.sex}`),
    horse.age !== null && tp('age', { age: horse.age }),
  ].filter(Boolean);
  return (
    <Link
      href={`/horses/${horse.id}`}
      className="grid h-full gap-2 rounded-[10px] border bg-card p-4 hover:border-foreground/40"
    >
      {horse.discipline && <DisciplineTag discipline={horse.discipline} />}
      <span className="font-heading text-[22px] leading-tight font-bold">{horse.name[locale]}</span>
      {details.length > 0 && (
        <span className="text-[14px] text-muted-foreground">{details.join(' · ')}</span>
      )}
      {(horse.governorate || horse.rider) && (
        <span className="text-[14px] text-muted-foreground">
          {[horse.governorate && g(horse.governorate), horse.rider?.name[locale]]
            .filter(Boolean)
            .join(' · ')}
        </span>
      )}
    </Link>
  );
}
