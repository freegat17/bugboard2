import { Tag } from '@/config/tags';
import { expect, type Schemas, test } from '@/fixtures';
import { emailOf, registration } from '@test-data/registration';

test('201: email of 200 characters (maximum)', { tag: [Tag.auth] }, async ({ api }) => {
  const data = registration({ email: emailOf(200) });
  expect(data.email, 'test data: email length').toHaveLength(200);

  const response = await api.send('POST', '/auth/register', { data });

  expect(response.status()).toBe(201);
  const body: Schemas['AuthResponse'] = await response.json();
  expect(body).toMatchSchema('AuthResponse');
  expect(body.user.email).toBe(data.email);
});

test('422: email of 201 characters (one above the maximum)', { tag: [Tag.auth] }, async ({ api }) => {
  const data = registration({ email: emailOf(201) });
  expect(data.email, 'test data: email length').toHaveLength(201);

  const response = await api.send('POST', '/auth/register', { data });

  expect(response.status()).toBe(422);
  const body: Schemas['Error'] = await response.json();
  expect(body).toMatchSchema('Error');
  expect(body.code).toBe('VALIDATION_ERROR');
  expect(body.details).toEqual([{ path: '/email', message: 'must NOT have more than 200 characters' }]);
});

test('422: malformed email', { tag: [Tag.auth] }, async ({ api }) => {
  const response = await api.send('POST', '/auth/register', { data: registration({ email: 'qa-pw-not-an-email' }) });

  expect(response.status()).toBe(422);
  const body: Schemas['Error'] = await response.json();
  expect(body).toMatchSchema('Error');
  expect(body.code).toBe('VALIDATION_ERROR');
  expect(body.details).toEqual([{ path: '/email', message: 'must match format "email"' }]);
});

test('409: email already registered, in any letter case', { tag: [Tag.auth] }, async ({ api, registeredAccount }) => {
  const same = await api.send('POST', '/auth/register', { data: registration({ email: registeredAccount.email }) });
  expect(same.status(), 'the same email').toBe(409);
  const sameBody: Schemas['Error'] = await same.json();
  expect(sameBody, 'the same email').toMatchSchema('Error');
  expect(sameBody.code, 'the same email').toBe('EMAIL_TAKEN');

  const upper = await api.send('POST', '/auth/register', {
    data: registration({ email: registeredAccount.email.toUpperCase() }),
  });
  expect(upper.status(), 'the same email in capital letters').toBe(409);
  const upperBody: Schemas['Error'] = await upper.json();
  expect(upperBody, 'the same email in capital letters').toMatchSchema('Error');
  expect(upperBody.code, 'the same email in capital letters').toBe('EMAIL_TAKEN');
});
