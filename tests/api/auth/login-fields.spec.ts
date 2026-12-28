import { Tag } from '@/config/tags';
import { expect, type Schemas, test } from '@/fixtures';
import { BadRequestError } from '@/schemas/bad-request';
import { emailOf, passwordOf, registration } from '@test-data/registration';

// Nobody is registered with these emails: a body that passes validation answers 401.
const valid = () => ({ email: registration().email, password: 'Aa1xxxxx' });

const invalid = [
  {
    title: 'no email',
    body: () => ({ password: 'Aa1xxxxx' }),
    // A missing field has no leading slash in `path`, unlike a wrong value.
    detail: { path: 'email', message: "must have required property 'email'" },
  },
  {
    title: 'no password',
    body: () => ({ email: registration().email }),
    detail: { path: 'password', message: "must have required property 'password'" },
  },
  {
    title: 'empty password (one below the minimum)',
    body: () => ({ ...valid(), password: '' }),
    detail: { path: '/password', message: 'must NOT have fewer than 1 characters' },
  },
  {
    title: 'password of 101 characters (one above the maximum)',
    body: () => ({ ...valid(), password: passwordOf(101) }),
    detail: { path: '/password', message: 'must NOT have more than 100 characters' },
  },
  {
    title: 'email of 201 characters (one above the maximum)',
    body: () => ({ ...valid(), email: emailOf(201) }),
    detail: { path: '/email', message: 'must NOT have more than 200 characters' },
  },
  {
    title: 'malformed email',
    body: () => ({ ...valid(), email: 'qa-pw-not-an-email' }),
    detail: { path: '/email', message: 'must match format "email"' },
  },
  {
    title: 'extra field',
    body: () => ({ ...valid(), role: 'admin' }),
    detail: { path: 'role', message: 'must NOT have additional properties' },
  },
];

const passing = [
  { title: 'password of 1 character (minimum)', body: () => ({ ...valid(), password: 'a' }) },
  { title: 'password of 100 characters (maximum)', body: () => ({ ...valid(), password: passwordOf(100) }) },
  { title: 'email of 200 characters (maximum)', body: () => ({ ...valid(), email: emailOf(200) }) },
];

for (const { title, body, detail } of invalid) {
  test(`422: ${title}`, { tag: [Tag.auth] }, async ({ api }) => {
    const response = await api.send('POST', '/auth/login', { data: body() });

    expect(response.status()).toBe(422);
    const error: Schemas['Error'] = await response.json();
    expect(error).toMatchSchema('Error');
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.details).toEqual([detail]);
  });
}

for (const { title, body } of passing) {
  test(`401: ${title} passes validation`, { tag: [Tag.auth] }, async ({ api }) => {
    const response = await api.send('POST', '/auth/login', { data: body() });

    expect(response.status()).toBe(401);
    const error: Schemas['Error'] = await response.json();
    expect(error).toMatchSchema('Error');
    expect(error.code).toBe('UNAUTHORIZED');
  });
}

test('400: broken JSON', { tag: [Tag.auth] }, async ({ api }) => {
  const response = await api.send('POST', '/auth/login', {
    // A Buffer goes out as it is; a string would be turned into valid JSON.
    data: Buffer.from('{"email":'),
    headers: { 'content-type': 'application/json' },
  });

  expect(response.status()).toBe(400);
  const body: unknown = await response.json();
  expect(() => BadRequestError.parse(body)).not.toThrow();
});
