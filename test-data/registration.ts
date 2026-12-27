import type { Body } from '@/fixtures';
import { unique } from '@/utils/unique';

export type Registration = Body<'/auth/register', 'post'>;

/** A valid body for `POST /auth/register` with a new email; pass only the fields the test is about. */
export const registration = (fields: Partial<Registration> = {}): Registration => ({
  email: `${unique('register')}@example.test`,
  name: 'QA register (autotests)',
  password: 'Aa1xxxxx',
  ...fields,
});

/** A password of an exact length. */
export const passwordOf = (length: number): string => 'Aa1'.padEnd(length, 'x').slice(0, length);

/**
 * A new, well-formed email of an exact length (170 to 201). The part before `@` stays within 64 characters
 * and each part of the domain within 63, so the total length is the only thing that can be wrong.
 */
export const emailOf = (length: number): string => {
  const domain = `@${'d'.repeat(62)}.${'d'.repeat(62)}.example.test`;
  return unique('email').padEnd(length - domain.length, 'x') + domain;
};
