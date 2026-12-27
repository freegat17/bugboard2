import { Tag } from '@/config/tags';
import { expect, type Schemas, test } from '@/fixtures';
import { registration } from '@test-data/registration';

for (const field of ['email', 'name', 'password'] as const) {
  test(`422: ${field} is missing`, { tag: [Tag.auth] }, async ({ api }) => {
    // A field set to `undefined` is left out of the JSON that is sent.
    const data = { ...registration(), [field]: undefined };

    const response = await api.send('POST', '/auth/register', { data });

    expect(response.status()).toBe(422);
    const body: Schemas['Error'] = await response.json();
    expect(body).toMatchSchema('Error');
    expect(body.code).toBe('VALIDATION_ERROR');
    expect(body.details).toEqual([{ path: field, message: `must have required property '${field}'` }]);
  });
}

test('422: a field the API does not know (role)', { tag: [Tag.auth] }, async ({ api }) => {
  const response = await api.send('POST', '/auth/register', { data: { ...registration(), role: 'tester' } });

  expect(response.status()).toBe(422);
  const body: Schemas['Error'] = await response.json();
  expect(body).toMatchSchema('Error');
  expect(body.code).toBe('VALIDATION_ERROR');
  expect(body.details).toEqual([{ path: 'role', message: 'must NOT have additional properties' }]);
});
