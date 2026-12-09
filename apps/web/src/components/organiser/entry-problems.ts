'use client';

import { useTranslations } from 'next-intl';
import type { EntryProblem } from '@/lib/api/client';

/** Words a problem the API found with an entry (or the entry list), for the row's bib. */
export function useProblemText() {
  const t = useTranslations('entries.problems');
  return (problem: EntryProblem, bib?: number | null) =>
    t(problem.code, {
      bib: bib ?? '',
      line: problem.line ?? '',
      max: problem.max ?? '',
      columns: problem.columns?.join(', ') ?? '',
    });
}
