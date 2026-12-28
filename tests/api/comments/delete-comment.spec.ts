import type { APIResponse } from '@playwright/test';
import type { BaseClient } from '@/api/base-client';
import { Tag } from '@/config/tags';
import { expect, type Schemas, test } from '@/fixtures';

/** Far above any real id on the service. */
const UNKNOWN_ID = 999999999;

async function expectError(response: APIResponse, status: number, code: string): Promise<Schemas['Error']> {
  expect(response.status()).toBe(status);
  const body: Schemas['Error'] = await response.json();
  expect(body).toMatchSchema('Error');
  expect(body.code).toBe(code);
  return body;
}

async function addComment(client: BaseClient, ticketId: number): Promise<number> {
  const response = await client.send('POST', `/tickets/${ticketId}/comments`, { data: { body: 'qa-pw comment' } });
  expect(response.status(), 'POST comment').toBe(201);
  const { id }: Schemas['Comment'] = await response.json();
  return id;
}

async function commentIds(client: BaseClient, ticketId: number): Promise<number[]> {
  const response = await client.send('GET', `/tickets/${ticketId}/comments`);
  expect(response.status(), 'GET comments').toBe(200);
  const comments: Schemas['Comment'][] = await response.json();
  return comments.map((comment) => comment.id);
}

test('204: the author deletes their comment, only once', { tag: [Tag.smoke, Tag.comments] }, async ({
  ticket,
  firstTester,
}) => {
  const id = await addComment(firstTester.api, ticket.id);
  const kept = await addComment(firstTester.api, ticket.id);

  const response = await firstTester.api.send('DELETE', `/comments/${id}`);

  expect(response.status()).toBe(204);
  expect(await commentIds(firstTester.api, ticket.id), 'GET after DELETE').toEqual([kept]);
  const again = await firstTester.api.send('DELETE', `/comments/${id}`);
  await expectError(again, 404, 'NOT_FOUND');
});

test('204: admin deletes the comment of a tester', { tag: [Tag.comments] }, async ({
  adminApi,
  ticket,
  firstTester,
}) => {
  const id = await addComment(firstTester.api, ticket.id);
  const kept = await addComment(firstTester.api, ticket.id);

  const response = await adminApi.send('DELETE', `/comments/${id}`);

  expect(response.status()).toBe(204);
  expect(await commentIds(adminApi, ticket.id), 'GET after DELETE').toEqual([kept]);
});

test('403: a tester cannot delete the comment of another tester or of the admin', { tag: [Tag.comments] }, async ({
  adminApi,
  ticket,
  firstTester,
  secondTester,
}) => {
  const byTester = await addComment(firstTester.api, ticket.id);
  const byAdmin = await addComment(adminApi, ticket.id);

  const testers = await secondTester.api.send('DELETE', `/comments/${byTester}`);
  const admins = await secondTester.api.send('DELETE', `/comments/${byAdmin}`);

  await expectError(testers, 403, 'FORBIDDEN');
  await expectError(admins, 403, 'FORBIDDEN');
  expect(await commentIds(adminApi, ticket.id), 'GET after the refusals').toEqual([byTester, byAdmin]);
});

test('401: without a token, the comment stays', { tag: [Tag.comments] }, async ({ api, adminApi, ticket }) => {
  const id = await addComment(adminApi, ticket.id);

  const response = await api.send('DELETE', `/comments/${id}`);

  await expectError(response, 401, 'UNAUTHORIZED');
  expect(await commentIds(adminApi, ticket.id), 'GET after the refusal').toEqual([id]);
});

test('404: a comment of another workspace is not deleted', { tag: [Tag.comments] }, async ({
  adminApi,
  ownWorkspace,
  foreignTicket: { ticketId, commentId },
}) => {
  const response = await adminApi.send('DELETE', `/comments/${commentId}`);

  await expectError(response, 404, 'NOT_FOUND');
  expect(await commentIds(ownWorkspace.admin, ticketId), 'GET by its own admin').toEqual([commentId]);
});

test('404: unknown comment', { tag: [Tag.comments] }, async ({ adminApi }) => {
  const response = await adminApi.send('DELETE', `/comments/${UNKNOWN_ID}`);

  await expectError(response, 404, 'NOT_FOUND');
});

// 422 for DELETE is not in the API description: seen on the real service.
test('422: id 0', { tag: [Tag.comments] }, async ({ adminApi }) => {
  const response = await adminApi.send('DELETE', '/comments/0');

  const body = await expectError(response, 422, 'VALIDATION_ERROR');
  expect(body.details?.map((detail) => detail.path)).toEqual(['/id']);
});
