import { Tag } from '@/config/tags';
import { expect, type Schemas, test } from '@/fixtures';
import { passwordOf, registration } from '@test-data/registration';

// The rule: 8 to 100 characters, both ends included.
const accepted = [
  { length: 8, edge: 'minimum', tag: [Tag.smoke, Tag.auth] },
  { length: 100, edge: 'maximum', tag: [Tag.auth] },
];
const refused = [
  { length: 7, edge: 'one below the minimum', message: 'must NOT have fewer than 8 characters' },
  { length: 101, edge: 'one above the maximum', message: 'must NOT have more than 100 characters' },
];

for (const { length, edge, tag } of accepted) {
  test(`201: password of ${length} characters (${edge})`, { tag }, async ({ api }) => {
    const data = registration({ password: passwordOf(length) });

    const response = await api.send('POST', '/auth/register', { data });

    expect(response.status()).toBe(201);
    const body: Schemas['AuthResponse'] = await response.json();
    expect(body).toMatchSchema('AuthResponse');
    expect(body.user.email).toBe(data.email);
    expect(body.user.name).toBe(data.name);
    expect(body.user.role).toBe('admin');
  });
}

for (const { length, edge, message } of refused) {
  test(`422: password of ${length} characters (${edge})`, { tag: [Tag.auth] }, async ({ api }) => {
    const response = await api.send('POST', '/auth/register', { data: registration({ password: passwordOf(length) }) });

    expect(response.status()).toBe(422);
    const body: Schemas['Error'] = await response.json();
    expect(body).toMatchSchema('Error');
    expect(body.code).toBe('VALIDATION_ERROR');
    // Exactly one problem, in the password: the refusal has no other cause.
    expect(body.details).toEqual([{ path: '/password', message }]);
  });
}

test('201: an email refused for a short password can still register', { tag: [Tag.auth] }, async ({ api }) => {
  const data = registration({ password: passwordOf(8) });

  const refusal = await api.send('POST', '/auth/register', { data: { ...data, password: passwordOf(7) } });
  expect(refusal.status(), 'first registration, 7 characters').toBe(422);

  const response = await api.send('POST', '/auth/register', { data });
  expect(response.status(), 'second registration, same email, 8 characters').toBe(201);
  const body: Schemas['AuthResponse'] = await response.json();
  expect(body).toMatchSchema('AuthResponse');
  expect(body.user.email).toBe(data.email);
});

test('401: login with only the last of 100 password characters changed', { tag: [Tag.auth] }, async ({
  api,
  accountWithLongestPassword: { email, password },
}) => {
  const exact = await api.send('POST', '/auth/login', { data: { email, password } });
  expect(exact.status(), 'login with the exact password').toBe(200);

  const changed = await api.send('POST', '/auth/login', { data: { email, password: `${password.slice(0, 99)}y` } });
  expect(changed.status(), 'login with the last character changed').toBe(401);
  const body: Schemas['Error'] = await changed.json();
  expect(body).toMatchSchema('Error');
  expect(body.code).toBe('UNAUTHORIZED');
});
