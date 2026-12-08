const { test } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

process.env.SUPABASE_URL = 'https://test-project.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'mock-service-role-key';

const auth = require('../../dist/middleware/auth');
const { createApp } = require('../../dist/app');

const app = createApp();

test('native refresh requests use separate clients and return non-cacheable tokens', async (t) => {
  const clients = t.mock.method(auth, 'createAuthClient', () => ({
    auth: {
      async refreshSession({ refresh_token }) {
        return {
          data: {
            session: {
              access_token: `access-${refresh_token}`,
              refresh_token: `rotated-${refresh_token}`,
              expires_in: 3600,
            },
          },
          error: null,
        };
      },
    },
  }));

  const responses = await Promise.all(['one', 'two'].map((refreshToken) =>
    request(app).post('/api/v1/auth/refresh').send({ refreshToken })
  ));

  assert.equal(clients.mock.callCount(), 2);
  assert.notEqual(clients.mock.calls[0].result, clients.mock.calls[1].result);
  for (const [index, token] of ['one', 'two'].entries()) {
    assert.equal(responses[index].status, 200);
    assert.equal(responses[index].headers['cache-control'], 'no-store');
    assert.equal(responses[index].body.data.accessToken, `access-${token}`);
    assert.equal(responses[index].body.data.refreshToken, `rotated-${token}`);
  }
});

test('native logout revokes the current session and reports provider failure', async (t) => {
  t.mock.method(auth.supabaseAdmin.auth, 'getUser', async () => ({
    data: { user: { id: 'mobile-user', email: 'farmer@example.com' } },
    error: null,
  }));
  const signOut = t.mock.fn(async () => ({ error: null }));
  t.mock.method(auth, 'createAuthClient', () => ({ auth: { admin: { signOut } } }));

  const logout = () => request(app)
    .post('/api/v1/auth/logout')
    .set('Authorization', 'Bearer mobile-access-token');

  assert.equal((await logout()).status, 200);
  assert.deepEqual(signOut.mock.calls[0].arguments, ['mobile-access-token', 'local']);

  signOut.mock.mockImplementation(async () => ({ error: { code: 'unexpected_failure' } }));
  const failed = await logout();
  assert.equal(failed.status, 502);
  assert.equal(failed.body.error.code, 'AUTH_LOGOUT_FAILED');
});
