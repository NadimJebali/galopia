/**
 * Stable colours (docs/DESIGN.md): a rider's bib tag, stem and table bib wear their stable's
 * colour. Clubs have no colour of their own yet, so each takes one of the seven by its id, the
 * same everywhere; riders without a club wear the grey. White bib numbers clear 4.5:1 on all.
 */
const STABLE_COLOURS = [
  '#0D5C46',
  '#B33A2E',
  '#2F4FA3',
  '#5C6B0F',
  '#6B3F8F',
  '#1F7F8A',
  '#8A5A2B',
];
const NO_STABLE = '#555B66';

export function stableColour(clubId: string | null): string {
  if (!clubId) return NO_STABLE;
  let hash = 0;
  for (const char of clubId) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return STABLE_COLOURS[hash % STABLE_COLOURS.length]!;
}
