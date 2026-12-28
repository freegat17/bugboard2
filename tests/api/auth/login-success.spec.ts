import { Tag } from '@/config/tags';
import { expect, type Schemas, test } from '@/fixtures';

test('200: admin logs in and the token works', { tag: [Tag.smoke, Tag.auth] }, async ({
  api,
  clientWith,
  registeredAccount: { email, name, password },
}) => {
  const response = await api.send('POST', '/auth/login', { data: { email, password } });

  expect(response.status()).toBe(200);
  const body: Schemas['AuthResponse'] = await response.json();
  expect(body).toMatchSchema('AuthResponse');
  expect(body.user.email).toBe(email);
  expect(body.user.name).toBe(name);
  expect(body.user.role).toBe('admin');
  // The schema allows extra fields: nothing else, such as a password hash, may come back.
  expect(Object.keys(body.user).sort()).toEqual(['createdAt', 'email', 'id', 'name', 'role']);

  const me = await clientWith(body.token).send('GET', '/me');
  expect(me.status(), 'GET /me with the new token').toBe(200);
  const user: Schemas['User'] = await me.json();
  expect(user, 'GET /me').toMatchSchema('User');
  expect(user.id, 'GET /me: another user').toBe(body.user.id);
});

test('200: tester logs in', { tag: [Tag.auth] }, async ({ api, testerAccount: { email, password } }) => {
  const response = await api.send('POST', '/auth/login', { data: { email, password } });

  expect(response.status()).toBe(200);
  const body: Schemas['AuthResponse'] = await response.json();
  expect(body).toMatchSchema('AuthResponse');
  expect(body.user.email).toBe(email);
  expect(body.user.role).toBe('tester');
});

test('200: email in capital letters', { tag: [Tag.auth] }, async ({ api, registeredAccount: { email, password } }) => {
  const response = await api.send('POST', '/auth/login', { data: { email: email.toUpperCase(), password } });

  expect(response.status()).toBe(200);
  const body: Schemas['AuthResponse'] = await response.json();
  expect(body).toMatchSchema('AuthResponse');
  expect(body.user.email).toBe(email);
});

// The description says the password is text; accepting a number is intended (confirmed by the user).
test('200: password sent as a number', { tag: [Tag.auth] }, async ({
  api,
  accountWithDigitPassword: { email, password },
}) => {
  const response = await api.send('POST', '/auth/login', { data: { email, password: Number(password) } });

  expect(response.status()).toBe(200);
  const body: Schemas['AuthResponse'] = await response.json();
  expect(body).toMatchSchema('AuthResponse');
  expect(body.user.email).toBe(email);
});

test('200: a second login keeps the first token valid', { tag: [Tag.auth] }, async ({
  api,
  clientWith,
  registeredAccount: { email, password },
}) => {
  const first = await api.send('POST', '/auth/login', { data: { email, password } });
  expect(first.status(), 'first login').toBe(200);
  const { token }: Schemas['AuthResponse'] = await first.json();

  const second = await api.send('POST', '/auth/login', { data: { email, password } });
  expect(second.status(), 'second login').toBe(200);

  const me = await clientWith(token).send('GET', '/me');
  expect(me.status(), 'GET /me with the first token').toBe(200);
});
