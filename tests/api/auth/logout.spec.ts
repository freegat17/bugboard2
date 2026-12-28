import type { BaseClient } from '@/api/base-client';
import { Tag } from '@/config/tags';
import { expect, type Schemas, test } from '@/fixtures';

// Every test logs out only a session it started itself: the saved role tokens are never used here.
async function logIn(api: BaseClient, { email, password }: { email: string; password: string }): Promise<string> {
  const response = await api.send('POST', '/auth/login', { data: { email, password } });
  expect(response.status(), 'POST /auth/login').toBe(200);
  const { token }: Schemas['AuthResponse'] = await response.json();
  return token;
}

test('204: admin logs out and the token stops working', { tag: [Tag.smoke, Tag.auth] }, async ({
  api,
  clientWith,
  registeredAccount,
}) => {
  const session = clientWith(await logIn(api, registeredAccount));
  const before = await session.send('GET', '/me');
  expect(before.status(), 'GET /me before logout').toBe(200);

  const response = await session.send('POST', '/auth/logout');

  expect(response.status()).toBe(204);
  expect(await response.text()).toBe('');

  const after = await session.send('GET', '/me');
  expect(after.status(), 'GET /me after logout').toBe(401);
  const body: Schemas['Error'] = await after.json();
  expect(body, 'GET /me after logout').toMatchSchema('Error');
  expect(body.code, 'GET /me after logout').toBe('UNAUTHORIZED');
});

test('204: tester logs out and the token stops working', { tag: [Tag.auth] }, async ({
  api,
  clientWith,
  testerAccount,
}) => {
  const session = clientWith(await logIn(api, testerAccount));
  const before = await session.send('GET', '/me');
  expect(before.status(), 'GET /me before logout').toBe(200);

  const response = await session.send('POST', '/auth/logout');

  expect(response.status()).toBe(204);

  const after = await session.send('GET', '/me');
  expect(after.status(), 'GET /me after logout').toBe(401);
});

test('401: a second logout with the same token', { tag: [Tag.auth] }, async ({
  api,
  clientWith,
  registeredAccount,
}) => {
  const session = clientWith(await logIn(api, registeredAccount));
  const first = await session.send('POST', '/auth/logout');
  expect(first.status(), 'first logout').toBe(204);

  const response = await session.send('POST', '/auth/logout');

  expect(response.status()).toBe(401);
  const body: Schemas['Error'] = await response.json();
  expect(body).toMatchSchema('Error');
  expect(body.code).toBe('UNAUTHORIZED');
});

test('401: logout without a token', { tag: [Tag.auth] }, async ({ api }) => {
  const response = await api.send('POST', '/auth/logout');

  expect(response.status()).toBe(401);
  const body: Schemas['Error'] = await response.json();
  expect(body).toMatchSchema('Error');
  expect(body.code).toBe('UNAUTHORIZED');
});

test('401: logout with a made-up token', { tag: [Tag.auth] }, async ({ clientWith }) => {
  const response = await clientWith('qa-pw-not-a-token').send('POST', '/auth/logout');

  expect(response.status()).toBe(401);
  const body: Schemas['Error'] = await response.json();
  expect(body).toMatchSchema('Error');
  expect(body.code).toBe('UNAUTHORIZED');
});

test('204: logout ends only its own session', { tag: [Tag.auth] }, async ({ api, clientWith, registeredAccount }) => {
  const firstToken = await logIn(api, registeredAccount);
  const secondToken = await logIn(api, registeredAccount);
  // With one shared token the checks below would say nothing about another session.
  expect(secondToken, 'two logins returned the same token').not.toBe(firstToken);

  const response = await clientWith(firstToken).send('POST', '/auth/logout');

  expect(response.status()).toBe(204);

  const ended = await clientWith(firstToken).send('GET', '/me');
  expect(ended.status(), 'GET /me with the logged out token').toBe(401);
  const other = await clientWith(secondToken).send('GET', '/me');
  expect(other.status(), 'GET /me with the other session').toBe(200);
});

test('200: logging in again after logout', { tag: [Tag.auth] }, async ({ api, clientWith, registeredAccount }) => {
  const oldToken = await logIn(api, registeredAccount);
  const logout = await clientWith(oldToken).send('POST', '/auth/logout');
  expect(logout.status(), 'logout').toBe(204);

  const response = await api.send('POST', '/auth/login', {
    data: { email: registeredAccount.email, password: registeredAccount.password },
  });

  expect(response.status()).toBe(200);
  const body: Schemas['AuthResponse'] = await response.json();
  expect(body).toMatchSchema('AuthResponse');
  expect(body.token).not.toBe(oldToken);

  const fresh = await clientWith(body.token).send('GET', '/me');
  expect(fresh.status(), 'GET /me with the new token').toBe(200);
  const old = await clientWith(oldToken).send('GET', '/me');
  expect(old.status(), 'GET /me with the old token').toBe(401);
});
