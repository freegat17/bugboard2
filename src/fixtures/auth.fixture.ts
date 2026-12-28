import type { APIRequestContext } from '@playwright/test';
import { passwordOf, type Registration, registration } from '@test-data/registration';
import { BaseClient } from '../api/base-client';
import { unique } from '../utils/unique';
import { clientFor, type Schemas, test as base } from './api.fixture';

type Credentials = { email: string; password: string };

type AuthFixtures = {
  /** An account that already exists: its email is taken. */
  registeredAccount: Registration;
  /** A registered account whose password has the maximum length, 100 characters. */
  accountWithLongestPassword: Registration;
  /** A registered account whose password is the text `12345678`. */
  accountWithDigitPassword: Registration;
  /** A tester in a new workspace of its own, deleted after the test. */
  testerAccount: Credentials;
};

async function register(
  request: APIRequestContext,
  account: Registration,
): Promise<{ account: Registration; token: string }> {
  const response = await clientFor(request).send('POST', '/auth/register', { data: account });
  if (response.status() !== 201) {
    throw new Error(`Registering the account answered ${response.status()}: ${await response.text()}`);
  }
  const { token }: Schemas['AuthResponse'] = await response.json();
  return { account, token };
}

// Workspaces are not deleted afterwards: the API has no known way to delete one.
export const test = base.extend<AuthFixtures>({
  registeredAccount: async ({ request }, use) => use((await register(request, registration())).account),
  accountWithLongestPassword: async ({ request }, use) =>
    use((await register(request, registration({ password: passwordOf(100) }))).account),
  accountWithDigitPassword: async ({ request }, use) =>
    use((await register(request, registration({ password: '12345678' }))).account),
  testerAccount: async ({ request }, use) => {
    const { token } = await register(request, registration());
    const admin = new BaseClient(request, token);
    const tester = { email: `${unique('tester')}@example.test`, password: 'Aa1xxxxx' };

    const created = await admin.send('POST', '/users', {
      data: { ...tester, name: 'QA tester (autotests)', role: 'tester' },
    });
    if (created.status() !== 201) {
      throw new Error(`Creating the tester answered ${created.status()}: ${await created.text()}`);
    }
    const { id }: Schemas['User'] = await created.json();

    await use(tester);

    const deleted = await admin.send('DELETE', `/users/${id}`);
    if (deleted.status() !== 204) {
      throw new Error(`Deleting the tester answered ${deleted.status()}: ${await deleted.text()}`);
    }
  },
});
