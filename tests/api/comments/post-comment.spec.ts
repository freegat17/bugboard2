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

async function expectCreated(response: APIResponse): Promise<Schemas['Comment']> {
  expect(response.status()).toBe(201);
  const body: Schemas['Comment'] = await response.json();
  expect(body).toMatchSchema('Comment');
  return body;
}

async function listComments(client: BaseClient, ticketId: number): Promise<Schemas['Comment'][]> {
  const response = await client.send('GET', `/tickets/${ticketId}/comments`);
  expect(response.status(), 'GET comments').toBe(200);
  return response.json();
}

test('201: a tester comments on a ticket they did not report', { tag: [Tag.smoke, Tag.comments] }, async ({
  adminApi,
  ticket,
  firstTester,
}) => {
  const response = await firstTester.api.send('POST', `/tickets/${ticket.id}/comments`, {
    data: { body: 'qa-pw comment' },
  });

  const body = await expectCreated(response);
  expect(body).toMatchObject({ ticketId: ticket.id, authorId: firstTester.id, body: 'qa-pw comment' });
  expect(await listComments(adminApi, ticket.id), 'GET after POST').toEqual([body]);
});

for (const length of [1, 1000]) {
  test(`201: body of ${length} characters`, { tag: [Tag.comments] }, async ({ adminApi, ticket }) => {
    const text = 'c'.repeat(length);

    const response = await adminApi.send('POST', `/tickets/${ticket.id}/comments`, { data: { body: text } });

    expect((await expectCreated(response)).body).toBe(text);
    expect((await listComments(adminApi, ticket.id)).map((comment) => comment.body), 'GET after POST').toEqual([text]);
  });
}

// Turning a number into text is intended (confirmed by the user).
test('201: body sent as a number', { tag: [Tag.comments] }, async ({ adminApi, ticket }) => {
  const response = await adminApi.send('POST', `/tickets/${ticket.id}/comments`, { data: { body: 5 } });

  expect((await expectCreated(response)).body).toBe('5');
});

for (const [title, data, path] of [
  ['body of 0 characters', { body: '' }, '/body'],
  ['body of 1001 characters', { body: 'c'.repeat(1001) }, '/body'],
  ['body is null', { body: null }, '/body'],
  ['body is missing', {}, 'body'],
  ['a field the API does not know (authorId)', { body: 'qa-pw', authorId: 1 }, 'authorId'],
] as const) {
  test(`422: ${title}`, { tag: [Tag.comments] }, async ({ adminApi, ticket }) => {
    const response = await adminApi.send('POST', `/tickets/${ticket.id}/comments`, { data });

    const body = await expectError(response, 422, 'VALIDATION_ERROR');
    expect(body.details?.map((detail) => detail.path)).toEqual([path]);
    expect(await listComments(adminApi, ticket.id), 'GET after the refusal').toEqual([]);
  });
}

test('401: without a token, nothing is added', { tag: [Tag.comments] }, async ({ api, adminApi, ticket }) => {
  const response = await api.send('POST', `/tickets/${ticket.id}/comments`, { data: { body: 'qa-pw' } });

  await expectError(response, 401, 'UNAUTHORIZED');
  expect(await listComments(adminApi, ticket.id), 'GET after the refusal').toEqual([]);
});

// Known bug, expected for now (decided by the user): the body is checked before the token.
// When it is fixed, expect 401 UNAUTHORIZED.
test('422: a wrong body without a token', { tag: [Tag.comments] }, async ({ api, ticket }) => {
  const response = await api.send('POST', `/tickets/${ticket.id}/comments`, { data: {} });

  await expectError(response, 422, 'VALIDATION_ERROR');
});

test('404: a ticket of another workspace gets no comment', { tag: [Tag.comments] }, async ({
  adminApi,
  ownWorkspace,
  foreignTicket: { ticketId, commentId },
}) => {
  const response = await adminApi.send('POST', `/tickets/${ticketId}/comments`, { data: { body: 'qa-pw' } });

  await expectError(response, 404, 'NOT_FOUND');
  const own = await listComments(ownWorkspace.admin, ticketId);
  expect(own.map((comment) => comment.id), 'GET by its own admin').toEqual([commentId]);
});

test('404: unknown ticket', { tag: [Tag.comments] }, async ({ adminApi }) => {
  const response = await adminApi.send('POST', `/tickets/${UNKNOWN_ID}/comments`, { data: { body: 'qa-pw' } });

  await expectError(response, 404, 'NOT_FOUND');
});

test('422: ticket id 0', { tag: [Tag.comments] }, async ({ adminApi }) => {
  const response = await adminApi.send('POST', '/tickets/0/comments', { data: { body: 'qa-pw' } });

  const body = await expectError(response, 422, 'VALIDATION_ERROR');
  expect(body.details?.map((detail) => detail.path)).toEqual(['/id']);
});
