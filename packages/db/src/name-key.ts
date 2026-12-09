/**
 * The form of a name used to match profiles: accents, case, punctuation and spacing are
 * ignored, so "Écurie  Ben-Ammar" and "ecurie ben ammar" are the same club.
 */
export function nameKey(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}
