import { Logger, type INestApplication } from '@nestjs/common';
import { createServer, type AddressInfo, type Server, type Socket } from 'node:net';
import request from 'supertest';
import { createTestApp, resetDatabase, testDb } from './support/app.js';
import { latestEmailTo } from './support/mailpit.js';

// The browser reaches these through the web app (same paths, proxied), so requests carry its Origin.
const WEB = process.env.WEB_URL ?? 'http://localhost:3000';
const unique = () => `rider-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;

describe('email and password sign-in', () => {
  let app: INestApplication;
  const api = () => request(app.getHttpServer());
  const post = (path: string, body: object, cookie?: string[]) => {
    const req = api().post(`/api/auth${path}`).set('Origin', WEB).send(body);
    return cookie ? req.set('Cookie', cookie) : req;
  };
  const session = (cookie: string[]) => api().get('/api/auth/get-session').set('Cookie', cookie);
  const signUp = (email: string, password = 'saddle-up-42') =>
    post('/sign-up/email', { name: 'Salma Gharbi', email, password });

  beforeAll(async () => {
    const db = testDb();
    await resetDatabase(db);
    await db.$disconnect();
    app = await createTestApp();
  });
  afterAll(() => app.close());

  it('signs a new visitor up and keeps them signed in with a session cookie', async () => {
    const email = unique();
    const res = await signUp(email).expect(200);
    expect(res.body.user).toMatchObject({ name: 'Salma Gharbi', email });

    const cookie = res.get('Set-Cookie')!;
    const { body } = await session(cookie).expect(200);
    expect(body.user.email).toBe(email);
  });

  it('refuses a second account with the same email', async () => {
    const email = unique();
    await signUp(email).expect(200);
    const res = await signUp(email);
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL');
  });

  it('rejects invalid sign-up input: a short password or a malformed email', async () => {
    const short = await signUp(unique(), 'short');
    expect(short.status).toBe(400);
    expect(short.body.code).toBe('PASSWORD_TOO_SHORT');
    const bad = await signUp('not-an-email');
    expect(bad.status).toBe(400);
    expect(bad.body.code).toBe('VALIDATION_ERROR');
  });

  it('signs in with the right password, and gives the same answer for a wrong password or an unknown email', async () => {
    const email = unique();
    await signUp(email).expect(200);

    const ok = await post('/sign-in/email', { email, password: 'saddle-up-42' }).expect(200);
    expect(ok.body.user.email).toBe(email);

    const wrong = await post('/sign-in/email', { email, password: 'wrong-password' });
    const unknown = await post('/sign-in/email', { email: unique(), password: 'saddle-up-42' });
    expect([wrong.status, wrong.body.code]).toEqual([401, 'INVALID_EMAIL_OR_PASSWORD']);
    expect([unknown.status, unknown.body.code]).toEqual([401, 'INVALID_EMAIL_OR_PASSWORD']);
  });

  it('signs out: the session stops working', async () => {
    const cookie = (await signUp(unique()).expect(200)).get('Set-Cookie')!;
    await post('/sign-out', {}, cookie).expect(200);
    const { body } = await session(cookie).expect(200);
    expect(body).toBeNull();
  });

  it('resets a forgotten password through an emailed link, in the language the visitor used', async () => {
    const email = unique();
    const before = (await signUp(email, 'old-password-1').expect(200)).get('Set-Cookie')!;

    await post('/request-password-reset', { email, redirectTo: `${WEB}/fr/reset-password` }).expect(
      200,
    );
    const mail = await latestEmailTo(email);
    expect(mail.Subject).toBe('Réinitialiser votre mot de passe Galopia');
    const link = mail.Text.match(/https?:\/\/\S+\/api\/auth\/reset-password\/(\S+?)\?/);
    expect(link).not.toBeNull();

    await post('/reset-password', { token: link![1], newPassword: 'new-password-2' }).expect(200);

    await post('/sign-in/email', { email, password: 'old-password-1' }).expect(401);
    await post('/sign-in/email', { email, password: 'new-password-2' }).expect(200);
    expect((await session(before)).body).toBeNull(); // other sessions are signed out
  });

  it('answers a reset request for an unknown email the same way, without sending anything', async () => {
    const email = unique();
    await post('/request-password-reset', { email, redirectTo: `${WEB}/en/reset-password` }).expect(
      200,
    );
    await expect(latestEmailTo(email, 1500)).rejects.toThrow('No email');
  });
});

describe('a password reset while the mail server is slow', () => {
  let app: INestApplication;
  let stalled: Server;
  const sockets = new Set<Socket>();

  beforeAll(async () => {
    // A mail server that takes the connection and never says a word.
    stalled = createServer((socket) => sockets.add(socket));
    await new Promise<void>((done) => stalled.listen(0, '127.0.0.1', done));
    vi.stubEnv('SMTP_HOST', '127.0.0.1');
    vi.stubEnv('SMTP_PORT', String((stalled.address() as AddressInfo).port));
    app = await createTestApp();
  });
  afterAll(async () => {
    for (const socket of sockets) socket.destroy();
    stalled.close();
    vi.unstubAllEnvs();
    await app.close();
  });

  it('answers at once, so how long it takes never shows whether the address has an account', async () => {
    const api = () => request(app.getHttpServer());
    const email = `rider-${Date.now()}@example.com`;
    await api()
      .post('/api/auth/sign-up/email')
      .set('Origin', WEB)
      .send({ name: 'Salma Gharbi', email, password: 'saddle-up-42' })
      .expect(200);

    const started = Date.now();
    await api()
      .post('/api/auth/request-password-reset')
      .set('Origin', WEB)
      .send({ email, redirectTo: `${WEB}/en/reset-password` })
      .timeout(3_000)
      .expect(200);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  it('gives up on the email when the mail server never answers, and logs it', async () => {
    const logged = vi.spyOn(Logger.prototype, 'error');
    const api = () => request(app.getHttpServer());
    const email = `rider-${Date.now()}@example.com`;
    await api()
      .post('/api/auth/sign-up/email')
      .set('Origin', WEB)
      .send({ name: 'Salma Gharbi', email, password: 'saddle-up-42' })
      .expect(200);
    await api()
      .post('/api/auth/request-password-reset')
      .set('Origin', WEB)
      .send({ email, redirectTo: `${WEB}/en/reset-password` })
      .expect(200);
    await vi.waitFor(
      () => expect(logged).toHaveBeenCalledWith(expect.stringMatching(/password reset email/i)),
      { timeout: 15_000, interval: 200 },
    );
  }, 20_000);
});

describe('browsing without an account', () => {
  let app: INestApplication;
  beforeAll(async () => (app = await createTestApp()));
  afterAll(() => app.close());

  it('keeps public pages open: health, events and the API description', async () => {
    const server = app.getHttpServer();
    await request(server).get('/health').expect(200);
    await request(server)
      .get('/events')
      .query({ from: '2026-12-01', to: '2026-12-31' })
      .expect(200);
    await request(server).get('/openapi.json').expect(200);
  });
});
