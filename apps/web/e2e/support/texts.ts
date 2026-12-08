// Locally the API writes sign-in codes to its log instead of texting them. The tests read the
// code the API is waiting for from galopia_e2e instead, as a person would read their phone.
import { Pool } from 'pg';
import { E2E_DATABASE_URL } from './env';

const db = new Pool({ connectionString: E2E_DATABASE_URL, max: 1 });

export async function latestCodeFor(phoneNumber: string): Promise<string> {
  const { rows } = await db.query<{ value: string }>(
    'SELECT value FROM "Verification" WHERE identifier = $1 ORDER BY "createdAt" DESC LIMIT 1',
    [`phone-number-otp-${phoneNumber}`],
  );
  if (!rows[0]) throw new Error(`No code was sent to ${phoneNumber}`);
  return rows[0].value.split(':')[0]!; // stored as "code:tries"
}

/** A number no other test uses: +216 9 and 7 digits. */
export const freshNumber = () => {
  const digits = `9${String(Date.now()).slice(-5)}${Math.floor(Math.random() * 100)
    .toString()
    .padStart(2, '0')}`;
  return {
    digits,
    e164: `+216${digits}`,
    spaced: `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5)}`,
  };
};
