import { newTester } from '@test-data/user';
import { type Schemas, test as base } from './api.fixture';

type DisposableTester = { id: number; email: string; password: string };

type UsersFixtures = {
  /** A tester of its own in the shared workspace. The test may delete it; otherwise it is deleted after. */
  disposableTester: DisposableTester;
};

export const test = base.extend<UsersFixtures>({
  disposableTester: async ({ adminApi }, use) => {
    const tester = newTester();
    const created = await adminApi.send('POST', '/users', { data: tester });
    if (created.status() !== 201) {
      throw new Error(`Creating the tester answered ${created.status()}: ${await created.text()}`);
    }
    const { id }: Schemas['User'] = await created.json();

    await use({ id, email: tester.email, password: tester.password });

    // 404: the test has deleted it already.
    const deleted = await adminApi.send('DELETE', `/users/${id}`);
    if (![204, 404].includes(deleted.status())) {
      throw new Error(`Deleting the tester answered ${deleted.status()}: ${await deleted.text()}`);
    }
  },
});
