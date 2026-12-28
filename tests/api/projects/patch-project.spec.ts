import type { APIResponse } from '@playwright/test';
import type { BaseClient } from '@/api/base-client';
import { Tag } from '@/config/tags';
import { expect, type Schemas, test } from '@/fixtures';

/** Far above any real id on the service. */
const UNKNOWN_ID = 999999999;

async function expectProject(response: APIResponse): Promise<Schemas['Project']> {
  expect(response.status()).toBe(200);
  const body: Schemas['Project'] = await response.json();
  expect(body).toMatchSchema('Project');
  return body;
}

async function expectError(response: APIResponse, status: number, code: string): Promise<Schemas['Error']> {
  expect(response.status()).toBe(status);
  const body: Schemas['Error'] = await response.json();
  expect(body).toMatchSchema('Error');
  expect(body.code).toBe(code);
  return body;
}

async function readProject(client: BaseClient, id: number): Promise<Schemas['Project']> {
  const response = await client.send('GET', `/projects/${id}`);
  expect(response.status(), 'GET /projects/{id}').toBe(200);
  return response.json();
}

test('200: admin changes the name and description', { tag: [Tag.smoke, Tag.projects] }, async ({
  adminApi,
  project,
}) => {
  const data = { name: `${project.name} renamed`, description: 'qa-pw new description' };

  const response = await adminApi.send('PATCH', `/projects/${project.id}`, { data });

  // The rest of the project, the key too, stays as it was.
  expect(await expectProject(response)).toEqual({ ...project, ...data });
  expect(await readProject(adminApi, project.id), 'GET after PATCH').toEqual({ ...project, ...data });
});

for (const [title, data] of [
  ['name of 1 character', { name: 'n' }],
  ['name of 80 characters', { name: 'n'.repeat(80) }],
  ['description of 500 characters', { description: 'd'.repeat(500) }],
] as const) {
  test(`200: ${title}`, { tag: [Tag.projects] }, async ({ adminApi, project }) => {
    const response = await adminApi.send('PATCH', `/projects/${project.id}`, { data });

    expect(await expectProject(response)).toEqual({ ...project, ...data });
    expect(await readProject(adminApi, project.id), 'GET after PATCH').toEqual({ ...project, ...data });
  });
}

test('200: an empty description clears it', { tag: [Tag.projects] }, async ({ adminApi, project }) => {
  const filled = await adminApi.send('PATCH', `/projects/${project.id}`, { data: { description: 'qa-pw text' } });
  expect((await expectProject(filled)).description).toBe('qa-pw text');

  const response = await adminApi.send('PATCH', `/projects/${project.id}`, { data: { description: '' } });

  expect((await expectProject(response)).description).toBe('');
  expect((await readProject(adminApi, project.id)).description, 'GET after PATCH').toBe('');
});

// The web app offers no rename to a tester, but the API allows it (the user decided to keep it).
test('200: a tester renames a project', { tag: [Tag.projects] }, async ({ adminApi, testerApi, project }) => {
  const data = { name: `${project.name} by tester` };

  const response = await testerApi.send('PATCH', `/projects/${project.id}`, { data });

  expect((await expectProject(response)).name).toBe(data.name);
  expect((await readProject(adminApi, project.id)).name, 'GET after PATCH').toBe(data.name);
});

for (const [title, data, path] of [
  ['an empty body', {}, ''],
  ['the key cannot be changed', { key: 'ZZ' }, 'key'],
  ['name of 0 characters', { name: '' }, '/name'],
  ['name of 81 characters', { name: 'n'.repeat(81) }, '/name'],
  ['description of 501 characters', { description: 'd'.repeat(501) }, '/description'],
] as const) {
  test(`422: ${title}`, { tag: [Tag.projects] }, async ({ adminApi, project }) => {
    const response = await adminApi.send('PATCH', `/projects/${project.id}`, { data });

    const body = await expectError(response, 422, 'VALIDATION_ERROR');
    expect(body.details?.map((detail) => detail.path)).toEqual([path]);
    expect(await readProject(adminApi, project.id), 'GET after the refusal').toEqual(project);
  });
}

test('401: without a token, nothing changes', { tag: [Tag.projects] }, async ({ api, adminApi, project }) => {
  const response = await api.send('PATCH', `/projects/${project.id}`, { data: { name: 'qa-pw changed' } });

  await expectError(response, 401, 'UNAUTHORIZED');
  expect(await readProject(adminApi, project.id), 'GET after the refusal').toEqual(project);
});

// Known bug, expected for now (decided by the user): the body is checked before the token.
// When it is fixed, expect 401 UNAUTHORIZED.
test('422: a wrong body without a token', { tag: [Tag.projects] }, async ({ api, project }) => {
  const response = await api.send('PATCH', `/projects/${project.id}`, { data: {} });

  await expectError(response, 422, 'VALIDATION_ERROR');
});

test('404: unknown id', { tag: [Tag.projects] }, async ({ adminApi }) => {
  const response = await adminApi.send('PATCH', `/projects/${UNKNOWN_ID}`, { data: { name: 'qa-pw changed' } });

  await expectError(response, 404, 'NOT_FOUND');
});

test('422: id 0', { tag: [Tag.projects] }, async ({ adminApi }) => {
  const response = await adminApi.send('PATCH', '/projects/0', { data: { name: 'qa-pw changed' } });

  const body = await expectError(response, 422, 'VALIDATION_ERROR');
  expect(body.details?.map((detail) => detail.path)).toEqual(['/id']);
});
