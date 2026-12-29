import type { APIResponse } from '@playwright/test';
import { registration } from '@test-data/registration';
import { newTester } from '@test-data/user';
import { BaseClient } from '../api/base-client';
import { unique } from '../utils/unique';
import { type Body, clientFor, type Schemas, test as base } from './api.fixture';

type Account = { id: number; email: string; password: string };
type Login = { email: string; password: string };
type NamedAccount = Account & { name: string };

/** A new workspace of its own: its admin (the one who registered it) and a way to add users to it. */
type OwnWorkspace = {
  owner: Schemas['User'];
  /** The owner's token, for a browser session. */
  token: string;
  admin: BaseClient;
  addUser: (fields?: Partial<Body<'/users', 'post'>>) => Promise<Account>;
  logIn: (account: Login) => Promise<BaseClient>;
};

type UsersFixtures = {
  /** A tester of its own in the shared workspace. The test may delete it; otherwise it is deleted after. */
  disposableTester: Account;
  /** A second one, for a test that needs two users. */
  secondDisposableTester: Account;
  /**
   * `POST /users` as given, by the shared admin unless another client is passed. Whatever it creates in
   * the shared workspace is deleted after the test, also when the test expected a refusal.
   */
  postUser: (data: unknown, client?: BaseClient) => Promise<APIResponse>;
  ownWorkspace: OwnWorkspace;
  /** A tester in `ownWorkspace`, already logged in: `session` is what a browser needs. */
  ownTester: NamedAccount & { session: Pick<Schemas['AuthResponse'], 'token' | 'user'> };
  /** One more tester in `ownWorkspace`, next to `ownTester`. */
  ownColleague: NamedAccount;
  /** Two testers in `ownWorkspace`: one to remove and one that must stay. */
  twoTesters: { removed: NamedAccount; kept: NamedAccount };
  /** A tester in `ownWorkspace` who reported a ticket, is its assignee and commented on it. */
  testerWithTicket: { testerId: number; ticketId: number; commentId: number };
  /** Two more admins in `ownWorkspace`, next to its owner: one to remove and one that must stay. */
  twoAdmins: { removed: NamedAccount; kept: NamedAccount };
};

async function expectStatus(response: APIResponse, status: number, what: string): Promise<void> {
  if (response.status() !== status) {
    throw new Error(`${what} answered ${response.status()}: ${await response.text()}`);
  }
}

async function addAccount(admin: BaseClient, fields: Partial<Body<'/users', 'post'>> = {}): Promise<Account> {
  const user = newTester(fields);
  const created = await admin.send('POST', '/users', { data: user });
  await expectStatus(created, 201, 'Creating the user');
  const { id }: Schemas['User'] = await created.json();
  return { id, email: user.email, password: user.password };
}

async function removeAccount(admin: BaseClient, id: number): Promise<void> {
  const deleted = await admin.send('DELETE', `/users/${id}`);
  // 404: the test has deleted it already.
  if (![204, 404].includes(deleted.status())) {
    throw new Error(`Deleting the user answered ${deleted.status()}: ${await deleted.text()}`);
  }
}

export const test = base.extend<UsersFixtures>({
  disposableTester: async ({ adminApi }, use) => {
    const account = await addAccount(adminApi);
    await use(account);
    await removeAccount(adminApi, account.id);
  },
  secondDisposableTester: async ({ adminApi }, use) => {
    const account = await addAccount(adminApi);
    await use(account);
    await removeAccount(adminApi, account.id);
  },
  postUser: async ({ adminApi }, use) => {
    const created: number[] = [];

    await use(async (data, client = adminApi) => {
      const response = await client.send('POST', '/users', { data });
      if (response.status() === 201) {
        const { id }: Schemas['User'] = await response.json();
        created.push(id);
      }
      return response;
    });

    for (const id of created) await removeAccount(adminApi, id);
  },
  // Not deleted afterwards: the API has no known way to delete a workspace.
  ownWorkspace: async ({ request }, use) => {
    const api = clientFor(request);
    const registered = await api.send('POST', '/auth/register', { data: registration() });
    await expectStatus(registered, 201, 'Registering the workspace');
    const { token, user }: Schemas['AuthResponse'] = await registered.json();
    const admin = new BaseClient(request, token);

    await use({
      owner: user,
      token,
      admin,
      addUser: (fields) => addAccount(admin, fields),
      logIn: async ({ email, password }) => {
        const response = await api.send('POST', '/auth/login', { data: { email, password } });
        await expectStatus(response, 200, 'Logging in');
        const body: Schemas['AuthResponse'] = await response.json();
        return new BaseClient(request, body.token);
      },
    });
  },
  ownTester: async ({ request, ownWorkspace }, use) => {
    const name = unique('tester');
    const account = await ownWorkspace.addUser({ name });
    const response = await clientFor(request).send('POST', '/auth/login', {
      data: { email: account.email, password: account.password },
    });
    await expectStatus(response, 200, 'Logging in');
    const { token, user }: Schemas['AuthResponse'] = await response.json();
    await use({ ...account, name, session: { token, user } });
  },
  ownColleague: async ({ ownWorkspace }, use) => {
    const name = unique('tester');
    await use({ ...(await ownWorkspace.addUser({ name })), name });
  },
  twoTesters: async ({ ownWorkspace }, use) => {
    const add = async (): Promise<NamedAccount> => {
      const name = unique('tester');
      return { ...(await ownWorkspace.addUser({ name })), name };
    };
    await use({ removed: await add(), kept: await add() });
  },
  twoAdmins: async ({ ownWorkspace }, use) => {
    const add = async (): Promise<NamedAccount> => {
      const name = unique('admin');
      return { ...(await ownWorkspace.addUser({ name, role: 'admin' })), name };
    };
    await use({ removed: await add(), kept: await add() });
  },
  testerWithTicket: async ({ ownWorkspace }, use) => {
    const account = await ownWorkspace.addUser();
    const tester = await ownWorkspace.logIn(account);
    const projects = await tester.send('GET', '/projects');
    await expectStatus(projects, 200, 'Reading the projects');
    const [project]: Schemas['Project'][] = await projects.json();
    const createdTicket = await tester.send('POST', '/tickets', {
      data: { projectId: project.id, title: 'qa-pw ticket of a deleted user', assigneeId: account.id },
    });
    await expectStatus(createdTicket, 201, 'Creating the ticket');
    const ticket: Schemas['Ticket'] = await createdTicket.json();
    const createdComment = await tester.send('POST', `/tickets/${ticket.id}/comments`, {
      data: { body: 'qa-pw comment of a deleted user' },
    });
    await expectStatus(createdComment, 201, 'Creating the comment');
    const comment: Schemas['Comment'] = await createdComment.json();
    // Without this, a service that stores no author at all would pass the check for empty references.
    const stored = [ticket.reporterId, ticket.assigneeId, comment.authorId];
    if (stored.some((id) => id !== account.id)) {
      throw new Error(`Before the deletion reporter, assignee and author are ${stored.join(', ')}, not ${account.id}`);
    }

    await use({ testerId: account.id, ticketId: ticket.id, commentId: comment.id });
  },
});
