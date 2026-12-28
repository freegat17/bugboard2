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

async function listProjects(client: BaseClient): Promise<Schemas['Project'][]> {
  const response = await client.send('GET', '/projects');
  expect(response.status(), 'GET /projects').toBe(200);
  const projects: Schemas['Project'][] = await response.json();
  expect(projects).toMatchArrayOf('Project');
  return projects;
}

test('200: admin sees the project in the list', { tag: [Tag.smoke, Tag.projects] }, async ({ adminApi, project }) => {
  const projects = await listProjects(adminApi);

  expect(projects.find((item) => item.id === project.id)).toEqual(project);
});

test('200: tester sees the project in the list', { tag: [Tag.projects] }, async ({ testerApi, project }) => {
  const projects = await listProjects(testerApi);

  expect(projects.find((item) => item.id === project.id)).toEqual(project);
});

test('401: the list without a token', { tag: [Tag.projects] }, async ({ api }) => {
  const response = await api.send('GET', '/projects');

  await expectError(response, 401, 'UNAUTHORIZED');
});

test('401: one project without a token', { tag: [Tag.projects] }, async ({ api, project }) => {
  const response = await api.send('GET', `/projects/${project.id}`);

  await expectError(response, 401, 'UNAUTHORIZED');
});

test('404: a project of another workspace cannot be read, changed or deleted', { tag: [Tag.projects] }, async ({
  adminApi,
  ownWorkspace,
  foreignProject,
}) => {
  const path = `/projects/${foreignProject.id}`;
  const read = await adminApi.send('GET', path);
  await expectError(read, 404, 'NOT_FOUND');
  const changed = await adminApi.send('PATCH', path, { data: { name: 'qa-pw changed' } });
  await expectError(changed, 404, 'NOT_FOUND');
  const deleted = await adminApi.send('DELETE', path);
  await expectError(deleted, 404, 'NOT_FOUND');

  const own = await ownWorkspace.admin.send('GET', path);
  expect(own.status(), 'GET by its own admin').toBe(200);
  expect(await own.json()).toEqual(foreignProject);
});

test('404: unknown id', { tag: [Tag.projects] }, async ({ adminApi }) => {
  const response = await adminApi.send('GET', `/projects/${UNKNOWN_ID}`);

  await expectError(response, 404, 'NOT_FOUND');
});

// 422 for GET is not in the API description: seen on the real service.
for (const id of ['0', 'abc']) {
  test(`422: id ${id}`, { tag: [Tag.projects] }, async ({ adminApi }) => {
    const response = await adminApi.send('GET', `/projects/${id}`);

    const body = await expectError(response, 422, 'VALIDATION_ERROR');
    expect(body.details?.map((detail) => detail.path)).toEqual(['/id']);
  });
}
