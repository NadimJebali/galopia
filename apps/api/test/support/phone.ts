import type { INestApplication } from '@nestjs/common';
import request from 'supertest';

const WEB = process.env.WEB_URL ?? 'http://localhost:3000';

/** Text messages the API sends, kept for the test to read (pass `sms` to createTestApp). */
export function smsInbox() {
  const sent: { to: string; text: string }[] = [];
  return {
    sent,
    sms: { send: async (to: string, text: string) => void sent.push({ to, text }) },
    latestTo: (to: string) => sent.findLast((m) => m.to === to)?.text ?? '',
  };
}

let counter = 0;
/** A Tunisian mobile number no other test uses. */
export const freshNumber = () => {
  counter += 1;
  return `+2165${String(Date.now() % 100_000).padStart(5, '0')}${String(counter % 100).padStart(2, '0')}`;
};

/** Signs in with a texted code, as an official would; returns the account's session cookie. */
export async function signInByPhone(
  app: INestApplication,
  inbox: ReturnType<typeof smsInbox>,
  phoneNumber: string,
) {
  const ip = `198.51.100.${(counter % 250) + 1}`;
  const post = (path: string, body: object) =>
    request(app.getHttpServer())
      .post(`/api/auth${path}`)
      .set('Origin', WEB)
      .set('X-Forwarded-For', ip)
      .send(body);
  await post('/phone-number/send-otp', { phoneNumber }).expect(200);
  const code = /\b(\d{6})\b/.exec(inbox.latestTo(phoneNumber))?.[1] ?? '';
  const res = await post('/phone-number/verify', { phoneNumber, code }).expect(200);
  return { id: res.body.user.id as string, cookie: res.get('Set-Cookie')! };
}
