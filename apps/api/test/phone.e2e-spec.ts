import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { SmsService } from '../src/sms/sms.service.js';
import { createTestApp, resetDatabase, testDb } from './support/app.js';

const WEB = process.env.WEB_URL ?? 'http://localhost:3000';

let counter = 0;
/** A Tunisian mobile number and a client address of its own, so tests never share a limit. */
const fresh = () => {
  counter += 1;
  const n = String(Date.now() % 1_000_000).padStart(6, '0');
  return {
    phoneNumber: `+2169${n}${counter % 10}`,
    ip: `198.51.100.${counter}`,
  };
};

describe('phone number and code sign-in', () => {
  let app: INestApplication;
  /** The SMS the API would have sent, newest last. */
  const sent: { to: string; text: string }[] = [];
  const sms = { send: async (to: string, text: string) => void sent.push({ to, text }) };
  const db = testDb();

  const api = () => request(app.getHttpServer());
  const post = (path: string, body: object, ip: string) =>
    api().post(`/api/auth${path}`).set('Origin', WEB).set('X-Forwarded-For', ip).send(body);
  const sendCode = (phoneNumber: string, ip: string) =>
    post('/phone-number/send-otp', { phoneNumber }, ip);
  const verify = (phoneNumber: string, code: string, ip: string) =>
    post('/phone-number/verify', { phoneNumber, code }, ip);
  /** The six-digit code in the latest SMS to this number. */
  const codeSentTo = (phoneNumber: string) => {
    const text = sent.findLast((m) => m.to === phoneNumber)?.text ?? '';
    return /\b(\d{6})\b/.exec(text)?.[1] ?? '';
  };
  const otherCode = (code: string) => String((Number(code) + 1) % 1_000_000).padStart(6, '0');

  beforeAll(async () => {
    await resetDatabase(db);
    app = await createTestApp({ sms });
  });
  afterAll(async () => {
    await app.close();
    await db.$disconnect();
  });

  it('texts a six-digit code; the code signs a new number up, and later signs the same account in', async () => {
    const { phoneNumber, ip } = fresh();
    await sendCode(phoneNumber, ip).expect(200);
    const code = codeSentTo(phoneNumber);
    expect(code).toMatch(/^\d{6}$/);

    const first = await verify(phoneNumber, code, ip).expect(200);
    expect(first.body.user).toMatchObject({ phoneNumber, phoneNumberVerified: true });
    const cookie = first.get('Set-Cookie')!;
    const { body } = await api().get('/api/auth/get-session').set('Cookie', cookie).expect(200);
    expect(body.user.phoneNumber).toBe(phoneNumber);

    await sendCode(phoneNumber, ip).expect(200);
    const again = await verify(phoneNumber, codeSentTo(phoneNumber), ip).expect(200);
    expect(again.body.user.id).toBe(first.body.user.id);
  });

  it('accepts only +216 followed by 8 digits, and texts nothing otherwise', async () => {
    const { ip } = fresh();
    for (const phoneNumber of [
      '+21698765',
      '+216987654321',
      '98765432',
      '+33612345678',
      '+216 98 765 432',
    ]) {
      const res = await sendCode(phoneNumber, ip);
      expect(res.status, phoneNumber).toBe(400);
      expect(res.body.code).toBe('INVALID_PHONE_NUMBER');
      expect(sent.some((m) => m.to === phoneNumber)).toBe(false);
    }
  });

  it('refuses a wrong code, stops after three wrong tries, and a new code works', async () => {
    const { phoneNumber, ip } = fresh();
    await sendCode(phoneNumber, ip).expect(200);
    const wrong = otherCode(codeSentTo(phoneNumber));

    const res = await verify(phoneNumber, wrong, ip);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_OTP');
    await verify(phoneNumber, wrong, ip).expect(400);
    await verify(phoneNumber, wrong, ip).expect(400);
    const locked = await verify(phoneNumber, codeSentTo(phoneNumber), ip);
    expect(locked.status).toBe(403);
    expect(locked.body.code).toBe('TOO_MANY_ATTEMPTS');

    await sendCode(phoneNumber, ip).expect(200);
    await verify(phoneNumber, codeSentTo(phoneNumber), ip).expect(200);
  });

  it('refuses a code once it has expired', async () => {
    const { phoneNumber, ip } = fresh();
    await sendCode(phoneNumber, ip).expect(200);
    // Arrange: five minutes have passed since the code was sent.
    await db.verification.updateMany({
      where: { identifier: { endsWith: phoneNumber } },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const res = await verify(phoneNumber, codeSentTo(phoneNumber), ip);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('OTP_EXPIRED');
  });

  it('limits codes per number: three in fifteen minutes, whatever the address', async () => {
    const { phoneNumber } = fresh();
    for (let i = 0; i < 3; i++) await sendCode(phoneNumber, fresh().ip).expect(200);
    const before = sent.length;

    const res = await sendCode(phoneNumber, fresh().ip);
    expect(res.status).toBe(429);
    expect(res.body.code).toBe('TOO_MANY_CODES');
    expect(sent.length).toBe(before);
  });

  it('limits codes per address: ten an hour, whatever the number', async () => {
    const { ip } = fresh();
    for (let i = 0; i < 10; i++) await sendCode(fresh().phoneNumber, ip).expect(200);

    const res = await sendCode(fresh().phoneNumber, ip);
    expect(res.status).toBe(429);
    expect(res.body.code).toBe('TOO_MANY_CODES');
    // Another address is unaffected.
    await sendCode(fresh().phoneNumber, fresh().ip).expect(200);
  });
});
