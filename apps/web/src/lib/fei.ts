import type { Standing } from '@/lib/api/client';

export type OutReason = NonNullable<Standing['reason']>;

/** FEI Endurance result codes (Annex 3), grouped as the vets choose them. */
export const OUT_REASON_GROUPS = {
  FTQ: [
    'FTQ_GA',
    'FTQ_ME',
    'FTQ_GA_ME',
    'FTQ_MI',
    'FTQ_SI_MUSCU',
    'FTQ_SI_META',
    'FTQ_CI',
    'FTQ_SP',
    'FTQ_OT',
    'FTQ_FTC',
  ],
  RET: ['RET'],
  DSQ: ['DSQ_LP', 'DSQ_HA', 'DSQ_HYPO', 'DSQ_UW', 'DSQ_HNP'],
} as const satisfies Record<string, readonly OutReason[]>;

/** The code as the FEI writes it: FTQ_GA_ME is "FTQ-GA+ME", FTQ_SI_MUSCU is "FTQ-SI-MUSCU". */
export function feiCode(reason: OutReason): string {
  if (reason === 'FTQ_GA_ME') return 'FTQ-GA+ME';
  return reason.replaceAll('_', '-');
}

/** A reason in words, with its FEI code: "metabolic (FTQ-ME)". */
export function describeReason(words: string, reason: OutReason | null | undefined): string {
  return reason ? `${words} (${feiCode(reason)})` : words;
}
