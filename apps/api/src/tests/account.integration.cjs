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
process.env.GOOGLE_CLIENT_ID = 'gebere-test.apps.googleusercontent.com';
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
    for (const route of ['register', 'login', 'forgot-password']) {
      const invalid = await post(route).send({ fullName: 'QA' }).expect(400);
      assert.equal(invalid.body.error.code, 'VALIDATION_ERROR');
      assert.ok(invalid.body.error.details.some(issue => issue.path === 'email'));
    }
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
    const passwordSession = await post('login').send({ email, password: reset.password }).expect(200);

    const { OAuth2Client } = require('google-auth-library');
    const newGoogleEmail = 'gebere-google-' + randomUUID() + '@gmail.com';
    const accountEmail = 'gebere-existing-' + randomUUID() + '@gmail.com';
    let claims;
    context.mock.method(OAuth2Client.prototype, 'verifyIdToken', async ({ audience }) => {
      assert.equal(audience, process.env.GOOGLE_CLIENT_ID);
      return { getPayload: () => claims };
    });
    const origin = 'https://gebere360.pro.et';
    const start = (mode, session) => {
      const req = post('google/challenge').set('Origin', origin).send({ mode });
      return session ? req.auth(session, { type: 'bearer' }) : req;
    };
    const finish = (challenge, session, cookie) => {
      const req = post('google/verify').set('Origin', origin).set('X-Gebere-Client', 'web')
        .send({ credential: 'test-credential' });
      if (cookie !== false) req.set('Cookie', challenge.headers['set-cookie'][0].split(';')[0]);
      return session ? req.auth(session, { type: 'bearer' }) : req;
    };
    try {
      await post('google/challenge').set('Origin', 'https://foreign.invalid').send({ mode: 'sign-in' }).expect(403);
      await start('connect').expect(401);
      const existing = await post('register').send({ email: accountEmail, password, fullName: 'Existing test account' }).expect(200);
      const session = existing.body.data.accessToken;
      const guest = await start('sign-in').expect(200);
      assert.match(guest.headers['set-cookie'][0], /HttpOnly.*Secure/);
      const subject = randomUUID();
      claims = { nonce: guest.body.data.nonce, email: accountEmail, email_verified: true, sub: subject };
      await finish(guest, undefined, false).expect(401);
      await finish(guest).expect(400);
      assert.equal((await me(session).expect(200)).body.data.role, 'farmer');

      const connect = await start('connect', session).expect(200);
      claims = { ...claims, nonce: connect.body.data.nonce };
      await finish(connect, passwordSession.body.data.accessToken).expect(401);
      await finish(connect, session).expect(200);
      await finish(connect, session).expect(401);
      const linked = await start('sign-in').expect(200);
      claims = { ...claims, nonce: linked.body.data.nonce };
      const signed = await finish(linked).expect(200);
      assert.equal((await me(signed.body.data.accessToken).expect(200)).body.data.id,
        (await me(session).expect(200)).body.data.id);

      const fresh = await start('sign-in').expect(200);
      claims = { ...claims, nonce: 'unrelated', email: newGoogleEmail, sub: randomUUID() };
      await finish(fresh).expect(401);
      claims.nonce = fresh.body.data.nonce;
      const createdByGoogle = await finish(fresh).expect(200);
      assert.equal((await me(createdByGoogle.body.data.accessToken).expect(200)).body.data.role, 'farmer');
      await post('login').send({ email: newGoogleEmail, password }).expect(401);
    } finally {
      await prisma.userProfile.deleteMany({ where: { email: { in: [newGoogleEmail, accountEmail] } } });
    }
  } finally {
    await prisma.userProfile.deleteMany({ where: { email } });
    await prisma.$disconnect();
  }
});

