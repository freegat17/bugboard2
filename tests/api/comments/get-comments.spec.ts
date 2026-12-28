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

async function addComment(client: BaseClient, ticketId: number, text: string): Promise<Schemas['Comment']> {
  const response = await client.send('POST', `/tickets/${ticketId}/comments`, { data: { body: text } });
  expect(response.status(), 'POST comment').toBe(201);
  const body: Schemas['Comment'] = await response.json();
  expect(body).toMatchSchema('Comment');
  return body;
}

test('200: comments of admin and tester, oldest first', { tag: [Tag.smoke, Tag.comments] }, async ({
  adminApi,
  ticket,
  firstTester,
}) => {
  const byAdmin = await addComment(adminApi, ticket.id, 'qa-pw first');
  const byTester = await addComment(firstTester.api, ticket.id, 'qa-pw second');

  const response = await firstTester.api.send('GET', `/tickets/${ticket.id}/comments`);

  expect(response.status()).toBe(200);
  const body: Schemas['Comment'][] = await response.json();
  expect(body).toMatchArrayOf('Comment');
  expect(body).toEqual([byAdmin, byTester]);
  expect(byTester.authorId).toBe(firstTester.id);
  expect(byAdmin.authorId).toBe(ticket.reporterId);
});

test('401: without a token', { tag: [Tag.comments] }, async ({ api, ticket }) => {
  const response = await api.send('GET', `/tickets/${ticket.id}/comments`);

  await expectError(response, 401, 'UNAUTHORIZED');
});

test('404: a ticket of another workspace', { tag: [Tag.comments] }, async ({ adminApi, foreignTicket }) => {
  const response = await adminApi.send('GET', `/tickets/${foreignTicket.ticketId}/comments`);

  await expectError(response, 404, 'NOT_FOUND');
});

test('404: unknown ticket', { tag: [Tag.comments] }, async ({ adminApi }) => {
  const response = await adminApi.send('GET', `/tickets/${UNKNOWN_ID}/comments`);

  await expectError(response, 404, 'NOT_FOUND');
});

// 422 for GET is not in the API description: seen on the real service.
test('422: ticket id 0', { tag: [Tag.comments] }, async ({ adminApi }) => {
  const response = await adminApi.send('GET', '/tickets/0/comments');

  const body = await expectError(response, 422, 'VALIDATION_ERROR');
  expect(body.details?.map((detail) => detail.path)).toEqual(['/id']);
});
