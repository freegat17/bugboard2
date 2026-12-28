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

async function startReport(client: BaseClient, projectId: number): Promise<number> {
  const response = await client.send('POST', '/reports', { data: { projectId } });
  expect(response.status(), 'POST /reports').toBe(202);
  const { id }: Schemas['Report'] = await response.json();
  return id;
}

test('200: a tester reads the report the admin started', { tag: [Tag.smoke, Tag.reports] }, async ({
  adminApi,
  testerApi,
  project,
}) => {
  const id = await startReport(adminApi, project.id);

  const response = await testerApi.send('GET', `/reports/${id}`);

  expect(response.status()).toBe(200);
  const body: Schemas['Report'] = await response.json();
  expect(body).toMatchSchema('Report');
  expect(body).toMatchObject({ id, projectId: project.id });
});

test('401: without a token', { tag: [Tag.reports] }, async ({ api, adminApi, project }) => {
  const id = await startReport(adminApi, project.id);

  const response = await api.send('GET', `/reports/${id}`);

  await expectError(response, 401, 'UNAUTHORIZED');
});

test('404: a report of another workspace', { tag: [Tag.reports] }, async ({ adminApi, foreignTicket }) => {
  const response = await adminApi.send('GET', `/reports/${foreignTicket.reportId}`);

  await expectError(response, 404, 'NOT_FOUND');
});

test('404: unknown report', { tag: [Tag.reports] }, async ({ adminApi }) => {
  const response = await adminApi.send('GET', `/reports/${UNKNOWN_ID}`);

  await expectError(response, 404, 'NOT_FOUND');
});

// 422 for GET is not in the API description: seen on the real service.
test('422: id 0', { tag: [Tag.reports] }, async ({ adminApi }) => {
  const response = await adminApi.send('GET', '/reports/0');

  const body = await expectError(response, 422, 'VALIDATION_ERROR');
  expect(body.details?.map((detail) => detail.path)).toEqual(['/id']);
});
