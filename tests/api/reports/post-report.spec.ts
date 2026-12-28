import type { APIResponse } from '@playwright/test';
import type { BaseClient } from '@/api/base-client';
import { Tag } from '@/config/tags';
import { expect, type Schemas, test } from '@/fixtures';

/** Far above any real id on the service. */
const UNKNOWN_ID = 999999999;
const STATUSES = ['open', 'in_progress', 'resolved', 'closed'] as const;

async function expectError(response: APIResponse, status: number, code: string): Promise<Schemas['Error']> {
  expect(response.status()).toBe(status);
  const body: Schemas['Error'] = await response.json();
  expect(body).toMatchSchema('Error');
  expect(body.code).toBe(code);
  return body;
}

async function expectAccepted(response: APIResponse): Promise<Schemas['Report']> {
  expect(response.status()).toBe(202);
  const body: Schemas['Report'] = await response.json();
  expect(body).toMatchSchema('Report');
  expect(body).toMatchObject({ status: 'pending', result: null });
  return body;
}

/** The report once it is built in the background. */
async function finished(client: BaseClient, id: number): Promise<Schemas['Report']> {
  let report: Schemas['Report'] | undefined;
  await expect
    .poll(
      async () => {
        const response = await client.send('GET', `/reports/${id}`);
        expect(response.status(), 'GET /reports/{id}').toBe(200);
        report = await response.json();
        return report?.status;
      },
      { timeout: 20_000 },
    )
    .toBe('done');
  expect(report).toMatchSchema('Report');
  return report!;
}

test('202: a project report is pending, then done', { tag: [Tag.smoke, Tag.reports] }, async ({
  adminApi,
  project,
}) => {
  const response = await adminApi.send('POST', '/reports', { data: { projectId: project.id } });

  const body = await expectAccepted(response);
  expect(body.projectId).toBe(project.id);
  expect(await finished(adminApi, body.id)).toMatchObject({ id: body.id, projectId: project.id });
});

test('202: counts the tickets of the project by status', { tag: [Tag.reports] }, async ({
  adminApi,
  projectWithStatuses,
}) => {
  const response = await adminApi.send('POST', '/reports', { data: { projectId: projectWithStatuses.id } });

  const { id } = await expectAccepted(response);
  expect((await finished(adminApi, id)).result).toEqual({
    total: 10,
    byStatus: { open: 1, in_progress: 2, resolved: 3, closed: 4 },
  });
});

test('202: an empty project gives zeros', { tag: [Tag.reports] }, async ({ adminApi, project }) => {
  const response = await adminApi.send('POST', '/reports', { data: { projectId: project.id } });

  const { id } = await expectAccepted(response);
  expect((await finished(adminApi, id)).result).toEqual({
    total: 0,
    byStatus: { open: 0, in_progress: 0, resolved: 0, closed: 0 },
  });
});

test('202: without projectId, counts the whole workspace', { tag: [Tag.reports] }, async ({
  ownWorkspace: { admin },
  workspaceWithNewTickets: { demo, added },
}) => {
  // A workspace of its own: only there nothing else adds tickets while the report is built.
  const byStatus = Object.fromEntries(
    STATUSES.map((status) => [status, demo.items.filter((item) => item.status === status).length]),
  );

  const response = await admin.send('POST', '/reports', { data: {} });

  const body = await expectAccepted(response);
  expect(body.projectId).toBeNull();
  expect((await finished(admin, body.id)).result).toEqual({
    total: demo.total + added,
    byStatus: { ...byStatus, open: byStatus.open + added },
  });
});

test('202: a tester can start a report', { tag: [Tag.reports] }, async ({ testerApi, project }) => {
  const response = await testerApi.send('POST', '/reports', { data: { projectId: project.id } });

  expect((await expectAccepted(response)).projectId).toBe(project.id);
});

test('401: without a token', { tag: [Tag.reports] }, async ({ api, project }) => {
  const response = await api.send('POST', '/reports', { data: { projectId: project.id } });

  await expectError(response, 401, 'UNAUTHORIZED');
});

// Known bug, expected for now (decided by the user): the body is checked before the token.
// When it is fixed, expect 401 UNAUTHORIZED.
test('422: a wrong body without a token', { tag: [Tag.reports] }, async ({ api }) => {
  const response = await api.send('POST', '/reports', { data: { x: 1 } });

  await expectError(response, 422, 'VALIDATION_ERROR');
});

test('404: a project of another workspace', { tag: [Tag.reports] }, async ({ adminApi, foreignProject }) => {
  const response = await adminApi.send('POST', '/reports', { data: { projectId: foreignProject.id } });

  await expectError(response, 404, 'NOT_FOUND');
});

test('404: unknown project', { tag: [Tag.reports] }, async ({ adminApi }) => {
  const response = await adminApi.send('POST', '/reports', { data: { projectId: UNKNOWN_ID } });

  await expectError(response, 404, 'NOT_FOUND');
});

// The body without any content is refused: intended (confirmed by the user).
for (const [title, data, path] of [
  ['projectId 0', { projectId: 0 }, '/projectId'],
  ['projectId is null', { projectId: null }, '/projectId'],
  ['a field the API does not know (x)', { x: 1 }, 'x'],
  ['no body at all', undefined, ''],
] as const) {
  test(`422: ${title}`, { tag: [Tag.reports] }, async ({ adminApi }) => {
    const response = await adminApi.send('POST', '/reports', { data });

    const body = await expectError(response, 422, 'VALIDATION_ERROR');
    expect(body.details?.map((detail) => detail.path)).toEqual([path]);
  });
}
