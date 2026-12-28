import type { APIResponse } from '@playwright/test';
import type { BaseClient } from '@/api/base-client';
import { Tag } from '@/config/tags';
import { expect, type Schemas, test } from '@/fixtures';
import { newTester } from '@test-data/user';

/** Far above any real id on the service. */
const UNKNOWN_ID = 999999999;

async function expectError(response: APIResponse, status: number, code: string): Promise<Schemas['Error']> {
  expect(response.status()).toBe(status);
  const body: Schemas['Error'] = await response.json();
  expect(body).toMatchSchema('Error');
  expect(body.code).toBe(code);
  return body;
}

async function listedIds(client: BaseClient): Promise<number[]> {
  const response = await client.send('GET', '/users');
  expect(response.status(), 'GET /users').toBe(200);
  const users: Schemas['User'][] = await response.json();
  return users.map((user) => user.id);
}

async function loginStatus(api: BaseClient, { email, password }: { email: string; password: string }) {
  const response = await api.send('POST', '/auth/login', { data: { email, password } });
  return response.status();
}

test('204: admin deletes a tester, who leaves the list and cannot log in', { tag: [Tag.smoke, Tag.users] }, async ({
  api,
  adminApi,
  disposableTester,
}) => {
  const response = await adminApi.send('DELETE', `/users/${disposableTester.id}`);

  expect(response.status()).toBe(204);
  expect(await response.text()).toBe('');
  expect(await listedIds(adminApi), 'GET /users after DELETE').not.toContain(disposableTester.id);
  expect(await loginStatus(api, disposableTester), 'login of the deleted user').toBe(401);
});

test('204: the email of a deleted user is free again', { tag: [Tag.users] }, async ({
  adminApi,
  disposableTester: { id, email },
  postUser,
}) => {
  const response = await adminApi.send('DELETE', `/users/${id}`);

  expect(response.status()).toBe(204);
  const again = await postUser(newTester({ email }));
  expect(again.status(), 'POST /users with the same email').toBe(201);
  const body: Schemas['User'] = await again.json();
  expect(body.id, 'a new user, not the old one').not.toBe(id);
});

test('204: a second admin can delete the one who registered the workspace', { tag: [Tag.users] }, async ({
  ownWorkspace,
}) => {
  const second = await ownWorkspace.logIn(await ownWorkspace.addUser({ role: 'admin' }));

  const response = await second.send('DELETE', `/users/${ownWorkspace.owner.id}`);

  expect(response.status()).toBe(204);
  const me = await ownWorkspace.admin.send('GET', '/me');
  expect(me.status(), 'GET /me with the token of the deleted admin').toBe(401);
  expect(await listedIds(second), 'GET /users after DELETE').not.toContain(ownWorkspace.owner.id);
});

test('204: the ticket and comment of a deleted tester stay without an author', { tag: [Tag.users] }, async ({
  ownWorkspace: { admin },
  testerWithTicket: { testerId, ticketId, commentId },
}) => {
  const response = await admin.send('DELETE', `/users/${testerId}`);

  expect(response.status()).toBe(204);
  const ticket = await admin.send('GET', `/tickets/${ticketId}`);
  expect(ticket.status(), 'GET /tickets/{id}').toBe(200);
  const ticketBody: Schemas['Ticket'] = await ticket.json();
  expect(ticketBody).toMatchSchema('Ticket');
  expect(ticketBody).toMatchObject({ reporterId: null, assigneeId: null });
  const comments = await admin.send('GET', `/tickets/${ticketId}/comments`);
  expect(comments.status(), 'GET /tickets/{id}/comments').toBe(200);
  const list: Schemas['Comment'][] = await comments.json();
  expect(list).toMatchArrayOf('Comment');
  expect(list.map(({ id, authorId }) => ({ id, authorId }))).toEqual([{ id: commentId, authorId: null }]);
});

