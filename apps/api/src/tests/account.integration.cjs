const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes, randomUUID } = require('node:crypto');
const request = require('supertest');
if (!process.env.TEST_DATABASE_URL)
  throw Error('Set TEST_DATABASE_URL to an isolated PostgreSQL test database');
process.env.NODE_ENV = 'production';
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.FRONTEND_URL = 'https://web.example.invalid';
process.env.RESET_MAIL_URL = 'https://mail.example.invalid';
process.env.RESET_MAIL_TOKEN = 'test';
const { prisma } = require('../../dist/lib/db');
const app = require('../../dist/app').createApp();
const post = (path) => request(app).post('/api/v1/auth/' + path);
const me = (token) =>
  request(app).get('/api/v1/auth/me').auth(token, { type: 'bearer' });
test('PostgreSQL accounts: web and native sessions, staff access, logout and recovery', async (context) => {
  const email = randomUUID() + '@example.invalid',
    password = randomUUID();
  let link;
  context.mock.method(global, 'fetch', async (_url, options) => {
    link = JSON.parse(options.body).resetUrl;
    return { ok: true };
  });
  try {
    const created = await post('register')
      .send({ email, password, fullName: 'Test account', role: 'agronomist' })
      .expect(200);
    const original = created.body.data;
    assert.equal(
      (await me(original.accessToken).expect(200)).body.data.role,
      'farmer',
    );
    await post('login').send({ email, password: 'bad' }).expect(401);
    const login = await post('login')
      .set('X-Gebere-Client', 'web')
      .send({ email, password })
      .expect(200);
    assert.equal(login.body.data.refreshToken, undefined);
    const cookie = login.headers['set-cookie'][0];
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /Secure/);
    const refresh = () =>
      post('refresh')
        .set('X-Gebere-Client', 'web')
        .set('Cookie', cookie.split(';')[0])
        .send({});
    const renewed = await refresh().expect(200);
    await refresh().expect(401);
    await post('logout')
      .auth(renewed.body.data.accessToken, { type: 'bearer' })
      .expect(200);
    await me(login.body.data.accessToken).expect(401);
    await me(original.accessToken).expect(200);
    const native = await post('refresh')
      .send({ refreshToken: original.refreshToken })
      .expect(200);
    assert.notEqual(native.body.data.refreshToken, original.refreshToken);
    await post('refresh')
      .send({ refreshToken: original.refreshToken })
      .expect(401);
    await post('forgot-password')
      .send({ email, redirectTo: 'https://other.invalid' })
      .expect(200);
    assert.ok(link.startsWith(process.env.FRONTEND_URL + '/auth/reset#'));
    const reset = { token: link.split('#')[1], password: randomUUID() };
    await post('reset-password').send(reset).expect(200);
    await post('reset-password').send(reset).expect(400);
    await me(native.body.data.accessToken).expect(401);
    await post('login').send({ email, password: reset.password }).expect(200);
  } finally {
    await prisma.userProfile.deleteMany({ where: { email } });
    await prisma.$disconnect();
  }
});
