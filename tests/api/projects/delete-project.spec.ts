import type { APIResponse } from '@playwright/test';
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

test('204: admin deletes a project with its ticket, comment and report', { tag: [Tag.smoke, Tag.projects] }, async ({
  adminApi,
  filledProject: { projectId, ticketId, commentId, reportId },
  neighbourTicket,
}) => {
  const response = await adminApi.send('DELETE', `/projects/${projectId}`);

  expect(response.status()).toBe(204);
  expect(await response.text()).toBe('');
  for (const [method, path] of [
    ['GET', `/projects/${projectId}`],
    ['GET', `/tickets/${ticketId}`],
    ['GET', `/tickets/${ticketId}/comments`],
    ['DELETE', `/comments/${commentId}`],
    ['GET', `/reports/${reportId}`],
  ]) {
    const gone = await adminApi.send(method, path);
    expect(gone.status(), `${method} ${path} after DELETE`).toBe(404);
  }
  const kept = await adminApi.send('GET', `/tickets/${neighbourTicket.id}`);
  expect(kept.status(), 'the ticket of another project').toBe(200);
  expect(await kept.json()).toEqual(neighbourTicket);
});

test('403: a tester cannot delete a project', { tag: [Tag.projects] }, async ({ adminApi, testerApi, project }) => {
  const response = await testerApi.send('DELETE', `/projects/${project.id}`);

  await expectError(response, 403, 'FORBIDDEN');
  const read = await adminApi.send('GET', `/projects/${project.id}`);
  expect(read.status(), 'GET after the refusal').toBe(200);
});

test('401: without a token, the project stays', { tag: [Tag.projects] }, async ({ api, adminApi, project }) => {
  const response = await api.send('DELETE', `/projects/${project.id}`);

  await expectError(response, 401, 'UNAUTHORIZED');
  const read = await adminApi.send('GET', `/projects/${project.id}`);
  expect(read.status(), 'GET after the refusal').toBe(200);
});

test('404: unknown id', { tag: [Tag.projects] }, async ({ adminApi }) => {
  const response = await adminApi.send('DELETE', `/projects/${UNKNOWN_ID}`);

  await expectError(response, 404, 'NOT_FOUND');
});

// 422 for DELETE is not in the API description: seen on the real service.
test('422: id 0', { tag: [Tag.projects] }, async ({ adminApi }) => {
  const response = await adminApi.send('DELETE', '/projects/0');

  const body = await expectError(response, 422, 'VALIDATION_ERROR');
  expect(body.details?.map((detail) => detail.path)).toEqual(['/id']);
});
