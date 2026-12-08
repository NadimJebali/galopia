/**
 * A Tunisian mobile number as typed ("98 765 432", "+216 98765432", "0021698765432") in the
 * form the API takes (+21698765432), or null when it isn't 8 digits after +216.
 */
export function toTunisianNumber(input: string): string | null {
  const digits = input.replace(/[\s().-]/g, '').replace(/^(\+|00)216/, '');
  return /^\d{8}$/.test(digits) ? `+216${digits}` : null;
}

/** +21698765432 → +216 98 765 432 */
export const formatPhone = (number: string) =>
  number.replace(/^\+216(\d{2})(\d{3})(\d{3})$/, '+216 $1 $2 $3');
