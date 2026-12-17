const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const { config } = require('../../dist/config');
const { accessToken, verifyAccess, passwordHash, matches } = require('../../dist/lib/tokens');
const { UserProfileUpdateSchema } = require('@gebere/shared');
const request = require('supertest');
const { createApp } = require('../../dist/app');

test('HS256 access tokens bind an identity to an expiring session', () => {
  config.jwtSecret = randomBytes(32).toString('hex');
  const session = randomUUID();
  const token = accessToken('alice', session);
  assert.equal(verifyAccess(token).jti, session);
  assert.equal(verifyAccess(token).sub, 'alice');
  assert.equal(verifyAccess(token + 'a'), undefined);
  assert.equal(verifyAccess(accessToken('alice', session, Date.now()-901000)), undefined);
});

test('salted Argon2id credentials reject a wrong password', async () => {
  const hash = await passwordHash('testing-password');
  assert.notEqual(hash, await passwordHash('testing-password'));
  assert.equal(await matches('testing-password',hash), true);
  assert.equal(await matches('not-the-password',hash), false);
});

test('profile updates cannot grant staff or advisor roles', () => {
  for (const role of ['admin', 'agronomist', 'cooperative_manager'])
    assert.equal(UserProfileUpdateSchema.parse({ role }).role, undefined);
});

test('no database means no password sessions or refresh credentials', async () => {
  const response = await request(createApp()).post('/api/v1/auth/refresh').send({refreshToken:'invalid'}).expect(503);
  assert.equal(response.headers['cache-control'], 'no-store');
});