test('Google recovery is distinct from login, checks ownership and revokes prior sessions', async t => {
  const { OAuth2Client } = require('google-auth-library');
  const origin = 'https://gebere360.pro.et';
  const email = 'recovery-' + randomUUID() + '@gmail.com';
  const password = randomUUID(), subject = randomUUID();
  let claims;
  t.mock.method(OAuth2Client.prototype, 'verifyIdToken', async ({audience}) => {
    assert.equal(audience, process.env.GOOGLE_CLIENT_ID);
    return {getPayload: () => claims};
  });
  const start = async (mode = 'recover') => {
    const res = await post('google/challenge').set('Origin',origin).send({mode}).expect(200);
    claims = {sub:subject, email, email_verified:true, nonce:res.body.data.nonce};
    return res.headers['set-cookie'][0].split(';')[0];
  };
  const finish = (cookie,action = 'recover') => post('google/'+action)
    .set('Origin',origin).set('Cookie',cookie).send({credential:'test-only'});
  try {
    const created = await post('register').send({email, password, fullName:'QA only'}).expect(200);
    const token = created.body.data.accessToken;
    const id = (await me(token)).body.data.id;
    const config = () => request(app).get('/api/v1/auth/google/config').auth(token,{type:'bearer'});
    assert.equal((await config().expect(200)).body.data.connected, false);
    const guest = await start('sign-in');
    await finish(guest.replace('gebere_google=', 'gebere_google_reset=')).expect(401);
    const proof = await start();
    await finish(proof.replace('gebere_google_reset=', 'gebere_google='), 'verify').expect(401);
    claims.email_verified = false;
    await finish(proof).expect(401);
    claims.email_verified = true;
    claims.nonce = 'wrong';
    await finish(proof).expect(401);
    const unlinked = await start();
    const reset = (await finish(unlinked).expect(200)).body.data;
    assert.equal(reset.accessToken, undefined);
    assert.match(reset.resetToken,/^[0-9a-f]{64}$/);
    assert.equal(reset.email,email);
    assert.equal((await config()).body.data.connected,false);
    await finish(unlinked).expect(401);
    await prisma.credential.update({where:{userId:id},data:{resetExpires:new Date(0)}});
    await post('reset-password').send({token:reset.resetToken,password:randomUUID()}).expect(400);
    await prisma.userProfile.update({where:{id},data:{role:'admin'}});
    await finish(await start()).expect(400);
    await prisma.credential.update({where:{userId:id},data:{googleSubject:subject}});
    assert.equal((await config()).body.data.connected,true);
    const other = await start();
    claims.sub = randomUUID();
    await finish(other).expect(400);
    const verified = (await finish(await start()).expect(200)).body.data;
    const change = {token:verified.resetToken, password:randomUUID()};
    await post('reset-password').send(change).expect(200);
    await post('reset-password').send(change).expect(400);
    await me(token).expect(401);
    await post('login').send({email,password}).expect(401);
    const updated = await post('login').send({email,password:change.password}).expect(200);
    assert.equal((await me(updated.body.data.accessToken)).body.data.role,'admin');
    const googleLogin = await finish(await start('sign-in'), 'verify').expect(200);
    assert.equal((await me(googleLogin.body.data.accessToken)).body.data.id,id);
  } finally {
    await prisma.userProfile.deleteMany({where:{email}});
    await prisma.$disconnect();
  }
});

test('Brevo recovery protects account privacy, clears rejected links and revokes old sessions', async t => {
  const email = randomUUID() + '@example.invalid';
  const password = randomUUID();
  const settings = {
    RESET_MAIL_URL: '', RESET_MAIL_TOKEN: '', RESEND_API_KEY: '',
    BREVO_API_KEY: 'brevo-test-only', RESET_MAIL_FROM: 'support@example.invalid',
  };
  const previous = Object.keys(settings).map(key => [key, process.env[key]]);
  const messages = [];
  t.mock.method(global, 'fetch', async (url, options) => {
    messages.push({ url, data: JSON.parse(options.body) });
    return messages.length === 1 ? { ok: false, status: 403 } : { ok: true, status: 201 };
  });
  const requestLink = address => post('forgot-password').send({ email: address }).expect(200);
  const tokenFrom = message => {
    const url = new URL(message.data.textContent.split('\n\n')[1]);
    assert.equal(url.origin + url.pathname, process.env.FRONTEND_URL + '/auth/reset');
    assert.equal(url.search, '');
    assert.ok(/^#[a-f0-9]{64}$/.test(url.hash));
    return url.hash.slice(1);
  };
  try {
    Object.assign(process.env, settings);
    const status = await request(app).get('/api/v1/auth/status').expect(200);
    assert.equal(status.body.data.recoveryConfigured, true);
    const created = await post('register').send({ email, password, fullName: 'Test farmer' }).expect(200);
    const session = created.body.data.accessToken;
    const userId = (await me(session).expect(200)).body.data.id;
    const readReset = () => prisma.credential.findUniqueOrThrow({
      where: { userId }, select: { resetHash: true, resetExpires: true },
    });
    const unknown = await requestLink(randomUUID() + '@example.invalid');
    assert.equal(messages.length, 0);
    const rejected = await requestLink(email);
    assert.deepEqual(rejected.body, unknown.body);
    assert.equal(messages.length, 1);
    // Delivery and cleanup run independently of the public response.
    const deadline = Date.now() + 3000;
    while ((await readReset()).resetHash && Date.now() < deadline)
      await new Promise(resolve => setTimeout(resolve, 20));
    const failed = await readReset();
    assert.ok(failed.resetHash === null && failed.resetExpires === null);
    await post('reset-password').send({ token: tokenFrom(messages[0]), password: randomUUID() }).expect(400);
    await me(session).expect(200);

    const start = Date.now();
    const accepted = await requestLink(email);
    assert.deepEqual(accepted.body, unknown.body);
    assert.equal(messages.length, 2);
    const sent = messages[1];
    assert.equal(sent.url, 'https://api.brevo.com/v3/smtp/email');
    assert.deepEqual(sent.data.sender, { name: 'Gebere 360', email: settings.RESET_MAIL_FROM });
    assert.deepEqual(sent.data.to, [{ email }]);
    const reset = { token: tokenFrom(sent), password: randomUUID() };
    const pending = await readReset();
    assert.ok(pending.resetHash && pending.resetHash !== reset.token);
    assert.ok(pending.resetExpires >= start + 900000 && pending.resetExpires <= Date.now() + 900000);
    await post('reset-password').send(reset).expect(200);
    await post('reset-password').send(reset).expect(400);
    await me(session).expect(401);
    await post('login').send({ email, password }).expect(401);
    await post('login').send({ email, password: reset.password }).expect(200);
  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await prisma.userProfile.deleteMany({ where: { email } });
    await prisma.$disconnect();
  }
});
