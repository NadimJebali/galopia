import type { PrismaClient } from '@galopia/db';
import { APIError } from 'better-auth/api';

const MINUTE = 60_000;
/** Codes one number can receive, and codes one address can ask for. */
const PER_NUMBER = { max: 3, windowMs: 15 * MINUTE };
const PER_ADDRESS = { max: 10, windowMs: 60 * MINUTE };

/**
 * Records a request for a sign-in code, or refuses it (429) when the number or the address has
 * asked for too many lately. Texts cost money and a flood of them is a nuisance to the number's
 * owner, so this is checked before a code is made.
 */
export async function claimPhoneCode(db: PrismaClient, phoneNumber: string, ip: string | null) {
  const now = Date.now();
  const [forNumber, forAddress] = await Promise.all([
    db.phoneCodeRequest.count({
      where: { phoneNumber, createdAt: { gt: new Date(now - PER_NUMBER.windowMs) } },
    }),
    ip
      ? db.phoneCodeRequest.count({
          where: { ip, createdAt: { gt: new Date(now - PER_ADDRESS.windowMs) } },
        })
      : 0,
  ]);
  if (forNumber >= PER_NUMBER.max || forAddress >= PER_ADDRESS.max) {
    throw new APIError('TOO_MANY_REQUESTS', {
      code: 'TOO_MANY_CODES',
      message: 'Too many codes requested. Try again later.',
    });
  }

  await db.$transaction([
    db.phoneCodeRequest.deleteMany({
      where: { createdAt: { lt: new Date(now - 24 * 60 * MINUTE) } },
    }),
    db.phoneCodeRequest.create({ data: { phoneNumber, ip } }),
  ]);
}