test('401: without a token, the user stays', { tag: [Tag.users] }, async ({ api, adminApi, disposableTester }) => {
  const response = await api.send('DELETE', `/users/${disposableTester.id}`);

  await expectError(response, 401, 'UNAUTHORIZED');
  expect(await listedIds(adminApi)).toContain(disposableTester.id);
});

// The caller is a temporary tester, never the shared one: a broken check would delete the caller.
test('403: a tester cannot delete another user or themselves', { tag: [Tag.users] }, async ({
  api,
  adminApi,
  clientWith,
  disposableTester,
  secondDisposableTester,
}) => {
  const login = await api.send('POST', '/auth/login', {
    data: { email: disposableTester.email, password: disposableTester.password },
  });
  expect(login.status(), 'POST /auth/login').toBe(200);
  const { token }: Schemas['AuthResponse'] = await login.json();
  const tester = clientWith(token);

  const other = await tester.send('DELETE', `/users/${secondDisposableTester.id}`);
  const self = await tester.send('DELETE', `/users/${disposableTester.id}`);

  await expectError(other, 403, 'FORBIDDEN');
  await expectError(self, 403, 'FORBIDDEN');
  const ids = await listedIds(adminApi);
  expect(ids).toContain(secondDisposableTester.id);
  expect(ids).toContain(disposableTester.id);
});

test('404: unknown id', { tag: [Tag.users] }, async ({ adminApi }) => {
  const response = await adminApi.send('DELETE', `/users/${UNKNOWN_ID}`);

  await expectError(response, 404, 'NOT_FOUND');
});

test('404: a user that is already deleted', { tag: [Tag.users] }, async ({ adminApi, disposableTester: { id } }) => {
  const first = await adminApi.send('DELETE', `/users/${id}`);
  expect(first.status(), 'first DELETE').toBe(204);

  const response = await adminApi.send('DELETE', `/users/${id}`);

  await expectError(response, 404, 'NOT_FOUND');
});

test('404: a user of another workspace is not deleted', { tag: [Tag.users] }, async ({
  api,
  adminApi,
  ownWorkspace,
}) => {
  const foreign = await ownWorkspace.addUser();

  const response = await adminApi.send('DELETE', `/users/${foreign.id}`);

  await expectError(response, 404, 'NOT_FOUND');
  expect(await loginStatus(api, foreign), 'login of the user of the other workspace').toBe(200);
});

// 422 is not in the API description: seen on the real service.
for (const id of ['0', '-1', 'abc', '1.5']) {
  test(`422: id ${id}`, { tag: [Tag.users] }, async ({ adminApi }) => {
    const response = await adminApi.send('DELETE', `/users/${id}`);

    const body = await expectError(response, 422, 'VALIDATION_ERROR');
    expect(body.details?.map((detail) => detail.path)).toEqual(['/id']);
  });
}

// Without a token nothing can be deleted, so the lowest valid id is safe to send.
test('401: id 1, the lowest valid one, without a token', { tag: [Tag.users] }, async ({ api }) => {
  const response = await api.send('DELETE', '/users/1');

  await expectError(response, 401, 'UNAUTHORIZED');
});

test('422: id 0 without a token', { tag: [Tag.users] }, async ({ api }) => {
  const response = await api.send('DELETE', '/users/0');

  await expectError(response, 422, 'VALIDATION_ERROR');
});

test('409: an admin cannot delete themselves, alone or next to another admin', { tag: [Tag.users] }, async ({
  ownWorkspace: { owner, admin, addUser },
}) => {
  const alone = await admin.send('DELETE', `/users/${owner.id}`);
  await expectError(alone, 409, 'CANNOT_DELETE_SELF');

  await addUser({ role: 'admin' });
  const withAnother = await admin.send('DELETE', `/users/${owner.id}`);

  await expectError(withAnother, 409, 'CANNOT_DELETE_SELF');
  expect(await listedIds(admin), 'the admin is still there, and the token works').toContain(owner.id);
});
