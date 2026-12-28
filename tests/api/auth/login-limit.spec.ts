import type { BaseClient } from '@/api/base-client';
import { Tag } from '@/config/tags';
import { expect, type Schemas, test } from '@/fixtures';
import { registration } from '@test-data/registration';

// The rule: 10 login attempts a minute for one email.
const LIMIT = 10;

/** Uses up the limit with wrong passwords and returns the status of every attempt. */
async function useUpLimit(api: BaseClient, email: string): Promise<number[]> {
  const statuses: number[] = [];
  for (let attempt = 1; attempt <= LIMIT; attempt++) {
    const response = await api.send('POST', '/auth/login', { data: { email, password: 'wrong-password' } });
    statuses.push(response.status());
  }
  return statuses;
}

test('429: the 11th attempt in a minute', { tag: [Tag.auth] }, async ({ api }) => {
  const { email } = registration();

  expect(await useUpLimit(api, email), 'attempts 1 to 10').toEqual(Array(LIMIT).fill(401));
  const response = await api.send('POST', '/auth/login', { data: { email, password: 'wrong-password' } });

  expect(response.status(), 'attempt 11').toBe(429);
  const body: Schemas['Error'] = await response.json();
  expect(body).toMatchSchema('Error');
  expect(body.code).toBe('RATE_LIMITED');
  const retryAfter = Number(response.headers()['retry-after']);
  expect(retryAfter).toBeGreaterThanOrEqual(1);
  expect(retryAfter).toBeLessThanOrEqual(60);
});

test('429: a blocked email stays blocked, another email does not', { tag: [Tag.auth] }, async ({
  api,
  registeredAccount: { email, password },
}) => {
  expect(await useUpLimit(api, email), 'attempts 1 to 10').toEqual(Array(LIMIT).fill(401));

  const correct = await api.send('POST', '/auth/login', { data: { email, password } });
  expect(correct.status(), 'the correct password').toBe(429);

  const upper = await api.send('POST', '/auth/login', { data: { email: email.toUpperCase(), password } });
  expect(upper.status(), 'the same email in capital letters').toBe(429);

  const other = await api.send('POST', '/auth/login', { data: { email: registration().email, password } });
  expect(other.status(), 'another email').toBe(401);
});
