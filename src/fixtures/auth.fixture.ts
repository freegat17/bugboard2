import type { APIRequestContext } from '@playwright/test';
import { passwordOf, type Registration, registration } from '@test-data/registration';
import { clientFor, test as base } from './api.fixture';

type AuthFixtures = {
  /** An account that already exists: its email is taken. */
  registeredAccount: Registration;
  /** A registered account whose password has the maximum length, 100 characters. */
  accountWithLongestPassword: Registration;
};

async function register(request: APIRequestContext, account: Registration): Promise<Registration> {
  const response = await clientFor(request).send('POST', '/auth/register', { data: account });
  if (response.status() !== 201) {
    throw new Error(`Registering the account answered ${response.status()}: ${await response.text()}`);
  }
  return account;
}

// Nothing is deleted afterwards: the API has no known way to delete a workspace.
export const test = base.extend<AuthFixtures>({
  registeredAccount: async ({ request }, use) => use(await register(request, registration())),
  accountWithLongestPassword: async ({ request }, use) =>
    use(await register(request, registration({ password: passwordOf(100) }))),
});
