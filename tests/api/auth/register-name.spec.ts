import { Tag } from '@/config/tags';
import { expect, type Schemas, test } from '@/fixtures';
import { registration } from '@test-data/registration';

// The rule: 1 to 80 characters, both ends included.
const accepted = [
  { length: 1, edge: 'minimum' },
  { length: 80, edge: 'maximum' },
];
const refused = [
  { length: 0, edge: 'one below the minimum', message: 'must NOT have fewer than 1 characters' },
  { length: 81, edge: 'one above the maximum', message: 'must NOT have more than 80 characters' },
];

for (const { length, edge } of accepted) {
  test(`201: name of ${length} characters (${edge})`, { tag: [Tag.auth] }, async ({ api }) => {
    const data = registration({ name: 'n'.repeat(length) });

    const response = await api.send('POST', '/auth/register', { data });

    expect(response.status()).toBe(201);
    const body: Schemas['AuthResponse'] = await response.json();
    expect(body).toMatchSchema('AuthResponse');
    expect(body.user.name).toBe(data.name);
  });
}

for (const { length, edge, message } of refused) {
  test(`422: name of ${length} characters (${edge})`, { tag: [Tag.auth] }, async ({ api }) => {
    const response = await api.send('POST', '/auth/register', { data: registration({ name: 'n'.repeat(length) }) });

    expect(response.status()).toBe(422);
    const body: Schemas['Error'] = await response.json();
    expect(body).toMatchSchema('Error');
    expect(body.code).toBe('VALIDATION_ERROR');
    expect(body.details).toEqual([{ path: '/name', message }]);
  });
}
