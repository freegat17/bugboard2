import type { BaseClient } from '@/api/base-client';
import { Tag } from '@/config/tags';
import { expect, readAuthState, type Role, type Schemas, test } from '@/fixtures';

const USER_FIELDS = ['createdAt', 'email', 'id', 'name', 'role'];

/**
 * The account of a saved role as the admin's user list shows it. Found by the saved email, not by the id
 * from `/me`: otherwise a `/me` that returns another user would still match.
 */
async function listedUser(adminApi: BaseClient, role: Role): Promise<Schemas['User']> {
  const response = await adminApi.send('GET', '/users');
  expect(response.status(), 'GET /users').toBe(200);
  const users: Schemas['User'][] = await response.json();
  const user = users.find((item) => item.email === readAuthState(role)?.email);
  expect(user, `GET /users: no account with the saved ${role} email`).toBeDefined();
  return user!;
}

test('200: admin gets their own data and nothing else', { tag: [Tag.smoke, Tag.users] }, async ({ adminApi }) => {
  const expected = await listedUser(adminApi, 'admin');

  const response = await adminApi.send('GET', '/me');

  expect(response.status()).toBe(200);
  const body: Schemas['User'] = await response.json();
  expect(body).toMatchSchema('User');
  // The schema allows extra fields: a password hash would pass it.
  expect(Object.keys(body).sort()).toEqual(USER_FIELDS);
  expect(body).toEqual(expected);
  expect(body.role).toBe('admin');
});

test('200: tester gets their own data, not the admin one', { tag: [Tag.users] }, async ({ adminApi, testerApi }) => {
  const expected = await listedUser(adminApi, 'tester');

  const response = await testerApi.send('GET', '/me');

  expect(response.status()).toBe(200);
  const body: Schemas['User'] = await response.json();
  expect(body).toMatchSchema('User');
  expect(Object.keys(body).sort()).toEqual(USER_FIELDS);
  expect(body).toEqual(expected);
  expect(body.role).toBe('tester');
});

test('401: without a token', { tag: [Tag.users] }, async ({ api }) => {
  const response = await api.send('GET', '/me');

  expect(response.status()).toBe(401);
  const body: Schemas['Error'] = await response.json();
  expect(body).toMatchSchema('Error');
  expect(body.code).toBe('UNAUTHORIZED');
});

test('401: with a made-up token', { tag: [Tag.users] }, async ({ clientWith }) => {
  const response = await clientWith('qa-pw-not-a-token').send('GET', '/me');

  expect(response.status()).toBe(401);
  const body: Schemas['Error'] = await response.json();
  expect(body).toMatchSchema('Error');
  expect(body.code).toBe('UNAUTHORIZED');
});

// Not in the API description: seen on the real service.
test('401: the token of a deleted user', { tag: [Tag.users] }, async ({
  api,
  adminApi,
  clientWith,
  disposableTester: { id, email, password },
}) => {
  const login = await api.send('POST', '/auth/login', { data: { email, password } });
  expect(login.status(), 'POST /auth/login').toBe(200);
  const { token }: Schemas['AuthResponse'] = await login.json();
  const session = clientWith(token);
  const before = await session.send('GET', '/me');
  expect(before.status(), 'GET /me before the user is deleted').toBe(200);
  const deleted = await adminApi.send('DELETE', `/users/${id}`);
  expect(deleted.status(), 'DELETE /users/{id}').toBe(204);

  const response = await session.send('GET', '/me');

  expect(response.status()).toBe(401);
  const body: Schemas['Error'] = await response.json();
  expect(body).toMatchSchema('Error');
  expect(body.code).toBe('UNAUTHORIZED');
});

// Not in the API description: seen on the real service.
test('401: a working token without the word Bearer', { tag: [Tag.users] }, async ({ api, adminApi }) => {
  const token = readAuthState('admin')!.token;

  const response = await api.send('GET', '/me', { headers: { Authorization: token } });

  expect(response.status()).toBe(401);
  const body: Schemas['Error'] = await response.json();
  expect(body).toMatchSchema('Error');
  expect(body.code).toBe('UNAUTHORIZED');
  // With a dead token the refusal above would prove nothing.
  const withBearer = await adminApi.send('GET', '/me');
  expect(withBearer.status(), 'GET /me with the same token and Bearer').toBe(200);
});
