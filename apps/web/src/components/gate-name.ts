import { useTranslations } from 'next-intl';

type Gate = { kind: 'CHECKPOINT' | 'VET_GATE' | 'FINISH'; distanceKm: number };

/** A gate as officials and organisers name it: its kind and distance, "Vet gate · 40 km". */
export function useGateName() {
  const t = useTranslations('officials');
  const te = useTranslations('eventPage');
  return (gate: Gate) =>
    t('gateAt', { gate: t(`gate.${gate.kind}`), distance: te('km', { value: gate.distanceKm }) });
}
