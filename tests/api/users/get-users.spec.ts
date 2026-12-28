import type { BaseClient } from '@/api/base-client';
import { Tag } from '@/config/tags';
import { expect, readAuthState, type Schemas, test } from '@/fixtures';

const USER_FIELDS = 'createdAt,email,id,name,role';

async function listUsers(client: BaseClient): Promise<Schemas['User'][]> {
  const response = await client.send('GET', '/users');
  expect(response.status(), 'GET /users').toBe(200);
  const users: Schemas['User'][] = await response.json();
  expect(users).toMatchArrayOf('User');
  return users;
}

/** Users with a field more or less than documented: the schema alone would let a password hash through. */
const withOtherFields = (users: Schemas['User'][]) =>
  users.filter((user) => Object.keys(user).sort().join() !== USER_FIELDS);

test('200: admin sees the users of the workspace and only their public fields', { tag: [Tag.smoke, Tag.users] }, async ({
  adminApi,
  disposableTester: { id, email },
}) => {
  const users = await listUsers(adminApi);

  expect(users.find((user) => user.id === id)).toMatchObject({ email, name: 'QA tester (autotests)', role: 'tester' });
  const adminEmail = readAuthState('admin')!.email;
  expect(users.find((user) => user.email === adminEmail)).toMatchObject({ role: 'admin' });
  expect(withOtherFields(users)).toEqual([]);
});

test('200: tester gets the same records as the admin', { tag: [Tag.users] }, async ({
  adminApi,
  testerApi,
  disposableTester: { id },
}) => {
  const adminEmail = readAuthState('admin')!.email;
  const seenByAdmin = await listUsers(adminApi);

  const users = await listUsers(testerApi);

  const own = users.find((user) => user.id === id);
  expect(own, 'the new tester').toBeDefined();
  expect(own).toEqual(seenByAdmin.find((user) => user.id === id));
  const admin = users.find((user) => user.email === adminEmail);
  expect(admin, 'the admin').toBeDefined();
  expect(admin).toEqual(seenByAdmin.find((user) => user.email === adminEmail));
  expect(withOtherFields(users)).toEqual([]);
});

test('200: users of another workspace are not listed', { tag: [Tag.users] }, async ({ adminApi, ownWorkspace }) => {
  const foreign = await ownWorkspace.addUser();
  const foreignEmails = [ownWorkspace.owner.email, foreign.email];

  const shared = await listUsers(adminApi);
  const own = await listUsers(ownWorkspace.admin);

  expect(own.map((user) => user.email).sort(), 'list of the new workspace').toEqual([...foreignEmails].sort());
  // An empty list would also hold no foreign users.
  expect(shared.map((user) => user.email), 'list of the shared workspace').toContain(readAuthState('admin')!.email);
  expect(
    shared.filter((user) => foreignEmails.includes(user.email)),
    'list of the shared workspace',
  ).toEqual([]);
});

test('401: without a token', { tag: [Tag.users] }, async ({ api }) => {
  const response = await api.send('GET', '/users');

  expect(response.status()).toBe(401);
  const body: Schemas['Error'] = await response.json();
  expect(body).toMatchSchema('Error');
  expect(body.code).toBe('UNAUTHORIZED');
});

test('401: with a made-up token', { tag: [Tag.users] }, async ({ clientWith }) => {
  const response = await clientWith('qa-pw-not-a-token').send('GET', '/users');

  expect(response.status()).toBe(401);
  const body: Schemas['Error'] = await response.json();
  expect(body).toMatchSchema('Error');
  expect(body.code).toBe('UNAUTHORIZED');
});
