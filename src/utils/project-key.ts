import { randomInt } from 'node:crypto';

/** A project key: capital Latin letters, `^[A-Z]{2,6}$` in the API description. `unique()` cannot build one. */
export function projectKey(length = 6): string {
  return Array.from({ length }, () => String.fromCharCode(65 + randomInt(26))).join('');
}
